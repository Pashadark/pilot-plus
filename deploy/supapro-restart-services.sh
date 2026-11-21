#!/usr/bin/env bash
set -euo pipefail

control_dir=/run/supapro-control
active_slot_file=/opt/pilot-plus/shared/active-web-slot
lock_file=/run/supapro-control/.helper.lock
cooldown_file=/run/supapro-control/.cooldown
cooldown_seconds=60

if [[ "${SUPAPRO_CONTROL_TEST_MODE:-0}" == 1 ]]; then
  control_dir=${SUPAPRO_CONTROL_DIR:?}
  active_slot_file=${SUPAPRO_ACTIVE_SLOT_FILE:?}
  lock_file=${SUPAPRO_CONTROL_LOCK_FILE:?}
  cooldown_file=${SUPAPRO_CONTROL_COOLDOWN_FILE:?}
fi

exec 9>"$lock_file"
flock -n 9 || exit 0
shopt -s nullglob

current_request_id=
current_status_file=

write_status() {
  local state=$1
  local error_code=$2
  local updated_at tmp
  updated_at=$(date -u +%Y-%m-%dT%H:%M:%S.000Z)
  tmp="${current_status_file}.tmp.$$"
  if [[ "$error_code" == null ]]; then
    printf '{"state":"%s","updatedAt":"%s","errorCode":null}\n' \
      "$state" "$updated_at" >"$tmp"
  else
    printf '{"state":"%s","updatedAt":"%s","errorCode":"%s"}\n' \
      "$state" "$updated_at" "$error_code" >"$tmp"
  fi
  chmod 0640 "$tmp"
  if [[ "${SUPAPRO_CONTROL_TEST_MODE:-0}" != 1 ]]; then chgrp pilot-plus "$tmp"; fi
  mv -f "$tmp" "$current_status_file"
}

on_failure() {
  local exit_code=$?
  trap - ERR
  if [[ -n "$current_status_file" ]]; then write_status failed RESTART_HELPER_FAILED || true; fi
  exit "$exit_code"
}
trap on_failure ERR

for request_file in "$control_dir"/*.request.json; do
  filename=${request_file##*/}
  current_request_id=${filename%.request.json}
  if [[ ! "$current_request_id" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$ ]]; then
    continue
  fi
  current_status_file="$control_dir/$current_request_id.status.json"
  [[ -e "$current_status_file" ]] && continue

  now_epoch=$(date +%s)
  last_epoch=0
  if [[ -r "$cooldown_file" ]]; then read -r last_epoch <"$cooldown_file" || last_epoch=0; fi
  [[ "$last_epoch" =~ ^[0-9]+$ ]] || last_epoch=0
  if (( now_epoch - last_epoch < cooldown_seconds )); then
    write_status failed RESTART_COOLDOWN
    continue
  fi

  read -r active_slot <"$active_slot_file"
  case "$active_slot" in
    blue|green) ;;
    *) write_status failed ACTIVE_WEB_SLOT_INVALID; continue ;;
  esac

  printf '%s\n' "$now_epoch" >"${cooldown_file}.tmp"
  chmod 0600 "${cooldown_file}.tmp"
  mv -f "${cooldown_file}.tmp" "$cooldown_file"

  write_status restarting null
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
done
