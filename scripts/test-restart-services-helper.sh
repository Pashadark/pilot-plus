#!/usr/bin/env bash
set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
helper="$repo_root/deploy/supapro-restart-services.sh"
test -x "$helper" || { echo "helper is missing or not executable" >&2; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/control"
log="$tmp/commands.log"
touch "$log"

cat >"$tmp/bin/systemctl" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == restart ]]; then printf 'systemctl %s\n' "$*" >>"$COMMAND_LOG"; exit 0; fi
if [[ "$1" == is-active ]]; then exit 0; fi
exit 2
EOF
cat >"$tmp/bin/docker" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
if [[ "$1" == restart ]]; then printf 'docker %s\n' "$*" >>"$COMMAND_LOG"; exit 0; fi
if [[ "$1" == inspect ]]; then printf 'true\ntrue\n'; exit 0; fi
exit 2
EOF
chmod +x "$tmp/bin/systemctl" "$tmp/bin/docker"

printf 'blue\n' >"$tmp/active-slot"
request_id=6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d
printf '{"requestId":"%s"}\n' "$request_id" >"$tmp/control/$request_id.request.json"

PATH="$tmp/bin:$PATH" COMMAND_LOG="$log" SUPAPRO_CONTROL_TEST_MODE=1 \
  SUPAPRO_CONTROL_DIR="$tmp/control" SUPAPRO_ACTIVE_SLOT_FILE="$tmp/active-slot" \
  SUPAPRO_CONTROL_LOCK_FILE="$tmp/helper.lock" SUPAPRO_CONTROL_COOLDOWN_FILE="$tmp/cooldown" \
  "$helper"

grep -Fx 'systemctl restart supapro-web@blue.service' "$log"
grep -Fx 'systemctl restart pilot-plus-glonasssoft-worker.service' "$log"
grep -Fx 'docker restart bot-telegram-bot-1 bot-telegram-client-bot-1' "$log"
if grep -Eiq 'postgres|redis|nginx|docker\.service|reboot|6f8cb540' "$log"; then
  echo 'unsafe or request-controlled command detected' >&2
  exit 1
fi
grep -F '"state":"healthy"' "$tmp/control/$request_id.status.json"

second_id=2ee3b7e0-4d3a-4c88-a8a2-87c215f82f63
printf '{"requestId":"%s"}\n' "$second_id" >"$tmp/control/$second_id.request.json"
PATH="$tmp/bin:$PATH" COMMAND_LOG="$log" SUPAPRO_CONTROL_TEST_MODE=1 \
  SUPAPRO_CONTROL_DIR="$tmp/control" SUPAPRO_ACTIVE_SLOT_FILE="$tmp/active-slot" \
  SUPAPRO_CONTROL_LOCK_FILE="$tmp/helper.lock" SUPAPRO_CONTROL_COOLDOWN_FILE="$tmp/cooldown" \
  "$helper"
grep -F '"errorCode":"RESTART_COOLDOWN"' "$tmp/control/$second_id.status.json"
test "$(wc -l <"$log" | tr -d ' ')" = 3
