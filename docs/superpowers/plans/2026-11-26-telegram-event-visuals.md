# Telegram Event Visuals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a reviewed 1280 × 427 event illustration above every Supa Pro staff-group Telegram notification without changing its text, buttons, routing, or delivery reliability.

**Architecture:** A TypeScript manifest maps semantic group events to versioned public PNG URLs and notification hydration adds one `previewUrl`. The Python aiogram worker sends the existing message with a large link preview above the text and retries without the preview when Telegram rejects it. Static assets are generated once, reviewed, and dimension-checked in the repository.

**Tech Stack:** TypeScript, Prisma notification jobs, Next.js public assets, Python 3.12, aiogram 3.30, Vitest, pytest, Sharp.

## Global Constraints

- Product name is **Supa Pro**; Russian uppercase **СУПА ПРО** is allowed.
- Every production asset is exactly `1280 × 427`, sRGB PNG, and contains no text, numbers, watermark, fabricated logo, or recognizable manufacturer branding.
- The selected style is graphite tactile isometric miniatures with warm ivory subjects and semantic coral, amber, green, or blue accents.
- Existing notification text, HTML formatting, inline buttons, recipients, idempotency keys, and acknowledgements must remain unchanged.
- Unknown or future notification kinds must receive no preview rather than an incorrect one.
- The worker must retry once without link-preview media after a Telegram preview failure.

---

### Task 1: Event visual manifest and exhaustive mapping

**Files:**
- Create: `src/modules/bot-api/event-visuals.ts`
- Test: `src/modules/bot-api/event-visuals.test.ts`

**Interfaces:**
- Produces: `groupEventVisualUrl(input: GroupEventVisualInput): string | null`
- Produces: `GROUP_EVENT_VISUAL_KEYS: readonly GroupEventVisualKey[]`

- [ ] **Step 1: Write the failing mapping tests**

Cover all 19 `OperationalAlertMessageInput['kind']` values, `HANDOVER`, `RETURN`, `EXTENSION`, daily digest parts, and every standalone group template. Assert unknown values return `null`.

```ts
expect(groupEventVisualUrl({ template: 'OPERATIONAL_ALERT', kind: 'SPEEDING' }))
  .toBe('https://supapro.ru/bot-events/v1/speeding.png');
expect(groupEventVisualUrl({ template: 'RENTAL_LIFECYCLE', kind: 'HANDOVER' }))
  .toBe('https://supapro.ru/bot-events/v1/rental-started.png');
expect(groupEventVisualUrl({ template: 'UNKNOWN' })).toBeNull();
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/modules/bot-api/event-visuals.test.ts`  
Expected: FAIL because `event-visuals.ts` does not exist.

- [ ] **Step 3: Implement the typed manifest**

Use explicit readonly records for operational kinds, lifecycle kinds, digest parts, and standalone templates. Build URLs only from keys present in the manifest.

```ts
const ASSET_BASE = 'https://supapro.ru/bot-events/v1';
export function groupEventVisualUrl(input: GroupEventVisualInput) {
  const key = resolveGroupEventVisualKey(input);
  return key ? `${ASSET_BASE}/${key}.png` : null;
}
```

- [ ] **Step 4: Run the test and verify GREEN**

Run: `npx vitest run src/modules/bot-api/event-visuals.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/bot-api/event-visuals.ts src/modules/bot-api/event-visuals.test.ts
git commit -m "feat(bot): map group events to visual assets"
```

### Task 2: Generate and validate the 31 production assets

**Files:**
- Create: `public/bot-events/v1/*.png`
- Create: `scripts/validate-bot-event-visuals.mjs`
- Modify: `package.json`
- Test: `scripts/validate-bot-event-visuals.test.ts`

**Interfaces:**
- Consumes: `GROUP_EVENT_VISUAL_KEYS`
- Produces: one exact-dimension PNG per visual key and `npm run test:bot-visuals`

- [ ] **Step 1: Write the failing asset validation test**

The test imports the manifest, opens every corresponding PNG with Sharp, and asserts `width === 1280`, `height === 427`, and `format === 'png'`.

```ts
for (const key of GROUP_EVENT_VISUAL_KEYS) {
  const metadata = await sharp(`public/bot-events/v1/${key}.png`).metadata();
  expect(metadata).toMatchObject({ width: 1280, height: 427, format: 'png' });
}
```

- [ ] **Step 2: Run the validator and verify RED**

Run: `npx vitest run scripts/validate-bot-event-visuals.test.ts`  
Expected: FAIL with missing PNG assets.

- [ ] **Step 3: Generate one image per approved catalogue scene**

Use the built-in image generator once per distinct asset. Repeat the same material, camera, platform, and lighting constraints in every prompt, changing only the physical event scene and semantic accent. Crop with Sharp using `fit: 'cover'`, then resize to exactly 1280 × 427 and optimize PNG output.

- [ ] **Step 4: Add the command and make the validator pass**

```json
"test:bot-visuals": "vitest run scripts/validate-bot-event-visuals.test.ts"
```

Run: `npm run test:bot-visuals`  
Expected: PASS for all 31 assets.

- [ ] **Step 5: Commit**

```bash
git add public/bot-events/v1 scripts/validate-bot-event-visuals.mjs scripts/validate-bot-event-visuals.test.ts package.json
git commit -m "feat(bot): add event illustration set"
```

### Task 3: Attach visual URLs to hydrated group notifications

**Files:**
- Modify: `src/modules/bot-api/notifications.ts`
- Modify: `src/modules/bot-api/notifications.test.ts`
- Modify: `src/modules/bot-api/client-support.ts`
- Modify: `src/modules/leads/avito/intake.ts`
- Modify: `src/modules/leads/avito/reminder.ts`
- Modify: `src/modules/rentals/settlement/server/actions.ts`

**Interfaces:**
- Consumes: `groupEventVisualUrl()`
- Produces: optional `payload.previewUrl` on every staff-group job in the catalogue

- [ ] **Step 1: Write failing notification payload assertions**

Add assertions beside existing message and action checks:

```ts
expect(claimed.payload).toMatchObject({
  previewUrl: 'https://supapro.ru/bot-events/v1/speeding.png',
});
```

Cover operational alerts, lifecycle variants, all digest parts, lead/Avito jobs, support requests, deposit return, lease reminders, and weekly inspection.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `npx vitest run src/modules/bot-api/notifications.test.ts src/modules/bot-api/client-support.test.ts src/modules/leads/avito/intake.test.ts src/modules/leads/avito/reminder.test.ts`  
Expected: FAIL because `previewUrl` is missing.

- [ ] **Step 3: Add preview URLs without changing existing payload fields**

Hydrated templates resolve their semantic variant. Jobs that already contain a final formatted message add their stable standalone template URL when enqueued.

```ts
const previewUrl = groupEventVisualUrl({ template: 'OPERATIONAL_ALERT', kind });
payload: { message, parseMode: 'HTML', actions, ...(previewUrl ? { previewUrl } : {}) }
```

- [ ] **Step 4: Run focused tests and verify GREEN**

Run the Step 2 command.  
Expected: PASS with all existing text/action assertions unchanged.

- [ ] **Step 5: Commit**

```bash
git add src/modules/bot-api src/modules/leads/avito src/modules/rentals/settlement/server/actions.ts
git commit -m "feat(bot): attach visuals to group notifications"
```

### Task 4: Render a large Telegram preview with safe fallback

**Files:**
- Modify: `bot/services/notifications.py`
- Modify: `bot/tests/test_notifications.py`

**Interfaces:**
- Consumes: optional string `payload.previewUrl`
- Preserves: one acknowledged Telegram message, existing HTML parse mode, reply markup, and recipient rules

- [ ] **Step 1: Write failing Python tests**

Assert that `send_message` receives `LinkPreviewOptions(url=..., prefer_large_media=True, show_above_text=True)` for an HTTPS preview URL. Simulate `TelegramBadRequest` and assert the retry omits only `link_preview_options` while preserving the text and markup.

```py
await send_notification(bot, -100777, job)
method = bot.session.calls[0]
assert method.link_preview_options.url.endswith('/speeding.png')
assert method.link_preview_options.prefer_large_media is True
```

- [ ] **Step 2: Run pytest and verify RED**

Run: `cd bot && uv run pytest tests/test_notifications.py -q`  
Expected: FAIL because link-preview options are not built.

- [ ] **Step 3: Implement validated preview options and fallback**

Import `LinkPreviewOptions`, accept only `https://supapro.ru/bot-events/v1/` URLs, and pass the options to `send_message`. On `TelegramBadRequest`, first retry without preview; if markup is rejected too, preserve the existing final retry without markup.

- [ ] **Step 4: Run pytest and verify GREEN**

Run the Step 2 command.  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add bot/services/notifications.py bot/tests/test_notifications.py
git commit -m "feat(bot): render event image previews"
```

### Task 5: Full verification and zero-downtime production rollout

**Files:**
- Modify only if verification exposes a defect.

- [ ] **Step 1: Run focused regression suites**

```bash
npm run test:bot-visuals
npx vitest run src/modules/bot-api/event-visuals.test.ts src/modules/bot-api/notifications.test.ts
cd bot && uv run pytest tests/test_notifications.py tests/test_notification_isolation.py -q
```

Expected: all PASS.

- [ ] **Step 2: Run repository checks**

```bash
npm run typecheck
npm run build
git diff --check
```

Expected: all commands exit 0.

- [ ] **Step 3: Deploy one immutable release**

Copy the committed release to a new `/opt/pilot-plus/releases/<timestamp>-bot-visuals-<sha>` directory, build there, and activate it with `deploy/supapro-zero-downtime-deploy.sh`. Restart the two Telegram bot containers only after public asset checks pass.

- [ ] **Step 4: Verify production**

Check at least `speeding.png`, `rental-started.png`, and `digest-critical.png` return HTTP 200 with `image/png`. Verify web health, bot containers, notification worker logs, and that no failed jobs were introduced.

- [ ] **Step 5: Controlled canary**

After owner confirmation, enqueue one safe test group message using the `speeding` visual and verify the large preview, full text, and buttons on mobile Telegram.

- [ ] **Step 6: Commit any verification-only fixes**

```bash
git add <verified-fix-files>
git commit -m "fix(bot): harden event visual delivery"
```
