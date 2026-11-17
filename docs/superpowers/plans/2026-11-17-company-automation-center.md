# Company Automation Module Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single Avito control in the Supa Pro profile with ten company module cards whose switches control real server behavior.

**Architecture:** Store tenant-scoped policy overrides for modules that do not already have an authoritative integration control. Adapt Avito, telematics, fines and Telegram state into one card contract, and add late server-side policy gates immediately before external actions while preserving source events and GPS ingestion.

**Tech Stack:** Next.js 16 App Router and Server Actions, React 19, TypeScript, Tailwind CSS, React Icons, Prisma/PostgreSQL, Vitest and Testing Library.

## Global Constraints

- Use **Supa Pro** or **СУПА ПРО** in all new visible product copy.
- Reuse the existing design tokens, shared UI components and React Icons package.
- Cards are company-scoped; only the authenticated `SUPER_ADMIN` owner may change them.
- A missing policy row preserves current production behavior.
- Turning a module off stops its notifications/actions, never source data collection or persistence.
- Avito remains backed by its existing control and is not duplicated.
- A visible switch must always alter real server behavior.
- Never expose secrets or encrypted integration fields.
- Do not edit unrelated dirty fines or rental-constructor files.

---

### Task 1: Add company module policy storage

**Files:**
- Modify: `src/database/prisma/schema.prisma`
- Create: `src/database/prisma/migrations/20261117090000_add_company_module_settings/migration.sql`
- Create: `src/database/prisma/company-module-setting-schema.test.ts`

**Interfaces:**
- Produces: `CompanyModuleSetting` with one row per `companyId` and `key`.
- Produces: `Company.moduleSettings` relation.

- [ ] **Step 1: Write the failing schema test**

```ts
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const schema = readFileSync('src/database/prisma/schema.prisma', 'utf8');

it('stores one module override per company and key', () => {
  expect(schema).toContain('model CompanyModuleSetting');
  expect(schema).toContain('moduleSettings');
  expect(schema).toContain('@@unique([companyId, key])');
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/database/prisma/company-module-setting-schema.test.ts`

Expected: FAIL because the model is absent.

- [ ] **Step 3: Add the model and migration**

```prisma
model CompanyModuleSetting {
  id            String    @id @default(cuid())
  companyId     String
  company       Company   @relation(fields: [companyId], references: [id], onDelete: Cascade)
  key           String    @db.VarChar(64)
  enabled       Boolean
  lastRunAt     DateTime? @db.Timestamptz(3)
  lastSuccessAt DateTime? @db.Timestamptz(3)
  lastErrorCode String?
  createdAt     DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt     DateTime  @updatedAt @db.Timestamptz(3)

  @@unique([companyId, key])
  @@index([companyId, enabled])
}
```

Create the equivalent SQL table, unique index, enabled index and cascading company foreign key.

- [ ] **Step 4: Validate and verify GREEN**

Run: `npx prisma format && npx prisma validate && npx prisma generate && npx vitest run src/database/prisma/company-module-setting-schema.test.ts`

Expected: all commands pass.

- [ ] **Step 5: Commit**

```bash
git add src/database/prisma
git commit -m "feat(automation): add company module settings"
```

### Task 2: Implement the typed module registry and policy service

**Files:**
- Create: `src/modules/company-automation/modules.ts`
- Create: `src/modules/company-automation/types.ts`
- Create: `src/modules/company-automation/server/policy.ts`
- Create: `src/modules/company-automation/server/policy.test.ts`

**Interfaces:**
- Produces: `CompanyModuleKey`, `COMPANY_MODULES`, `isCompanyModuleEnabled`, `setCompanyModuleEnabled`.

- [ ] **Step 1: Write failing default and tenant tests**

```ts
it('keeps existing behavior when no override exists', async () => {
  database.companyModuleSetting.findUnique.mockResolvedValue(null);
  await expect(isCompanyModuleEnabled('company-1', 'DRIVING_SAFETY', database)).resolves.toBe(true);
});

it('reads the compound company and key identity', async () => {
  database.companyModuleSetting.findUnique.mockResolvedValue({ enabled: false });
  await expect(isCompanyModuleEnabled('company-1', 'FINES', database)).resolves.toBe(false);
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/modules/company-automation/server/policy.test.ts`

Expected: FAIL because the module is absent.

- [ ] **Step 3: Define exact module keys**

```ts
export const COMPANY_MODULE_KEYS = [
  'AVITO',
  'STAFF_BOT',
  'CLIENT_BOT',
  'GLONASSSOFT',
  'GEOFENCES',
  'DRIVING_SAFETY',
  'SERVICE_AND_IMPOUND',
  'RETURNS_AND_PAYMENTS',
  'FINES',
  'BACKUPS',
] as const;

export type CompanyModuleKey = (typeof COMPANY_MODULE_KEYS)[number];
```

`COMPANY_MODULES` contains the approved Russian name, one-sentence description and icon identifier for every key.

- [ ] **Step 4: Implement policy reads and upserts**

```ts
export async function isCompanyModuleEnabled(companyId: string, key: CompanyModuleKey, database = prisma) {
  const row = await database.companyModuleSetting.findUnique({
    where: { companyId_key: { companyId, key } },
    select: { enabled: true },
  });
  return row?.enabled ?? true;
}
```

`setCompanyModuleEnabled` performs an idempotent upsert and accepts only keys from the typed registry.

- [ ] **Step 5: Verify and commit**

Run: `npx vitest run src/modules/company-automation/server/policy.test.ts && npm run typecheck`

```bash
git add src/modules/company-automation
git commit -m "feat(automation): add company module policy"
```

### Task 3: Build real card data and audited owner actions

**Files:**
- Create: `src/modules/company-automation/server/access.ts`
- Create: `src/modules/company-automation/server/queries.ts`
- Create: `src/modules/company-automation/server/queries.test.ts`
- Create: `src/modules/company-automation/server/actions.ts`
- Create: `src/modules/company-automation/server/actions.test.ts`

**Interfaces:**
- Produces: `getCompanyModuleCards(): Promise<CompanyModuleCardData[] | null>`.
- Produces: `setCompanyModuleAction({ key, enabled })`.

- [ ] **Step 1: Write failing access and state tests**

```ts
it('denies a non-owner before mutation', async () => {
  authMocks.getAuthenticatedSession.mockResolvedValue(memberSession);
  await expect(setCompanyModuleAction({ key: 'FINES', enabled: false })).resolves.toEqual({
    ok: false,
    message: 'Управление доступно только владельцу.',
  });
  expect(database.companyModuleSetting.upsert).not.toHaveBeenCalled();
});

it('never reads another company module state', async () => {
  database.companyMember.findFirst.mockResolvedValue({ companyId: 'company-1' });
  await getCompanyModuleCards();
  expect(database.companyModuleSetting.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { companyId: 'company-1' } }),
  );
});

it('returns no secret integration fields', async () => {
  const cards = await getCompanyModuleCards();
  expect(JSON.stringify(cards)).not.toMatch(/tokenEncrypted|passwordEncrypted|usernameEncrypted/);
});

it('audits the previous and next switch state', async () => {
  await setCompanyModuleAction({ key: 'DRIVING_SAFETY', enabled: false });
  expect(database.auditLog.create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        changes: { before: { enabled: true }, after: { enabled: false } },
      }),
    }),
  );
});

it('uses the existing Avito control as its source of truth', async () => {
  avitoMocks.readAvitoControl.mockResolvedValue({ enabled: true, enabledAt: '2026-11-17T08:00:00Z', updatedAt: '2026-11-17T08:00:00Z' });
  const cards = await getCompanyModuleCards();
  expect(cards?.find((card) => card.key === 'AVITO')?.status).toBe('ENABLED');
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts`

Expected: FAIL because query and action modules are absent.

- [ ] **Step 3: Implement real card adapters**

Use safe fields only:

- Avito: `readAvitoControl` plus `AvitoDialogue` existence;
- GLONАСССофт: `TelematicsIntegration.enabled`, `lastSuccessAt`, `lastErrorCode`;
- fines: `FineIntegration.enabled`, `lastSuccessAt`, `lastErrorCode`;
- staff bot: `TelegramGroupBinding` existence;
- client bot: count of active confirmed `TelegramIdentity` records;
- policy-backed modules: `CompanyModuleSetting`;
- backups: render `NOT_CONNECTED` unless a verified status source exists.

Return `status: 'ENABLED' | 'DISABLED' | 'ERROR' | 'NOT_CONNECTED'`, `canToggle`, and no credentials.

- [ ] **Step 4: Implement confirmed owner actions and audit**

Validate with `z.enum(COMPANY_MODULE_KEYS)`. Route Avito to `setAvitoControl`; route policy-backed modules to `setCompanyModuleEnabled`. Integration cards without a safe server mutation return a typed error instead of changing UI state.

Audit payload:

```ts
{
  action: 'UPDATE',
  entityType: 'SYSTEM',
  entityId: `company-module:${companyId}:${key}`,
  entityLabel: definition.title,
  changes: { before: { enabled: previous }, after: { enabled } },
}
```

- [ ] **Step 5: Verify and commit**

Run: `npx vitest run src/modules/company-automation/server && npm run typecheck`

```bash
git add src/modules/company-automation/server
git commit -m "feat(automation): add real module card state"
```

### Task 4: Make module switches control existing server behavior

**Files:**
- Modify: `src/modules/bot-api/notifications.ts`
- Modify: `src/modules/bot-api/lease-payment-reminders.ts`
- Modify: `src/modules/bot-api/gps-event-notifications.ts`
- Modify: `src/modules/bot-api/client-regional-geofence-notifications.ts`
- Modify: `src/modules/fuel-stations/server/visit-service.ts`
- Modify: `src/modules/vehicles/server/service-visit-service.ts`
- Modify: `src/modules/telematics/glonasssoft/sync-company.server.ts`
- Modify: `src/modules/bot-api/scheduled-fine-sync.ts`
- Test: existing adjacent test files.

**Interfaces:**
- Consumes: `isCompanyModuleEnabled(companyId, key, database)`.
- Guarantees: source facts persist while external actions are paused.

- [ ] **Step 1: Add failing paused-module tests**

For each affected producer, set the relevant module to disabled and assert:

```ts
expect(sourcePersistenceMock).toHaveBeenCalled();
expect(database.botNotificationJob.createMany).not.toHaveBeenCalled();
```

- [ ] **Step 2: Verify RED with focused tests**

Run:

```bash
npx vitest run src/modules/bot-api/client-return-reminders.test.ts src/modules/bot-api/lease-payment-reminders.test.ts src/modules/bot-api/gps-event-notifications.test.ts src/modules/bot-api/client-regional-geofence-notifications.test.ts src/modules/fuel-stations/server/visit-service.test.ts src/modules/vehicles/server/service-visit-service.test.ts src/modules/bot-api/scheduled-fine-sync.test.ts
```

- [ ] **Step 3: Add late module gates**

Map existing producers to approved modules:

- speed, acceleration and braking → `DRIVING_SAFETY`;
- geofence client/staff messages → `GEOFENCES`;
- service and impound messages → `SERVICE_AND_IMPOUND`;
- return, deposit and lease reminders → `RETURNS_AND_PAYMENTS`;
- scheduled sync and fine messages → `FINES`;
- client-bound notifications → `CLIENT_BOT` in addition to the business module;
- staff-group notifications → `STAFF_BOT` in addition to the business module.

Check policy after event confirmation and immediately before creating jobs. Do not gate GPS ingestion or event creation.

- [ ] **Step 4: Verify GREEN and commit**

Run: `npx vitest run src/modules/bot-api src/modules/fuel-stations src/modules/vehicles/server/service-visit-service.test.ts src/modules/telematics/glonasssoft/sync-company.server.test.ts`

```bash
git add src/modules/bot-api src/modules/fuel-stations src/modules/vehicles/server/service-visit-service.ts src/modules/telematics/glonasssoft/sync-company.server.ts
git commit -m "feat(automation): enforce company module switches"
```

### Task 5: Render the simple module-card grid in the profile

**Files:**
- Create: `src/modules/company-automation/components/CompanyModuleGrid.tsx`
- Create: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Create: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`
- Modify: `src/modules/profile/ProfilePage.tsx`
- Modify: `src/modules/profile/ProfileWorkspace.tsx`
- Modify: `src/modules/profile/ProfileWorkspace.test.tsx`

**Interfaces:**
- Consumes: `CompanyModuleCardData[]` and `setCompanyModuleAction`.
- Produces: a responsive two-column desktop and one-column mobile grid.

- [ ] **Step 1: Write failing component tests**

```ts
it('renders ten module cards with icon, title, description and status', () => {
  render(<CompanyModuleGrid initialItems={moduleFixtures} />);
  expect(screen.getAllByRole('article')).toHaveLength(10);
  expect(screen.getByRole('heading', { name: 'Опасное вождение' })).toBeTruthy();
  expect(screen.getAllByText(/Включено|Выключено|Ошибка|Не подключено/).length).toBeGreaterThan(0);
});

it('renders a switch only when canToggle is true', () => {
  render(<CompanyModuleGrid initialItems={moduleFixtures} />);
  expect(screen.getByRole('switch', { name: 'Опасное вождение' })).toBeTruthy();
  expect(screen.queryByRole('switch', { name: 'Резервные копии' })).toBeNull();
});

it('renders Подключить for a missing integration', () => {
  render(<CompanyModuleGrid initialItems={moduleFixtures} />);
  expect(screen.getByRole('button', { name: 'Подключить резервные копии' })).toBeTruthy();
});

it('keeps the old state until the server confirms success', async () => {
  actionMocks.setCompanyModuleAction.mockReturnValue(new Promise(() => undefined));
  render(<CompanyModuleGrid initialItems={moduleFixtures} />);
  const control = screen.getByRole('switch', { name: 'Опасное вождение' });
  fireEvent.click(control);
  expect(control.getAttribute('aria-checked')).toBe('true');
  expect(control.hasAttribute('disabled')).toBe(true);
});

it('restores the old state and shows an error when saving fails', async () => {
  actionMocks.setCompanyModuleAction.mockResolvedValue({ ok: false, message: 'Не удалось сохранить настройку.' });
  render(<CompanyModuleGrid initialItems={moduleFixtures} />);
  fireEvent.click(screen.getByRole('switch', { name: 'Опасное вождение' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось сохранить настройку.');
  expect(screen.getByRole('switch', { name: 'Опасное вождение' }).getAttribute('aria-checked')).toBe('true');
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

- [ ] **Step 3: Implement the approved card**

```tsx
<article className="grid min-h-36 grid-cols-[auto_1fr_auto] items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
  <ModuleIcon />
  <div className="min-w-0">
    <h3>{item.title}</h3>
    <p>{item.description}</p>
    <Badge>{statusLabel}</Badge>
  </div>
  {item.canToggle ? <ModuleSwitch /> : <Button size="sm">Подключить</Button>}
</article>
```

Use React Icons, existing `Badge`, `Button`, semantic colors and an accessible `role="switch"`. Do not add filters, KPI blocks, drawers, emoji or per-user settings.

- [ ] **Step 4: Replace the old Avito-only profile section**

`ProfilePage` loads card data. `ProfileWorkspace` always renders the automation tab for authorized company users and places `CompanyModuleGrid` inside it. The old Avito card is no longer rendered, so there is one control per module.

- [ ] **Step 5: Verify and commit**

Run: `npx vitest run src/modules/company-automation/components src/modules/profile && npm run typecheck`

```bash
git add src/modules/company-automation/components src/modules/profile
git commit -m "feat(profile): add automation module cards"
```

### Task 6: Document the card in the design system and verify release readiness

**Files:**
- Modify: `src/app/(protected)/ui-kit/sections.tsx`
- Modify: `tests/ui-kit.spec.ts`
- Create: `docs/runbooks/company-automation-modules.md`

**Interfaces:**
- Produces: one production module-card specimen and a safe rollout checklist.

- [ ] **Step 1: Add a failing UI-kit test**

```ts
test('витрина показывает карточки модулей автоматизации', async ({ page }) => {
  await page.goto('/ui-kit#product-automation-modules');
  await expect(page.getByRole('heading', { name: 'Модули автоматизации' })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Опасное вождение' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Подключить' })).toBeVisible();
});
```

- [ ] **Step 2: Add the production specimen and verify browser layout**

Render `CompanyModuleCard` with fixture data rather than duplicating markup. Verify light/dark themes, 375 px mobile width, keyboard focus and no horizontal overflow.

- [ ] **Step 3: Write the rollout runbook**

Document backup, `prisma migrate deploy`, Prisma generation, same-release app/worker deployment, canary, audit verification and rollback. Never delete module-setting rows during rollback.

- [ ] **Step 4: Run final checks**

```bash
npx vitest run src/modules/company-automation src/modules/profile src/modules/bot-api src/modules/fuel-stations src/modules/vehicles/server/service-visit-service.test.ts src/modules/telematics/glonasssoft/sync-company.server.test.ts
npm run typecheck
npx eslint src/modules/company-automation src/modules/profile src/modules/bot-api src/modules/fuel-stations src/modules/vehicles/server/service-visit-service.ts src/modules/telematics/glonasssoft/sync-company.server.ts
npm run build
git diff --check
```

- [ ] **Step 5: Commit**

```bash
git add src/app/(protected)/ui-kit/sections.tsx tests/ui-kit.spec.ts docs/runbooks/company-automation-modules.md
git commit -m "docs: add automation module card rollout"
```

## Spec Coverage Self-Review

- Ten simple cards with icon, description, status and switch: Task 5.
- Connect action instead of a false switch: Tasks 3 and 5.
- Company scope, owner mutation and audit: Tasks 1–3.
- Real server behavior and source-event preservation: Task 4.
- Existing Avito source of truth: Task 3.
- Responsive light/dark design without filters or drawers: Tasks 5–6.
- Safe migration and rollback: Task 6.
