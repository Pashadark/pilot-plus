#!/usr/bin/env bash
set -euo pipefail

root=${1:-/opt/pilot-plus/current}
image_dir=/opt/pilot-plus/shared/site-status-images

[[ -f "$root/deploy/supapro-site-status.py" ]] || {
  echo "Missing Supa Pro site status notifier in $root" >&2
  exit 64
}

install -d -o root -g root -m 0700 "$image_dir"
install -o root -g root -m 0644 \
  "$root/public/bot-events/v1/site-updating.png" \
  "$root/public/bot-events/v1/site-down.png" \
  "$root/public/bot-events/v1/site-restored.png" \
  "$image_dir/"
install -o root -g root -m 0750 \
  "$root/deploy/supapro-site-status.py" \
  /usr/local/sbin/supapro-site-status
install -o root -g root -m 0644 \
  "$root/deploy/supapro-site-watch.service" \
  "$root/deploy/supapro-site-watch.timer" \
  /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now supapro-site-watch.timer
systemctl start supapro-site-watch.service

