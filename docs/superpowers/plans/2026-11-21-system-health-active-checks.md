# System Health Active Checks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add real per-card system checks, end-to-end staff Telegram delivery testing, and a guarded restart of only Supa Pro services from `/system`.

**Architecture:** Keep the existing 15-second passive monitor and add a server-only allowlisted active-check registry behind authenticated Route Handlers. Telegram checks use the existing `BotNotificationJob` queue. Service restart requests cross the privilege boundary through an atomic spool file watched by a root-owned systemd path/service; the web process never receives sudo, the Docker socket, or arbitrary command execution.

**Tech Stack:** Next.js 16.2 App Router Route Handlers, React client components, TypeScript, Prisma/PostgreSQL, Vitest/Testing Library, Tailwind CSS with the Supa Pro design system, systemd, Bash.

## Global Constraints

- Product copy uses **Supa Pro** or **СУПА ПРО** and the descriptor **«система управления парком автомобилей»**.
- Only `SUPER_ADMIN` may run active checks or request service restarts.
- Mutations use same-origin JSON `POST`; `GET` handlers never cause side effects.
- The client may send only an allowlisted card key, never commands, unit names, container names, URLs, or arguments.
- The restart action affects only the active Supa Pro web slot, `pilot-plus-glonasssoft-worker.service`, `bot-telegram-bot-1`, and `bot-telegram-client-bot-1`.
- PostgreSQL, Redis, MQTT, ClamAV, Nginx, Docker daemon, the operating system, and the VPS are never restarted.
- All responses use `Cache-Control: private, no-store` and expose only safe error codes.
- Preserve existing light/dark themes, design tokens, navigation, dirty-worktree changes, and blue/green deployment.
- Read the relevant Next.js 16.2 docs in `node_modules/next/dist/docs/` before editing Route Handlers or client boundaries.

---

## File map

**Create**

- `src/modules/system-health/active-check-types.ts` — serializable keys and result contracts shared with the client.
- `src/modules/system-health/active-checks.server.ts` — server-only allowlisted probe registry and cooldown.
- `src/modules/system-health/active-checks.server.test.ts` — adapter, timeout, sanitization, and cooldown tests.
- `src/modules/system-health/telegram-system-check.server.ts` — enqueue and inspect the staff-bot test job.
- `src/modules/system-health/telegram-system-check.server.test.ts` — staff binding and delivery state tests.
- `src/modules/system-health/restart-services.server.ts` — authorization-independent restart request writer/status reader used by routes.
- `src/modules/system-health/restart-services.server.test.ts` — atomic spool, phrase, cooldown, and audit-safe payload tests.
- `src/app/api/system/checks/[key]/route.ts` and `.test.ts` — start one active check.
- `src/app/api/system/checks/[key]/[checkId]/route.ts` and `.test.ts` — poll an asynchronous check.
- `src/app/api/system/restart-services/route.ts` and `.test.ts` — create a guarded restart request.
- `src/app/api/system/restart-services/[requestId]/route.ts` and `.test.ts` — poll restart status.
- `src/modules/system-health/SystemCheckControl.tsx` and `.test.tsx` — one-card diagnostic control.
- `src/modules/system-health/ServiceRestartPanel.tsx` and `.test.tsx` — typed confirmation and reconnect flow.
- `deploy/supapro-control-restart.path`
- `deploy/supapro-control-restart.service`
- `deploy/supapro-restart-services.sh`
- `scripts/test-restart-services-helper.sh`

**Modify**

- `src/modules/system-health/MonitorDashboard.tsx` — render controls and restart panel while preserving passive refresh.
- `src/modules/system-health/monitor-model.ts` — export the stable check-key union and optional active-check metadata if needed.
- `src/app/api/system/monitor/route.test.ts` — retain auth/no-store regression coverage.
- `deploy/README.md` or the existing deployment guide — install paths, ownership, and verification commands.

---

### Task 1: Active-check contract, allowlist, and synchronous probes

**Files:**
- Create: `src/modules/system-health/active-check-types.ts`
- Create: `src/modules/system-health/active-checks.server.ts`
- Create: `src/modules/system-health/active-checks.server.test.ts`
- Create: `src/app/api/system/checks/[key]/route.ts`
- Create: `src/app/api/system/checks/[key]/route.test.ts`
- Modify: `src/modules/system-health/monitor-model.ts`

**Interfaces:**
- Produces `SystemCheckKey`, `ActiveCheckResult`, `isSystemCheckKey`, and `runActiveSystemCheck(key, context)`.
- Consumes existing Prisma, health checks, GLONASSSoft read client, storage, ClamAV, MQTT, and Avito helpers without duplicating their business logic.

- [ ] **Step 1: Write failing contract and registry tests**

```ts
it('rejects keys outside the fixed registry', () => {
  expect(isSystemCheckKey('systemctl restart postgresql')).toBe(false);
});

it('sanitizes adapter failures', async () => {
  const result = await runActiveSystemCheck('postgresql', contextWithFailure('secret-token'));
  expect(result).toMatchObject({ state: 'unavailable', errorCode: 'POSTGRES_UNAVAILABLE' });
  expect(JSON.stringify(result)).not.toContain('secret-token');
});
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `npx vitest run src/modules/system-health/active-checks.server.test.ts`

Expected: FAIL because the registry and runner do not exist.

- [ ] **Step 3: Add the shared serializable contract**

```ts
export const systemCheckKeys = [
  'host', 'timeweb', 'bot-host', 'bot-process', 'telegram', 'avito',
  'glonasssoft', 'rental-documents', 'return-media', 'client-documents',
  'postgresql', 'redis', 'mqtt', 'clamav',
] as const;
export type SystemCheckKey = (typeof systemCheckKeys)[number];
export type ActiveCheckResult = {
  key: SystemCheckKey;
  state: 'healthy' | 'degraded' | 'unavailable' | 'unconfigured';
  checkedAt: string;
  latencyMs: number;
  message: string;
  errorCode: string | null;
  checkId?: string;
  delivery?: { status: 'pending' | 'sent' | 'error' };
};
```

- [ ] **Step 4: Implement the server-only registry**

Use an explicit `Record<SystemCheckKey, ActiveCheckAdapter>`. Wrap each adapter with an 8-second timeout, `performance.now()` latency, safe error mapping, and a 30-second in-memory cooldown keyed by `userId:key`. Reuse existing helpers; do not use `exec`, `eval`, dynamic imports from user input, or shell strings.

- [ ] **Step 5: Add the authenticated POST route**

```ts
export async function POST(request: Request, context: RouteContext<'/api/system/checks/[key]'>) {
  const user = await readSession();
  if (!canViewMonitor(user)) return forbidden(user);
  if (!request.headers.get('content-type')?.includes('application/json')) return unsupported();
  if (!isSameOrigin(request)) return Response.json({ error: 'INVALID_ORIGIN' }, { status: 403 });
  const { key } = await context.params;
  if (!isSystemCheckKey(key)) return Response.json({ error: 'CHECK_NOT_FOUND' }, { status: 404 });
  return noStoreJson(await runActiveSystemCheck(key, { user }));
}
```

- [ ] **Step 6: Test authorization, no-store, invalid origin, invalid content type, unknown key, success, and safe failure**

Run: `npx vitest run src/modules/system-health/active-checks.server.test.ts src/app/api/system/checks/[key]/route.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit Task 1**

```bash
git add src/modules/system-health/active-check-types.ts src/modules/system-health/active-checks.server.ts src/modules/system-health/active-checks.server.test.ts src/modules/system-health/monitor-model.ts 'src/app/api/system/checks/[key]/route.ts' 'src/app/api/system/checks/[key]/route.test.ts'
git commit -m "feat(system): add allowlisted active checks"
```

---

### Task 2: End-to-end Telegram test through the staff queue

**Files:**
- Create: `src/modules/system-health/telegram-system-check.server.ts`
- Create: `src/modules/system-health/telegram-system-check.server.test.ts`
- Create: `src/app/api/system/checks/[key]/[checkId]/route.ts`
- Create: `src/app/api/system/checks/[key]/[checkId]/route.test.ts`
- Modify: `src/modules/system-health/active-checks.server.ts`

**Interfaces:**
- Produces `startStaffTelegramCheck({ companyId, actor })` and `getStaffTelegramCheck(checkId, companyId)`.
- Integrates with the `bot-process` key from Task 1 and the existing `BotNotificationJob` queue.

- [ ] **Step 1: Write failing queue lifecycle tests**

Cover zero bindings, multiple bindings, unique event key, exact safe message, PENDING/PROCESSING → pending, SENT → sent, ERROR/CANCELLED → error, wrong company → not found, and payloads without secrets. The service sends only when exactly one active staff-group binding exists; it returns `STAFF_GROUP_NOT_CONFIGURED` or `MULTIPLE_STAFF_GROUPS` instead of guessing a company.

```ts
expect(create).toHaveBeenCalledWith(expect.objectContaining({
  data: expect.objectContaining({
    template: 'SYSTEM_BILLING_ALERT',
    chatId: 'staff:company-1',
    payload: { message: '✅ СУПА ПРО | Тест системы\n\nРабочий бот принимает и доставляет уведомления.' },
  }),
}));
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/modules/system-health/telegram-system-check.server.test.ts`

Expected: FAIL because the service does not exist.

- [ ] **Step 3: Implement enqueue and safe status lookup**

Use `staff:<companyId>` routing, a CUID check ID, and `system-check:telegram:<checkId>` event key. Return only `checkId`, normalized delivery status, checked time, and safe error code. Record `SCAN/SYSTEM` through `writeAuditLog` after enqueue and after terminal delivery.

- [ ] **Step 4: Implement the polling GET route**

Re-check `SUPER_ADMIN`, key, company scope, and check ID. Return `404` for foreign or unknown checks, never the raw payload or claim token.

- [ ] **Step 5: Run focused tests**

Run: `npx vitest run src/modules/system-health/telegram-system-check.server.test.ts 'src/app/api/system/checks/[key]/[checkId]/route.test.ts' src/modules/bot-api/notification-routing.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit Task 2**

```bash
git add src/modules/system-health/telegram-system-check.server.ts src/modules/system-health/telegram-system-check.server.test.ts src/modules/system-health/active-checks.server.ts 'src/app/api/system/checks/[key]/[checkId]/route.ts' 'src/app/api/system/checks/[key]/[checkId]/route.test.ts'
git commit -m "feat(system): test staff bot delivery"
```

---

### Task 3: Guarded restart request API

**Files:**
- Create: `src/modules/system-health/restart-services.server.ts`
- Create: `src/modules/system-health/restart-services.server.test.ts`
- Create: `src/app/api/system/restart-services/route.ts`
- Create: `src/app/api/system/restart-services/route.test.ts`
- Create: `src/app/api/system/restart-services/[requestId]/route.ts`
- Create: `src/app/api/system/restart-services/[requestId]/route.test.ts`

**Interfaces:**
- Produces `requestServiceRestart(input)` and `readServiceRestartStatus(requestId)`.
- Writes only atomic JSON request/status files under the configured control directory.

- [ ] **Step 1: Write failing service tests**

Test exact phrase `ПЕРЕЗАПУСТИТЬ`, 60-second global cooldown, request ID validation, atomic rename, `0600` request mode, safe status parsing, stale/malformed status handling, and audit payload free of secrets.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/modules/system-health/restart-services.server.test.ts`

Expected: FAIL because restart request helpers do not exist.

- [ ] **Step 3: Implement the spool writer**

```ts
await writeFile(tempPath, JSON.stringify({ requestId, requestedAt, actorUserId }), {
  encoding: 'utf8',
  mode: 0o600,
  flag: 'wx',
});
await rename(tempPath, requestPath);
```

The module imports `server-only`, validates the configured root, never accepts a service list, and writes `UPDATE/SYSTEM` audit before returning `202` data.

- [ ] **Step 4: Add POST and GET routes**

POST validates role, origin, JSON content type, and exact confirmation phrase. GET is read-only and returns only `accepted | restarting | waiting | healthy | failed` plus safe timestamps and error code.

- [ ] **Step 5: Run route and service tests**

Run: `npx vitest run src/modules/system-health/restart-services.server.test.ts src/app/api/system/restart-services/route.test.ts 'src/app/api/system/restart-services/[requestId]/route.test.ts'`

Expected: PASS.

- [ ] **Step 6: Commit Task 3**

```bash
git add src/modules/system-health/restart-services.server.ts src/modules/system-health/restart-services.server.test.ts src/app/api/system/restart-services/route.ts src/app/api/system/restart-services/route.test.ts 'src/app/api/system/restart-services/[requestId]/route.ts' 'src/app/api/system/restart-services/[requestId]/route.test.ts'
git commit -m "feat(system): add guarded service restart requests"
```

---

### Task 4: Root-owned allowlisted restart helper

**Files:**
- Create: `deploy/supapro-control-restart.path`
- Create: `deploy/supapro-control-restart.service`
- Create: `deploy/supapro-restart-services.sh`
- Create: `scripts/test-restart-services-helper.sh`
- Modify: `deploy/README.md` if present; otherwise create `deploy/README.md`

**Interfaces:**
- Consumes atomic request files from Task 3.
- Produces one safe status JSON per request for Task 3 GET polling.

- [ ] **Step 1: Write the failing shell harness**

The harness substitutes fake `systemctl`, `docker`, `flock`, and state-file paths, then asserts the exact allowlist and rejects a second concurrent/cooldown request.

Expected commands, where the helper resolves the active slot to exactly `blue` or `green` before execution:

```text
systemctl restart supapro-web@blue.service  # or supapro-web@green.service
systemctl restart pilot-plus-glonasssoft-worker.service
docker restart bot-telegram-bot-1 bot-telegram-client-bot-1
```

Assert that no command contains `postgres`, `redis`, `nginx`, `docker.service`, `reboot`, or request-controlled text.

- [ ] **Step 2: Run and verify RED**

Run: `bash scripts/test-restart-services-helper.sh`

Expected: FAIL because the helper is missing.

- [ ] **Step 3: Implement the root-owned helper**

Use `set -euo pipefail`, `flock`, fixed constants, active slot validation limited to `blue|green`, atomic status writes, and a trap that writes `failed` with a safe code. Do not source request content into the shell and do not interpolate it into commands.

- [ ] **Step 4: Add systemd path and oneshot units**

The path unit watches the fixed spool directory. The service runs as root with a restrictive filesystem policy and executes only `/usr/local/sbin/supapro-restart-services`. It remains independent of the web service so it can finish while the web slot restarts.

- [ ] **Step 5: Validate units and helper**

Run:

```bash
bash -n deploy/supapro-restart-services.sh
bash scripts/test-restart-services-helper.sh
systemd-analyze verify deploy/supapro-control-restart.path deploy/supapro-control-restart.service
```

Expected: all commands exit 0.

- [ ] **Step 6: Document installation and rollback**

Document directory ownership (`root:pilot-plus`, mode `0770` for request directory; status directory readable by `pilot-plus`), unit installation, daemon reload, enable/start, smoke request, disable, and removal.

- [ ] **Step 7: Commit Task 4**

```bash
git add deploy/supapro-control-restart.path deploy/supapro-control-restart.service deploy/supapro-restart-services.sh deploy/README.md scripts/test-restart-services-helper.sh
git commit -m "ops(system): add allowlisted restart helper"
```

---

### Task 5: Per-card controls and restart UX

**Files:**
- Create: `src/modules/system-health/SystemCheckControl.tsx`
- Create: `src/modules/system-health/SystemCheckControl.test.tsx`
- Create: `src/modules/system-health/ServiceRestartPanel.tsx`
- Create: `src/modules/system-health/ServiceRestartPanel.test.tsx`
- Modify: `src/modules/system-health/MonitorDashboard.tsx`

**Interfaces:**
- Consumes Task 1–3 JSON contracts.
- Produces accessible idle/loading/success/error/stale card controls and restart recovery flow.

- [ ] **Step 1: Write failing component tests**

Cover one-card loading isolation, successful latency, safe error, Telegram polling to SENT, 20-second delivery timeout, confirmation phrase, disabled restart button, reconnect polling every 3 seconds, 120-second failure, focus return, and passive refresh preservation.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/modules/system-health/SystemCheckControl.test.tsx src/modules/system-health/ServiceRestartPanel.test.tsx`

Expected: FAIL because components are missing.

- [ ] **Step 3: Implement the diagnostic control**

Use the shared `Button`, `Badge`, and existing semantic tokens. The card footer has a quiet surface shift, 11–14 px type hierarchy, tabular latency, `aria-live="polite"`, a 44 px target, and only transform/opacity motion respecting reduced motion.

- [ ] **Step 4: Implement the restart panel**

Compose the existing accessible `Modal` primitive rather than a custom overlay. Require exact input, display the fixed service list, call POST once, poll status and `/api/system/monitor`, and refresh all cards after recovery.

- [ ] **Step 5: Integrate into `MonitorDashboard`**

Render `SystemCheckControl` using the card key only when `isSystemCheckKey(card.key)` is true. Keep the current 15-second passive refresh and filter. Place `ServiceRestartPanel` in a separate `Управление сервисами` section below the summary and above filters.

- [ ] **Step 6: Run component and monitor regressions**

Run: `npx vitest run src/modules/system-health/SystemCheckControl.test.tsx src/modules/system-health/ServiceRestartPanel.test.tsx src/app/api/system/monitor/route.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit Task 5**

```bash
git add src/modules/system-health/SystemCheckControl.tsx src/modules/system-health/SystemCheckControl.test.tsx src/modules/system-health/ServiceRestartPanel.tsx src/modules/system-health/ServiceRestartPanel.test.tsx src/modules/system-health/MonitorDashboard.tsx
git commit -m "feat(system): add diagnostic controls"
```

---

### Task 6: Full verification, visual QA, and production rollout

**Files:**
- Modify only files required by failures found in this task.

**Interfaces:**
- Verifies all deliverables from Tasks 1–5 together.

- [ ] **Step 1: Run static and focused checks**

```bash
npm run typecheck
npm run lint
git diff --check
npx vitest run src/modules/system-health src/app/api/system
```

Expected: all pass.

- [ ] **Step 2: Run the production build with the server-safe memory limit**

Run: `$env:NODE_OPTIONS='--max-old-space-size=3072'; npm run build`

Expected: Next.js production build exits 0. The known NFT trace warning may remain; no new warning is accepted.

- [ ] **Step 3: Visual QA at desktop and mobile widths**

Open `/system` in dark and light themes at 1440×900 and 390×844. Verify no overflow, readable card diagnostics, stable filters, modal focus, 44 px targets, and no decorative color drift from the Supa Pro design system.

- [ ] **Step 4: Install the control helper before enabling the restart button in production**

Copy the script and units to their documented paths, verify ownership/modes, run `systemd-analyze verify`, enable the path unit, and confirm its status. If installation fails, deploy UI with the restart action reporting `unconfigured`; never fall back to direct shell execution.

- [ ] **Step 5: Deploy through the existing blue/green script**

Build the immutable release, run targeted tests inside it, switch slots, and verify HTTP 200 before draining the old slot. Preserve automatic rollback.

- [ ] **Step 6: Production smoke tests**

1. Run PostgreSQL, Redis, GLONASSSoft, storage, and Avito checks.
2. Run one staff Telegram test and confirm `SENT` plus receipt in the working group.
3. Trigger one service restart, confirm the web connection temporarily drops, then recovers within 120 seconds.
4. Confirm new GPS worker cycles are `GLONASSSOFT_LIVE_OK` and both bot containers are healthy.
5. Confirm PostgreSQL, Redis, Nginx, Docker daemon, and VPS uptime did not restart.

- [ ] **Step 7: Route any discovered defect back to its owning task**

If verification finds a defect, repeat that task's failing-test → minimal-fix → passing-test → explicit-file commit cycle before redeploying. If verification is clean, do not create an empty commit.
