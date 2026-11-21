#!/usr/bin/env bash
set -euo pipefail

control_dir=/run/supapro-control
active_slot_file=/opt/pilot-plus/shared/active-web-slot
lock_file=/run/supapro-deploy.lock
cooldown_file=/run/supapro-control/internal/cooldown
cooldown_seconds=60
grace_seconds=3

if [[ "${SUPAPRO_CONTROL_TEST_MODE:-0}" == 1 ]]; then
  control_dir=${SUPAPRO_CONTROL_DIR:?}
  active_slot_file=${SUPAPRO_ACTIVE_SLOT_FILE:?}
  lock_file=${SUPAPRO_CONTROL_LOCK_FILE:?}
  cooldown_file=${SUPAPRO_CONTROL_COOLDOWN_FILE:?}
  grace_seconds=${SUPAPRO_RESTART_GRACE_SECONDS:-0}
fi
request_dir=$control_dir/requests
status_dir=$control_dir/status
quarantine_dir=$control_dir/quarantine

exec 9>"$lock_file"
flock 9
shopt -s nullglob dotglob

current_request_id=
current_request_file=
current_status_file=
current_requested_at=

write_status() {
  local state=$1
  local error_code=$2
  local updated_at tmp
  updated_at=$(date -u +%Y-%m-%dT%H:%M:%S.000Z)
  tmp="${current_status_file}.tmp.$$"
  if [[ "$error_code" == null ]]; then
    printf '{"state":"%s","requestedAt":"%s","updatedAt":"%s","errorCode":null}\n' \
      "$state" "$current_requested_at" "$updated_at" >"$tmp"
  else
    printf '{"state":"%s","requestedAt":"%s","updatedAt":"%s","errorCode":"%s"}\n' \
      "$state" "$current_requested_at" "$updated_at" "$error_code" >"$tmp"
  fi
  chmod 0640 "$tmp"
  if [[ "${SUPAPRO_CONTROL_TEST_MODE:-0}" != 1 ]]; then chgrp pilot-plus "$tmp"; fi
  mv -f "$tmp" "$current_status_file"
}

on_failure() {
  local exit_code=$?
  trap - ERR
  if [[ -n "$current_status_file" ]]; then write_status failed RESTART_HELPER_FAILED || true; fi
  if [[ -n "$current_request_file" ]]; then rm -f -- "$current_request_file" || true; fi
  exit "$exit_code"
}
trap on_failure ERR

for request_file in "$request_dir"/*; do
  current_request_file=$request_file
  filename=${request_file##*/}
  current_request_id=${filename%.request.json}
  if [[ ! -f "$request_file" || -L "$request_file" || "$filename" != *.request.json || ! "$current_request_id" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$ ]]; then
    mv -- "$request_file" "$quarantine_dir/rejected-$(date +%s%N)-$RANDOM"
    continue
  fi
  current_status_file="$status_dir/$current_request_id.status.json"
  if [[ -e "$current_status_file" ]]; then
    rm -f -- "$request_file"
    continue
  fi
  current_requested_at=$(date -u -r "$request_file" +%Y-%m-%dT%H:%M:%S.000Z)

  now_epoch=$(date +%s)
  last_epoch=0
  if [[ -r "$cooldown_file" ]]; then read -r last_epoch <"$cooldown_file" || last_epoch=0; fi
  [[ "$last_epoch" =~ ^[0-9]+$ ]] || last_epoch=0
  if (( now_epoch - last_epoch < cooldown_seconds )); then
    write_status failed RESTART_COOLDOWN
    rm -f -- "$request_file"
    continue
  fi

  read -r active_slot <"$active_slot_file"
  case "$active_slot" in
    blue|green) ;;
    *) write_status failed ACTIVE_WEB_SLOT_INVALID; rm -f -- "$request_file"; continue ;;
  esac

  printf '%s\n' "$now_epoch" >"${cooldown_file}.tmp"
  chmod 0600 "${cooldown_file}.tmp"
  mv -f "${cooldown_file}.tmp" "$cooldown_file"

  write_status restarting null
  sleep "$grace_seconds"
  systemctl restart "supapro-web@${active_slot}.service"
  systemctl restart pilot-plus-glonasssoft-worker.service
  docker restart bot-telegram-bot-1 bot-telegram-client-bot-1 >/dev/null
  write_status waiting null

  healthy=0
  for _attempt in $(seq 1 20); do
    if systemctl is-active --quiet "supapro-web@${active_slot}.service" \
      && systemctl is-active --quiet pilot-plus-glonasssoft-worker.service \
      && [[ "$(docker inspect --format '{{.State.Running}}' bot-telegram-bot-1 bot-telegram-client-bot-1 | tr '\n' ' ')" == 'true true ' ]]; then
      healthy=1
      break
    fi
    sleep 1
  done
  if (( healthy == 1 )); then
    write_status healthy null
  else
    write_status failed RESTART_HEALTH_TIMEOUT
  fi
  rm -f -- "$request_file"
done
