# Company Automation Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a company-wide automation center in the Supa Pro profile where the owner can inspect integrations and safely enable, pause, and configure real notification automations.

**Architecture:** Add one tenant-scoped persistence model for automation policy overrides while preserving current behavior when no row exists. A typed registry describes the available automations, server adapters combine policy, runtime health, and existing integration state, and every affected producer checks the policy only after an event is confirmed and immediately before it queues an external action. The existing Avito control remains the source of truth and is presented through the same UI contract instead of being duplicated.

**Tech Stack:** Next.js 16 App Router and Server Actions, React 19, TypeScript, Tailwind CSS, React Icons, Prisma/PostgreSQL, Vitest and Testing Library.

## Global Constraints

- Use **Supa Pro** or the established Russian form **СУПА ПРО** for all new visible product copy.
- Reuse the existing Supa Pro design tokens and React Icons package; do not redraw or substitute the production logo.
- Settings are company-scoped; only the authenticated `SUPER_ADMIN` owner with company membership can mutate them.
- Disabling an automation stops its external notification or automatic action, not source-event persistence or GPS ingestion.
- A missing setting row preserves the current production behavior by resolving to enabled.
- Existing Avito control remains authoritative and keeps its present safety checks.
- Do not add UI-only switches: every enabled control must alter server behavior.
- Do not expose integration secrets, tokens, or full external identifiers.
- Keep unrelated dirty files, especially fines and rental-constructor work, untouched.

---

## File Structure

### New module

- `src/modules/company-automation/keys.ts` — stable TypeScript keys, groups, labels and defaults.
- `src/modules/company-automation/types.ts` — UI/server contracts shared by the profile and actions.
- `src/modules/company-automation/server/policy.ts` — tenant-scoped policy reads, upserts and runtime markers.
- `src/modules/company-automation/server/access.ts` — resolves the owner and company without depending on Avito connectivity.
- `src/modules/company-automation/server/queries.ts` — builds automation and integration cards from real data.
- `src/modules/company-automation/server/actions.ts` — validated Server Actions with audit logging.
- `src/modules/company-automation/components/CompanyAutomationCenter.tsx` — filters, summary and responsive card grid.
- `src/modules/company-automation/components/AutomationCard.tsx` — accessible switch/status card.
- `src/modules/company-automation/components/AutomationSettingsDrawer.tsx` — focused settings panel for one scenario.

### Existing files changed

- `src/database/prisma/schema.prisma` and a new migration — store company policy overrides.
- `src/modules/profile/ProfilePage.tsx` and `ProfileWorkspace.tsx` — replace the single Avito card with the center.
- `src/modules/profile/AvitoControlCard.tsx` — retire direct rendering after the adapter is live, keeping it until regression tests move.
- Notification/event producers under `src/modules/bot-api`, `src/modules/telematics`, `src/modules/vehicles`, `src/modules/fuel-stations`, and `src/modules/fines` — add late policy gates.
- `src/app/(protected)/ui-kit/sections.tsx` — add the production automation card specimen without changing existing examples.

---

### Task 1: Persist company automation policy overrides

**Files:**
- Modify: `src/database/prisma/schema.prisma`
- Create: `src/database/prisma/migrations/20261117090000_add_company_automation_settings/migration.sql`
- Create: `src/database/prisma/company-automation-schema.test.ts`

**Interfaces:**
- Produces: Prisma model `CompanyAutomationSetting` with `@@unique([companyId, key])`.
- Produces: `Company.automationSettings` relation consumed by policy queries.

- [ ] **Step 1: Write the failing schema test**

```ts
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const schema = readFileSync('src/database/prisma/schema.prisma', 'utf8');

it('stores one company-scoped override per automation key', () => {
  expect(schema).toContain('model CompanyAutomationSetting');
  expect(schema).toContain('automationSettings');
  expect(schema).toContain('@@unique([companyId, key])');
});
```

- [ ] **Step 2: Run the schema test and verify RED**

Run: `npx vitest run src/database/prisma/company-automation-schema.test.ts`

Expected: FAIL because the model and relation do not exist.

- [ ] **Step 3: Add the Prisma relation and model**

```prisma
model CompanyAutomationSetting {
  id            String   @id @default(cuid())
  companyId     String
  company       Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  key           String   @db.VarChar(80)
  enabled       Boolean
  config        Json?
  lastRunAt     DateTime? @db.Timestamptz(3)
  lastSuccessAt DateTime? @db.Timestamptz(3)
  lastErrorCode String?
  createdAt     DateTime @default(now()) @db.Timestamptz(3)
  updatedAt     DateTime @updatedAt @db.Timestamptz(3)

  @@unique([companyId, key])
  @@index([companyId, enabled])
}
```

Add `automationSettings CompanyAutomationSetting[]` to `Company`.

- [ ] **Step 4: Add an idempotent migration**

```sql
CREATE TABLE "CompanyAutomationSetting" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "key" VARCHAR(80) NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "config" JSONB,
  "lastRunAt" TIMESTAMPTZ(3),
  "lastSuccessAt" TIMESTAMPTZ(3),
  "lastErrorCode" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "CompanyAutomationSetting_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CompanyAutomationSetting_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CompanyAutomationSetting_companyId_key_key"
  ON "CompanyAutomationSetting"("companyId", "key");
CREATE INDEX "CompanyAutomationSetting_companyId_enabled_idx"
  ON "CompanyAutomationSetting"("companyId", "enabled");
```

- [ ] **Step 5: Validate Prisma and verify GREEN**

Run: `npx prisma format && npx prisma validate && npx prisma generate && npx vitest run src/database/prisma/company-automation-schema.test.ts`

Expected: schema validation succeeds and the test passes.

- [ ] **Step 6: Commit**

```bash
git add src/database/prisma/schema.prisma src/database/prisma/migrations/20261117090000_add_company_automation_settings/migration.sql src/database/prisma/company-automation-schema.test.ts
git commit -m "feat(automation): add company policy storage"
```

### Task 2: Define the typed registry and policy service

**Files:**
- Create: `src/modules/company-automation/keys.ts`
- Create: `src/modules/company-automation/types.ts`
- Create: `src/modules/company-automation/server/policy.ts`
- Create: `src/modules/company-automation/server/policy.test.ts`

**Interfaces:**
- Produces: `AutomationKey`, `AUTOMATION_DEFINITIONS`, `isAutomationEnabled`, `setAutomationPolicy`, `recordAutomationResult`.
- Consumes: `PrismaClient.companyAutomationSetting` from Task 1.

- [ ] **Step 1: Write failing policy tests**

```ts
it('preserves production behavior when no override exists', async () => {
  database.companyAutomationSetting.findUnique.mockResolvedValue(null);
  await expect(isAutomationEnabled('company-1', 'RENTAL_RETURN_REMINDER', database)).resolves.toBe(true);
});

it('returns the stored tenant-scoped override', async () => {
  database.companyAutomationSetting.findUnique.mockResolvedValue({ enabled: false });
  await expect(isAutomationEnabled('company-1', 'SPEEDING_ALERT', database)).resolves.toBe(false);
  expect(database.companyAutomationSetting.findUnique).toHaveBeenCalledWith({
    where: { companyId_key: { companyId: 'company-1', key: 'SPEEDING_ALERT' } },
    select: { enabled: true },
  });
});
```

- [ ] **Step 2: Run the policy tests and verify RED**

Run: `npx vitest run src/modules/company-automation/server/policy.test.ts`

Expected: FAIL because the module is missing.

- [ ] **Step 3: Add stable keys and registry metadata**

Define this exact union in `keys.ts`:

```ts
export const AUTOMATION_KEYS = [
  'NEW_LEAD_STAFF_ALERT',
  'RENTAL_RETURN_REMINDER',
  'OVERDUE_RETURN_ALERT',
  'LEASE_PAYMENT_REMINDER',
  'DEPOSIT_CLOSURE_REMINDER',
  'SPEEDING_ALERT',
  'HARSH_ACCELERATION_ALERT',
  'HARSH_BRAKING_ALERT',
  'REGIONAL_GEOFENCE_ALERT',
  'SIGNAL_LOSS_ALERT',
  'SERVICE_STAY_ALERT',
  'IMPOUND_STAY_ALERT',
  'FUEL_STATION_ALERT',
  'SCHEDULED_FINE_SYNC',
  'NEW_FINE_ALERT',
  'FINE_PAYMENT_REMINDER',
  'MISSING_FINE_ARCHIVE',
] as const;

export type AutomationKey = (typeof AUTOMATION_KEYS)[number];
```

Add definitions with Russian labels, group, description, default recipients, whether confirmation is required, and an icon identifier. Do not store React components in the server registry.

- [ ] **Step 4: Implement late policy reads and idempotent upserts**

```ts
export async function isAutomationEnabled(
  companyId: string,
  key: AutomationKey,
  database: Pick<PrismaClient, 'companyAutomationSetting'> = prisma,
) {
  const setting = await database.companyAutomationSetting.findUnique({
    where: { companyId_key: { companyId, key } },
    select: { enabled: true },
  });
  return setting?.enabled ?? true;
}
```

`setAutomationPolicy` must upsert only the provided company/key and merge validated JSON configuration. `recordAutomationResult` updates `lastRunAt`, `lastSuccessAt`, and `lastErrorCode` without changing `enabled`.

- [ ] **Step 5: Run tests and typecheck**

Run: `npx vitest run src/modules/company-automation/server/policy.test.ts && npm run typecheck`

Expected: all policy tests and TypeScript pass.

- [ ] **Step 6: Commit**

```bash
git add src/modules/company-automation
git commit -m "feat(automation): add typed company policy service"
```

### Task 3: Add owner access, audited actions and real integration health

**Files:**
- Create: `src/modules/company-automation/server/access.ts`
- Create: `src/modules/company-automation/server/actions.ts`
- Create: `src/modules/company-automation/server/actions.test.ts`
- Create: `src/modules/company-automation/server/queries.ts`
- Create: `src/modules/company-automation/server/queries.test.ts`
- Modify: `src/modules/profile/avito-actions.ts`

**Interfaces:**
- Produces: `getCompanyAutomationCenterData(): Promise<AutomationCenterData | null>`.
- Produces: `updateCompanyAutomationAction(input): Promise<ActionResult<AutomationCenterItem>>`.
- Reuses: `readAvitoControl` and `setAvitoControl` as the source of truth for `AVITO_AUTOREPLY`.

- [ ] **Step 1: Write tenant and audit tests**

Cover these exact cases:

```ts
it('denies a member before reading or writing company settings', async () => {});
it('uses only a company shared by the owner and the active membership', async () => {});
it('writes old and new state to AuditLog in the same transaction', async () => {});
it('returns integration health without tokens or credentials', async () => {});
```

Expected audit payload:

```ts
{
  action: 'UPDATE',
  entityType: 'SYSTEM',
  entityId: 'company-automation:company-1:SPEEDING_ALERT',
  entityLabel: 'Превышение скорости',
  changes: { before: { enabled: true }, after: { enabled: false } },
}
```

- [ ] **Step 2: Run action/query tests and verify RED**

Run: `npx vitest run src/modules/company-automation/server/actions.test.ts src/modules/company-automation/server/queries.test.ts`

Expected: FAIL because access, actions and queries are missing.

- [ ] **Step 3: Implement owner-company resolution**

Resolve the company using an active `CompanyMember` for the authenticated user. Require `session.user.role === 'SUPER_ADMIN'`; do not require an Avito dialogue or Telegram binding just to open the automation center.

- [ ] **Step 4: Implement the action with Zod validation and transaction audit**

Input contract:

```ts
const updateAutomationSchema = z.object({
  key: z.enum(AUTOMATION_KEYS),
  enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()).optional(),
});
```

For `AVITO_AUTOREPLY`, route the update to the existing `setAvitoControl`. For policy keys, call `setAutomationPolicy` and create the audit entry in the same transaction.

- [ ] **Step 5: Build integration cards from real records**

Query only safe fields from:

- `TelematicsIntegration`: `enabled`, `lastAttemptAt`, `lastSuccessAt`, `lastErrorCode`;
- `FineIntegration`: same safe health fields;
- `TelegramGroupBinding`: existence and `updatedAt`;
- `AvitoDialogue`: latest activity timestamp;
- existing backup health source only if it provides a verified timestamp; otherwise omit the backup card from the first render.

Map connection status to `CONNECTED`, `ATTENTION`, or `NOT_CONNECTED`. Never serialize encrypted columns.

- [ ] **Step 6: Run tests and commit**

Run: `npx vitest run src/modules/company-automation/server && npm run typecheck`

```bash
git add src/modules/company-automation/server src/modules/profile/avito-actions.ts
git commit -m "feat(automation): add audited company controls"
```

### Task 4: Gate real notification producers without stopping source events

**Files:**
- Modify: `src/modules/bot-api/notifications.ts`
- Modify: `src/modules/bot-api/lease-payment-reminders.ts`
- Modify: `src/modules/bot-api/gps-event-notifications.ts`
- Modify: `src/modules/bot-api/client-regional-geofence-notifications.ts`
- Modify: `src/modules/fuel-stations/server/visit-service.ts`
- Modify: `src/modules/vehicles/server/service-visit-service.ts`
- Modify: `src/modules/telematics/glonasssoft/sync-company.server.ts`
- Modify: `src/modules/bot-api/scheduled-fine-sync.ts`
- Test: corresponding existing `*.test.ts` files beside each producer.

**Interfaces:**
- Consumes: `isAutomationEnabled(companyId, key, database)` from Task 2.
- Guarantees: source events and state transitions persist even when notifications are paused.

- [ ] **Step 1: Add regression tests for paused policies**

For each producer, mock `isAutomationEnabled` as `false` and assert both sides:

```ts
expect(database.vehicleEvent.create).toHaveBeenCalled();
expect(database.botNotificationJob.createMany).not.toHaveBeenCalled();
```

Use the equivalent persisted source assertion for rentals, fines, service visits and geofence state.

- [ ] **Step 2: Run the producer tests and verify RED**

Run the focused files:

```bash
npx vitest run \
  src/modules/bot-api/client-return-reminders.test.ts \
  src/modules/bot-api/lease-payment-reminders.test.ts \
  src/modules/bot-api/gps-event-notifications.test.ts \
  src/modules/bot-api/client-regional-geofence-notifications.test.ts \
  src/modules/fuel-stations/server/visit-service.test.ts \
  src/modules/vehicles/server/service-visit-service.test.ts \
  src/modules/bot-api/scheduled-fine-sync.test.ts
```

Expected: new paused-policy assertions fail.

- [ ] **Step 3: Add late policy gates**

Evaluate policy only after a detector or schedule has found real work and immediately before job creation. Map event kinds exactly:

```ts
const gpsKeyByType = {
  SPEEDING: 'SPEEDING_ALERT',
  HARSH_ACCELERATION: 'HARSH_ACCELERATION_ALERT',
  HARSH_BRAKING: 'HARSH_BRAKING_ALERT',
} as const satisfies Partial<Record<VehicleEventType, AutomationKey>>;
```

Apply equivalent fixed keys for return, lease payment, geofence, signal loss, service, impound, fuel station, scheduled fine sync and new-fine alerts.

- [ ] **Step 4: Record runtime outcomes**

After a successful idempotent queue, call `recordAutomationResult` with `success: true`. On a handled external error, record a stable error code without storing message text or PII. Runtime recording must never roll back the source event.

- [ ] **Step 5: Verify focused tests and telematics regression suite**

Run:

```bash
npx vitest run src/modules/bot-api src/modules/fuel-stations src/modules/vehicles/server/service-visit-service.test.ts src/modules/telematics/glonasssoft/sync-company.server.test.ts
```

Expected: all selected tests pass and existing geofence/state tests remain green.

- [ ] **Step 6: Commit**

```bash
git add src/modules/bot-api src/modules/fuel-stations/server src/modules/vehicles/server/service-visit-service.ts src/modules/telematics/glonasssoft/sync-company.server.ts
git commit -m "feat(automation): honor company notification policies"
```

### Task 5: Build the production automation center UI

**Files:**
- Create: `src/modules/company-automation/components/CompanyAutomationCenter.tsx`
- Create: `src/modules/company-automation/components/AutomationCard.tsx`
- Create: `src/modules/company-automation/components/AutomationSettingsDrawer.tsx`
- Create: `src/modules/company-automation/components/CompanyAutomationCenter.test.tsx`
- Modify: `src/modules/profile/ProfileWorkspace.tsx`
- Modify: `src/modules/profile/ProfilePage.tsx`
- Modify: `src/modules/profile/ProfileWorkspace.test.tsx`

**Interfaces:**
- Consumes: `AutomationCenterData` and `updateCompanyAutomationAction` from Task 3.
- Produces: accessible company-level automation controls in the existing profile tab.

- [ ] **Step 1: Write failing interaction tests**

Test the following visible behavior:

```ts
it('filters cards by group and state without navigation', async () => {});
it('keeps the switch unchanged until the server confirms success', async () => {});
it('rolls the switch back and shows the server error', async () => {});
it('opens one focused settings drawer and restores trigger focus on close', async () => {});
it('shows integration health without rendering secret fields', async () => {});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/company-automation/components/CompanyAutomationCenter.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: FAIL because the center is not rendered.

- [ ] **Step 3: Implement the layout**

Use this hierarchy:

```tsx
<section aria-labelledby="company-automation-title">
  <AutomationSummary />
  <Tabs aria-label="Категории автоматизации" />
  <AutomationStateFilters />
  <div className="grid gap-3 lg:grid-cols-2">
    {visibleItems.map((item) => <AutomationCard key={item.key} item={item} />)}
  </div>
  <IntegrationGrid />
  <AutomationSettingsDrawer />
</section>
```

Cards must use the existing semantic tokens, `Button`, `Badge`, `Tabs`, `AnchoredPopover`/dialog primitives and React Icons. Add no emoji.

- [ ] **Step 4: Implement confirmed switches**

Maintain a pending key and update local state only when `result.ok === true`. Critical automations show a confirmation dialog explaining that source events remain stored while messages stop.

- [ ] **Step 5: Replace profile wiring**

`ProfilePage` loads `getCompanyAutomationCenterData`. `ProfileWorkspace` shows the Automation tab whenever data is available, not only when Avito is connected. Keep `AvitoControlCard` unrendered but intact until its tests are migrated.

- [ ] **Step 6: Verify UI tests and commit**

Run: `npx vitest run src/modules/company-automation/components src/modules/profile`

```bash
git add src/modules/company-automation/components src/modules/profile
git commit -m "feat(profile): add company automation center"
```

### Task 6: Add the new pattern to the Supa Pro design system

**Files:**
- Modify: `src/app/(protected)/ui-kit/sections.tsx`
- Modify: `tests/ui-kit.spec.ts`

**Interfaces:**
- Consumes: production `AutomationCard` with fixture data.
- Produces: one documented card, switch, error, paused and integration state in `/ui-kit`.

- [ ] **Step 1: Add a failing browser assertion**

```ts
test('витрина показывает состояния автоматизации компании', async ({ page }) => {
  await page.goto('/ui-kit#product-automation');
  await expect(page.getByRole('heading', { name: 'Автоматизация компании' })).toBeVisible();
  await expect(page.getByText('Работает')).toBeVisible();
  await expect(page.getByText('Требует внимания')).toBeVisible();
});
```

- [ ] **Step 2: Run the browser test and verify RED**

Run: `npx playwright test tests/ui-kit.spec.ts --grep "Автоматизация компании" --workers=1`

Expected: FAIL because the section does not exist.

- [ ] **Step 3: Add the production specimen**

Render the same component contract used by the profile. Show light/dark compatible semantic states and compact mobile width; do not duplicate the production card markup inside `sections.tsx`.

- [ ] **Step 4: Run targeted UI tests**

Run: `npx playwright test tests/ui-kit.spec.ts --grep "Автоматизация компании" --workers=1`

Expected: PASS with no horizontal overflow.

- [ ] **Step 5: Commit**

```bash
git add src/app/(protected)/ui-kit/sections.tsx tests/ui-kit.spec.ts
git commit -m "docs(ui-kit): add automation center states"
```

### Task 7: Final verification and deployment preparation

**Files:**
- Modify if verification reveals a task-local defect: files listed above only.
- Create: `docs/runbooks/company-automation-center.md`

**Interfaces:**
- Produces: tested migration/runbook and deploy-ready branch; does not deploy automatically.

- [ ] **Step 1: Write the rollout runbook**

Document these exact production steps:

1. create a fresh PostgreSQL backup;
2. run `npx prisma migrate deploy --schema src/database/prisma/schema.prisma`;
3. run `npx prisma generate`;
4. deploy application and workers from the same release;
5. verify Avito, GLONАСССофт, Telegram and fine-integration cards;
6. toggle one non-critical automation off and on, confirming audit and job suppression;
7. roll back application code without deleting policy rows if canary fails.

- [ ] **Step 2: Run relevant automated checks**

```bash
npx vitest run src/modules/company-automation src/modules/profile src/modules/bot-api src/modules/fuel-stations src/modules/vehicles/server/service-visit-service.test.ts src/modules/telematics/glonasssoft/sync-company.server.test.ts
npm run typecheck
npx eslint src/modules/company-automation src/modules/profile src/modules/bot-api src/modules/fuel-stations src/modules/vehicles/server/service-visit-service.ts src/modules/telematics/glonasssoft/sync-company.server.ts
npm run build
git diff --check
```

Expected: targeted tests, TypeScript, scoped lint, production build and diff check pass. Report any unrelated full-suite failure separately without editing unrelated dirty files.

- [ ] **Step 3: Run authenticated browser checks when credentials are available**

```bash
npx playwright test tests/ui-kit.spec.ts tests/profile.spec.ts --workers=1
```

Verify desktop and mobile, both themes, switch confirmation, failure rollback, keyboard focus and no horizontal overflow.

- [ ] **Step 4: Inspect the final diff**

Confirm:

- no secrets or PII were added;
- source-event persistence remains outside policy gates;
- every visible switch reaches a real server guard;
- Avito still uses its original control;
- only task files and the runbook are committed.

- [ ] **Step 5: Commit the runbook and verification adjustments**

```bash
git add docs/runbooks/company-automation-center.md
git commit -m "docs: add automation center rollout"
```

---

## Spec Coverage Self-Review

- Company-wide scope, owner access and audit: Tasks 1–3.
- Existing Avito behavior: Tasks 3 and 5.
- Real server-side switches with source-event preservation: Tasks 2 and 4.
- Summary, filters, status cards, settings drawer and mobile behavior: Task 5.
- Integration health without secrets: Tasks 3 and 5.
- Shared icons and design-system consistency: Tasks 5 and 6.
- Safe migration, verification and rollback: Task 7.
- No-code scenario builder remains intentionally excluded.
