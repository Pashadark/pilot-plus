# Telegram Site Status Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add working Telegram controls to Supa Pro site-status cards, including an independently available, SUPER_ADMIN-only web restart with confirmation and cooldown.

**Architecture:** The host watchdog continues to own outage state and Telegram delivery, but includes inline callback markup. The staff aiogram bot handles checks, status, confirmation, and atomic web-only restart requests through the existing `/run/supapro-control` spool; the root helper validates scope and restarts only the active blue/green web slot for Telegram requests.

**Tech Stack:** Python 3.12, aiogram 3, httpx, Redis, Bash/systemd, Docker Compose, unittest/pytest.

## Global Constraints

- Use Supa Pro / СУПА ПРО as the only product name.
- Site checks use `https://supapro.ru/login`, a 6-second timeout, and require the production deployment marker.
- Restart confirmation expires after 60 seconds; the restart cooldown is 120 seconds.
- A Telegram restart touches only `supapro-web@<active-slot>.service`.
- PostgreSQL, Redis, nginx, Telegram bots, fine-sync, telemetry workers, Docker, and the VPS must not restart.
- The bot receives no Docker socket, root access, shell execution API, or arbitrary command input.
- Existing all-services restart requests from the authenticated `/system` page retain their current behavior.
- New behavior is implemented test-first; unrelated user changes are preserved.

---

### Task 1: Site-status message cards and inline keyboards

**Files:**

- Modify: `deploy/test_supapro_site_status.py`
- Modify: `deploy/supapro-site-status.py`
- Replace: `public/bot-events/v1/site-updating.png`
- Replace: `public/bot-events/v1/site-down.png`
- Replace: `public/bot-events/v1/site-restored.png`

**Interfaces:**

- Produces: `event_reply_markup(event: str) -> dict[str, object]` and approved sectioned captions.
- Produces callback data: `site_status:check`, `site_status:status`, `site_status:restart`.

- [ ] **Step 1: Write failing watchdog tests**

Add assertions that `EVENTS` contains the approved captions and that `event_reply_markup()` returns:

```python
self.assertEqual(
    STATUS.event_reply_markup("down"),
    {"inline_keyboard": [
        [{"text": "🔄 Проверить снова", "callback_data": "site_status:check"}],
        [{"text": "♻️ Перезапустить сайт", "callback_data": "site_status:restart"}],
        [{"text": "📊 Статус системы", "callback_data": "site_status:status"}],
    ]},
)
```

Also assert updating has check/status and recovered has the HTTPS site URL/status.

- [ ] **Step 2: Verify RED**

Run: `python -m unittest deploy/test_supapro_site_status.py -v`  
Expected: FAIL because `event_reply_markup` and the new captions do not exist.

- [ ] **Step 3: Implement markup and captions**

Add the exact approved sectioned HTML captions and serialize `reply_markup` into the existing
`sendPhoto` multipart fields:

```python
fields = {
    "chat_id": chat_id,
    "caption": str(config["caption"]),
    "parse_mode": "HTML",
    "reply_markup": json.dumps(event_reply_markup(event), ensure_ascii=False),
}
```

Copy the three approved generated 1280×427 graphite event images into the production asset paths.

- [ ] **Step 4: Verify GREEN**

Run: `python -m unittest deploy/test_supapro_site_status.py -v`  
Expected: all watchdog tests PASS.

- [ ] **Step 5: Commit**

```bash
git add deploy/supapro-site-status.py deploy/test_supapro_site_status.py public/bot-events/v1/site-*.png
git commit -m "feat(ops): add controls to site status cards"
```

### Task 2: Independent bot-side site control service

**Files:**

- Create: `bot/services/site_status.py`
- Create: `bot/tests/test_site_status_service.py`
- Modify: `bot/config.py`
- Modify: `bot/tests/test_config.py`
- Modify: `bot/.env.example`

**Interfaces:**

- Produces: `SiteStatusService.probe() -> SiteProbeResult`.
- Produces: `SiteStatusService.read_snapshot() -> SiteStatusSnapshot`.
- Produces: `SiteStatusService.request_web_restart(telegram_user_id: int) -> RestartRequest`.
- Consumes settings `site_status_url`, `supapro_control_dir`, and `site_restart_admin_ids`.

- [ ] **Step 1: Write failing service tests**

Cover a valid marker, timeout, malformed snapshot, non-admin rejection, atomic request creation, UUID
filename, `scope: "web"`, and mode `0600`. Use `tmp_path` and `httpx.MockTransport`; do not touch the
real spool.

```python
request = await service.request_web_restart(telegram_user_id=123)
payload = json.loads((tmp_path / "requests" / f"{request.id}.request.json").read_text())
assert payload == {
    "requestId": request.id,
    "requestedAt": request.requested_at,
    "actorTelegramUserId": "123",
    "origin": "telegram",
    "scope": "web",
}
```

- [ ] **Step 2: Verify RED**

Run: `python -m pytest bot/tests/test_site_status_service.py bot/tests/test_config.py -q`  
Expected: FAIL because the service and settings do not exist.

- [ ] **Step 3: Implement the minimal service**

Use `httpx.AsyncClient(follow_redirects=False)` for the public probe, strict JSON parsing for snapshots,
`uuid.uuid4()`, `os.open(..., O_CREAT | O_EXCL, 0o600)`, `fsync`, and `os.replace` from `staging` to
`requests`. Parse the administrator allowlist as a comma-separated set of positive Telegram IDs.

- [ ] **Step 4: Verify GREEN**

Run: `python -m pytest bot/tests/test_site_status_service.py bot/tests/test_config.py -q`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add bot/services/site_status.py bot/tests/test_site_status_service.py bot/config.py bot/tests/test_config.py bot/.env.example
git commit -m "feat(bot): add guarded site control service"
```

### Task 3: Telegram callback handlers and confirmation flow

**Files:**

- Create: `bot/keyboards/site_status.py`
- Create: `bot/handlers/site_status.py`
- Create: `bot/tests/test_site_status_handlers.py`
- Modify: `bot/main.py`

**Interfaces:**

- Consumes: `SiteStatusService` from Task 2.
- Produces callback handlers for `site_status:check`, `site_status:status`,
  `site_status:restart`, `site_status:confirm:<userId>:<unix>`, and `site_status:cancel`.

- [ ] **Step 1: Write failing handler tests**

Test exact staff-chat restriction, check success/failure toast, safe status alert, non-admin denial,
confirmation buttons, rejection of another user, rejection after 60 seconds, one accepted request, and
cancel removal. Inject a fake clock and fake `SiteStatusService`.

```python
await confirm_restart(callback, site_status_service=service, now=lambda: 1_800_000_000)
service.request_web_restart.assert_awaited_once_with(123)
callback.answer.assert_awaited_once_with("Перезапуск сайта запущен", show_alert=True)
```

- [ ] **Step 2: Verify RED**

Run: `python -m pytest bot/tests/test_site_status_handlers.py -q`  
Expected: FAIL because the handler module is missing.

- [ ] **Step 3: Implement handlers and dependency wiring**

Create one `SiteStatusService` in `bot/main.py`, register its router before the broad staff router, and
pass the service through aiogram polling workflow data. Keep callback responses within Telegram limits
and never include internal paths or raw exceptions.

- [ ] **Step 4: Verify GREEN and bot regression**

Run: `python -m pytest bot/tests -q`  
Expected: all bot tests PASS.

- [ ] **Step 5: Commit**

```bash
git add bot/keyboards/site_status.py bot/handlers/site_status.py bot/tests/test_site_status_handlers.py bot/main.py
git commit -m "feat(bot): handle site status controls"
```

### Task 4: Scope-aware host restart helper

**Files:**

- Modify: `scripts/test-restart-services-helper.sh`
- Modify: `deploy/supapro-restart-services.sh`
- Modify: `deploy/supapro-control-restart.service`

**Interfaces:**

- Consumes spool requests with optional `scope`; missing scope means legacy `services`, exact `web`
  means web-only.
- Produces status JSON with the accepted scope and safe error codes.

- [ ] **Step 1: Extend the failing shell test**

Create one `scope:"web"` request and assert the command log contains only:

```text
systemctl restart supapro-web@blue.service
```

Then create a legacy services request and retain assertions for the worker and both bot containers.
Add rejection tests for mismatched request IDs and unknown scopes. Assert the second request within
120 seconds returns `RESTART_COOLDOWN`.

- [ ] **Step 2: Verify RED**

Run: `bash scripts/test-restart-services-helper.sh`  
Expected: FAIL because every request currently restarts all services and cooldown is 60 seconds.

- [ ] **Step 3: Implement strict scope validation**

Parse only `requestId`, `scope`, and timestamps through fixed Python JSON parsing; never evaluate shell
content. Default an absent scope to `services` for existing `/system` requests. For `web`, restart and
health-check only the active web service. Set `cooldown_seconds=120` and keep the fixed service-name
allowlist.

- [ ] **Step 4: Verify GREEN and syntax**

Run: `bash -n deploy/supapro-restart-services.sh`  
Run: `bash scripts/test-restart-services-helper.sh`  
Expected: both PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/test-restart-services-helper.sh deploy/supapro-restart-services.sh deploy/supapro-control-restart.service
git commit -m "feat(ops): support web-only restart requests"
```

### Task 5: Container access and deployment documentation

**Files:**

- Modify: `bot/docker-compose.bot.yaml`
- Modify: `deploy/README.md`
- Modify: `src/deployment-config.test.ts`

**Interfaces:**

- Consumes: host numeric `SUPAPRO_CONTROL_GID` supplied to Compose.
- Mounts: `/run/supapro-control:/run/supapro-control` only for the staff bot.

- [ ] **Step 1: Write failing deployment assertions**

Assert the staff bot has the control bind mount, supplemental group, and required environment values;
assert the client bot has none of them. Assert the runbook derives the host GID with
`getent group pilot-plus` and refuses an empty value.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/deployment-config.test.ts`  
Expected: FAIL because the staff bot is not wired to the spool.

- [ ] **Step 3: Implement Compose and runbook wiring**

Add to `telegram-bot` only:

```yaml
group_add:
  - '${SUPAPRO_CONTROL_GID:?SUPAPRO_CONTROL_GID is required}'
volumes:
  - /run/supapro-control:/run/supapro-control
```

Document required bot env values, host directory ownership, Compose validation, and rollback. Do not
mount the control directory into the client bot.

- [ ] **Step 4: Verify GREEN and complete regression**

Run: `npx vitest run src/deployment-config.test.ts`  
Run: `python -m unittest deploy/test_supapro_site_status.py -v`  
Run: `python -m pytest bot/tests -q`  
Run: `bash scripts/test-restart-services-helper.sh`  
Run: `git diff --check`  
Expected: all PASS with no warnings caused by the change.

- [ ] **Step 5: Commit**

```bash
git add bot/docker-compose.bot.yaml deploy/README.md src/deployment-config.test.ts
git commit -m "docs(ops): wire Telegram site controls"
```

### Task 6: Production rollout and live proof

**Files:**

- No source changes expected.

**Interfaces:**

- Consumes the verified commits from Tasks 1–5.
- Produces a live staff-group test and health evidence.

- [ ] **Step 1: Install host files and assets**

Deploy the verified release, install the watchdog and restart helper, recreate `/run/supapro-control`,
derive `SUPAPRO_CONTROL_GID`, and rebuild only the staff bot container.

- [ ] **Step 2: Validate without restarting production dependencies**

Check the site, watchdog timer, staff bot health, restart path unit, and absence of PostgreSQL, Redis,
nginx, fine-sync, telemetry-worker, or client-bot restarts.

- [ ] **Step 3: Send one live test card**

Send a site-status test message to the configured staff group. Verify the photo is inside the message,
all buttons render, check/status respond, unauthorized restart is denied, and the authorized
confirmation restarts only the active web slot.

- [ ] **Step 4: Verify recovery from a phone**

Open `https://supapro.ru/` from the owner's phone and confirm the watchdog publishes the restored card.
Record command/service evidence without exposing credentials.

- [ ] **Step 5: Final handoff**

Report the exact buttons, test results, live site status, and whether the live web-only restart proof
completed. Do not claim success for any unperformed production check.
