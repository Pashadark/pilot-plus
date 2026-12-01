# Company Module Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add real, tenant-scoped, persisted settings to every Supa Pro company module while preserving the dedicated encrypted Diadoc connection flow.

**Architecture:** A typed module-settings registry defines distinct fields and defaults for each module. Generic non-secret settings are stored as JSON on `CompanyModuleSetting`; server actions validate every payload, enforce company ownership, and create safe audit entries. One reusable drawer renders the selected module schema, while Diadoc keeps its dedicated encrypted form behind the same settings button.

**Tech Stack:** Next.js 16.2 App Router and Server Actions, React 19.2, TypeScript 5 strict mode, Zod, Prisma 6.16/PostgreSQL 17, Tailwind CSS 4, Framer Motion 12, Vitest/Testing Library.

## Global Constraints

- Use **Supa Pro** as the product name; Russian UI may use **СУПА ПРО**.
- Every company module must expose an active settings button to authorized owners.
- Settings must persist in PostgreSQL, validate on the server, remain tenant-scoped, and create an audit record.
- Secret credentials must never be returned to the browser or written to JSON configuration, audit records, or logs.
- Preserve the approved Supa Pro design system and existing 48×28 module switch.
- Use the already installed Framer Motion for restrained microinteractions and respect `prefers-reduced-motion`; do not add shadcn/ui, Aceternity UI, Lottie, or a second component system.
- Do not claim that unfinished external integrations are connected or operational.
- Preserve unrelated dirty worktree changes.

---

### Task 1: Persist Generic Module Configuration

**Files:**
- Modify: `src/database/prisma/schema.prisma`
- Create: `src/database/prisma/migrations/20261201230000_add_company_module_configuration/migration.sql`
- Modify: `src/database/prisma/company-module-setting-schema.test.ts`

**Interfaces:**
- Produces: `CompanyModuleSetting.configuration Json @default("{}")`
- Consumes: existing unique key `companyId_key` and tenant relation.

- [ ] **Step 1: Write the failing schema test**

```ts
it('stores validated non-secret configuration as json', () => {
  expect(schema).toContain('configuration Json');
  expect(migration).toContain('ADD COLUMN "configuration" JSONB NOT NULL DEFAULT');
});
```

- [ ] **Step 2: Run the schema test and verify failure**

Run: `npx vitest run src/database/prisma/company-module-setting-schema.test.ts`

Expected: FAIL because `configuration` is absent.

- [ ] **Step 3: Add the Prisma field and additive migration**

```prisma
model CompanyModuleSetting {
  // existing fields
  configuration Json @default("{}")
}
```

```sql
ALTER TABLE "CompanyModuleSetting"
ADD COLUMN "configuration" JSONB NOT NULL DEFAULT '{}'::jsonb;
```

- [ ] **Step 4: Validate Prisma and rerun the test**

Run: `npx prisma validate && npx vitest run src/database/prisma/company-module-setting-schema.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit the schema slice**

```bash
git add src/database/prisma/schema.prisma src/database/prisma/migrations/20261201230000_add_company_module_configuration/migration.sql src/database/prisma/company-module-setting-schema.test.ts
git commit -m "feat(automation): store module configuration"
```

### Task 2: Define Distinct Settings for Every Module

**Files:**
- Create: `src/modules/company-automation/settings-definition.ts`
- Create: `src/modules/company-automation/settings-schema.ts`
- Create: `src/modules/company-automation/settings-schema.test.ts`
- Modify: `src/modules/company-automation/types.ts`

**Interfaces:**
- Produces: `ModuleSettingValue`, `ModuleSettingsValues`, `ModuleSettingsField`, `MODULE_SETTINGS_DEFINITIONS`.
- Produces: `parseCompanyModuleSettings(key, input)` returning `ModuleSettingsValues` or a typed validation failure.
- Consumes: `CompanyModuleKey`.

- [ ] **Step 1: Write failing registry tests**

```ts
it('defines a distinct settings form for every company module', () => {
  expect(Object.keys(MODULE_SETTINGS_DEFINITIONS)).toEqual([...COMPANY_MODULE_KEYS]);
  expect(MODULE_SETTINGS_DEFINITIONS.GEOFENCES.fields.map(({ name }) => name)).toEqual([
    'earlyWarningKm',
    'warningKm',
    'criticalKm',
  ]);
  expect(MODULE_SETTINGS_DEFINITIONS.FINES.fields.map(({ name }) => name)).toContain(
    'syncIntervalMinutes',
  );
});

it('rejects unknown and out-of-range values', () => {
  expect(() =>
    parseCompanyModuleSettings('DRIVING_SAFETY', {
      speedToleranceKmh: -1,
      unknown: true,
    }),
  ).toThrow();
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `npx vitest run src/modules/company-automation/settings-schema.test.ts`

Expected: FAIL because the registry does not exist.

- [ ] **Step 3: Add serializable field metadata and defaults**

```ts
export type ModuleSettingValue = string | number | boolean;
export type ModuleSettingsValues = Record<string, ModuleSettingValue>;
export type ModuleSettingsField =
  | { kind: 'boolean'; name: string; label: string; hint: string }
  | { kind: 'number'; name: string; label: string; hint: string; min: number; max: number; step: number }
  | { kind: 'time'; name: string; label: string; hint: string }
  | { kind: 'select'; name: string; label: string; hint: string; options: readonly { label: string; value: string }[] };

export type ModuleSettingsDefinition = {
  title: string;
  description: string;
  fields: readonly ModuleSettingsField[];
  defaults: ModuleSettingsValues;
};
```

Define one entry for all twelve keys with the approved first-stage fields from the design spec. `DIADOC` is marked as a dedicated form; `ONE_C` contains only exchange mode and synchronization interval, not fake connection credentials.

- [ ] **Step 4: Add strict Zod schemas**

```ts
const settingsSchemas = {
  AVITO: z.object({ automaticHandling: z.boolean(), handoffToManager: z.boolean(), workingHoursFrom: time, workingHoursTo: time }).strict(),
  STAFF_BOT: z.object({ fleetEvents: z.boolean(), rentalEvents: z.boolean(), fineEvents: z.boolean(), quietHoursFrom: time, quietHoursTo: time, criticalDuringQuietHours: z.boolean() }).strict(),
  CLIENT_BOT: z.object({ geofenceAlerts: z.boolean(), paymentReminders: z.boolean(), fineNotifications: z.boolean(), serviceNotifications: z.boolean() }).strict(),
  GLONASSSOFT: z.object({ syncIntervalSeconds: z.number().int().min(10).max(3600), stalePositionMinutes: z.number().int().min(1).max(1440), createTelemetryEvents: z.boolean() }).strict(),
  GEOFENCES: z
    .object({
      earlyWarningKm: z.number().min(1).max(100),
      warningKm: z.number().min(1).max(50),
      criticalKm: z.number().min(0.1).max(10),
    })
    .strict(),
  DRIVING_SAFETY: z.object({ speedToleranceKmh: z.number().min(0).max(50), harshAccelerationMps2: z.number().min(0.5).max(10), harshBrakingMps2: z.number().min(0.5).max(10) }).strict(),
  SERVICE_AND_IMPOUND: z.object({ minimumParkingMinutes: z.number().int().min(15).max(10080), repeatNotificationMinutes: z.number().int().min(15).max(1440) }).strict(),
  RETURNS_AND_PAYMENTS: z.object({ returnReminderHours: z.number().int().min(1).max(720), paymentReminderHours: z.number().int().min(1).max(720), repeatReminderHours: z.number().int().min(1).max(168) }).strict(),
  FINES: z
    .object({
      automaticSync: z.boolean(),
      syncIntervalMinutes: z.number().int().min(15).max(1440),
      notifyOnNewFine: z.boolean(),
    })
    .strict(),
  BACKUPS: z.object({ checkHour: time, retentionDays: z.number().int().min(1).max(365), notifyOnFailure: z.boolean() }).strict(),
  ONE_C: z.object({ exchangeMode: z.enum(['IMPORT', 'EXPORT', 'BIDIRECTIONAL']), syncIntervalMinutes: z.number().int().min(15).max(1440) }).strict(),
} satisfies Record<Exclude<CompanyModuleKey, 'DIADOC'>, z.ZodType<ModuleSettingsValues>>;
```

Export a switch that refuses `DIADOC` generic payloads and calls the exact schema for every other key.

- [ ] **Step 5: Run registry tests**

Run: `npx vitest run src/modules/company-automation/settings-schema.test.ts`

Expected: PASS for all module definitions and validation boundaries.

- [ ] **Step 6: Commit the registry slice**

```bash
git add src/modules/company-automation/settings-definition.ts src/modules/company-automation/settings-schema.ts src/modules/company-automation/settings-schema.test.ts src/modules/company-automation/types.ts
git commit -m "feat(automation): define module settings"
```

### Task 3: Add Tenant-Safe Read and Save Actions

**Files:**
- Modify: `src/modules/company-automation/server/actions.ts`
- Modify: `src/modules/company-automation/server/actions.test.ts`
- Modify: `src/modules/company-automation/server/queries.ts`
- Modify: `src/modules/company-automation/server/queries.test.ts`

**Interfaces:**
- Produces: `getCompanyModuleSettingsAction(key: CompanyModuleKey)`.
- Produces: `saveCompanyModuleSettingsAction(input: { key: CompanyModuleKey; values: ModuleSettingsValues })`.
- Consumes: `parseCompanyModuleSettings`, `MODULE_SETTINGS_DEFINITIONS`, `getCompanyAutomationAccess`.

- [ ] **Step 1: Add failing server-action tests**

```ts
it('reads company-scoped settings merged with defaults', async () => {
  prismaMock.companyModuleSetting.findUnique.mockResolvedValue({
    configuration: { warningKm: 7 },
  });
  await expect(getCompanyModuleSettingsAction('GEOFENCES')).resolves.toMatchObject({
    ok: true,
    values: { earlyWarningKm: 10, warningKm: 7, criticalKm: 1 },
  });
});

it('validates, saves and audits module settings without foreign fields', async () => {
  const result = await saveCompanyModuleSettingsAction({
    key: 'FINES',
    values: { automaticSync: true, syncIntervalMinutes: 60, notifyOnNewFine: true },
  });
  expect(result).toEqual({ ok: true });
  expect(prismaMock.auditLog.create).toHaveBeenCalledWith(
    expect.objectContaining({ data: expect.objectContaining({ entityType: 'SYSTEM' }) }),
  );
});
```

Also cover unauthenticated access, non-owner saves, unknown fields, wrong tenant isolation, and `DIADOC` routing refusal.

- [ ] **Step 2: Run focused action tests and verify failure**

Run: `npx vitest run src/modules/company-automation/server/actions.test.ts src/modules/company-automation/server/queries.test.ts`

Expected: FAIL because the actions are missing.

- [ ] **Step 3: Implement read action**

```ts
export async function getCompanyModuleSettingsAction(key: CompanyModuleKey) {
  const access = await getCompanyAutomationAccess();
  if (!access) return { ok: false as const, message: 'Требуется авторизация.' };
  if (key === 'DIADOC') return { ok: false as const, message: 'Используйте настройки Диадока.' };

  const stored = await prisma.companyModuleSetting.findUnique({
    where: { companyId_key: { companyId: access.companyId, key } },
    select: { configuration: true },
  });
  const defaults = MODULE_SETTINGS_DEFINITIONS[key].defaults;
  return { ok: true as const, values: { ...defaults, ...safeJsonObject(stored?.configuration) } };
}
```

The stored object is parsed again through the module schema before it is returned; invalid legacy data falls back to safe defaults and never reaches the client unchecked.

- [ ] **Step 4: Implement atomic save and audit**

```ts
const values = parseCompanyModuleSettings(input.key, input.values);
await prisma.$transaction(async (tx) => {
  const previous = await tx.companyModuleSetting.findUnique({
    where: { companyId_key: { companyId: access.companyId, key: input.key } },
    select: { configuration: true },
  });
  await tx.companyModuleSetting.upsert({
    where: { companyId_key: { companyId: access.companyId, key: input.key } },
    create: { companyId: access.companyId, key: input.key, enabled: true, configuration: values },
    update: { configuration: values },
  });
  await tx.auditLog.create({
    data: {
      companyId: access.companyId,
      actorUserId: access.userId,
      actorEmailSnapshot: access.email,
      action: 'UPDATE',
      entityType: 'SYSTEM',
      entityId: `company-module-settings:${access.companyId}:${input.key}`,
      entityLabel: COMPANY_MODULE_BY_KEY[input.key].title,
      changes: { before: safeAuditSettings(previous?.configuration), after: values },
    },
  });
});
revalidatePath('/profile');
```

- [ ] **Step 5: Run server tests**

Run: `npx vitest run src/modules/company-automation/server/actions.test.ts src/modules/company-automation/server/queries.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit the server slice**

```bash
git add src/modules/company-automation/server/actions.ts src/modules/company-automation/server/actions.test.ts src/modules/company-automation/server/queries.ts src/modules/company-automation/server/queries.test.ts
git commit -m "feat(automation): save module settings"
```

### Task 4: Render a Real Module-Specific Settings Drawer

**Files:**
- Create: `src/modules/company-automation/components/ModuleSettingsDrawer.tsx`
- Create: `src/modules/company-automation/components/ModuleSettingsMotion.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`
- Modify: `src/modules/company-automation/components/DiadocSettingsDrawer.tsx`

**Interfaces:**
- Consumes: `MODULE_SETTINGS_DEFINITIONS`, `getCompanyModuleSettingsAction`, `saveCompanyModuleSettingsAction`.
- Produces: `ModuleSettingsDrawer({ moduleKey, open, onOpenChange })`.
- Produces: motion wrappers and status transitions that disable motion under `useReducedMotion()`.
- Preserves: dedicated `DiadocSettingsDrawer` for encrypted Diadoc credentials.

- [ ] **Step 1: Add failing component tests**

```ts
it('shows an enabled settings button for every module', () => {
  render(<CompanyModuleGrid initialItems={moduleFixtures} />);
  expect(screen.getAllByRole('button', { name: /Настройки:/ })).toHaveLength(12);
});

it('opens different persisted forms for geofences and fines', async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Настройки: Геозоны' }));
  expect(await screen.findByLabelText('Раннее предупреждение, км')).toBeTruthy();
  expect(screen.queryByLabelText('Интервал проверки штрафов, мин')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
  fireEvent.click(screen.getByRole('button', { name: 'Настройки: Штрафы' }));
  expect(await screen.findByLabelText('Интервал проверки штрафов, мин')).toBeTruthy();
});

it('saves values and shows success feedback', async () => {
  fireEvent.change(screen.getByLabelText('Интервал проверки штрафов, мин'), {
    target: { value: '60' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить настройки' }));
  expect(saveCompanyModuleSettingsAction).toHaveBeenCalledWith({
    key: 'FINES',
    values: expect.objectContaining({ syncIntervalMinutes: 60 }),
  });
  expect(await screen.findByText('Настройки сохранены.')).toBeTruthy();
});
```

- [ ] **Step 2: Run component tests and verify failure**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because only Diadoc has settings.

- [ ] **Step 3: Make the settings control universal**

Remove the conditional around the gear button. Keep the existing accessible label and render it for all twelve cards. Disable it only when the viewer lacks `canConfigure`; do not couple settings availability to the module on/off switch.

- [ ] **Step 4: Implement the generic drawer**

```tsx
export function ModuleSettingsDrawer({ moduleKey, open, onOpenChange }: Props) {
  const definition = moduleKey ? MODULE_SETTINGS_DEFINITIONS[moduleKey] : null;
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={definition ? `Настройки: ${definition.title}` : 'Настройки модуля'}
      description={definition?.description}
    >
      <ModuleSettingsMotion>
        {definition?.fields.map((field) => (
          <ModuleSettingControl
            key={field.name}
            field={field}
            value={values[field.name]}
            onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))}
          />
        ))}
        {error ? <p role="alert">{error}</p> : null}
        {message ? <p role="status">{message}</p> : null}
        <Button type="submit" loading={saving}>Сохранить настройки</Button>
      </ModuleSettingsMotion>
    </Drawer>
  );
}
```

Use the shared `Input`, `Select`, `Button`, and existing switch styling. Every field has a visible label and hint; controls remain at least 44 px high.

Wrap the form sections with Framer Motion variants using a short stagger (`0.03–0.05s`) and opacity/vertical transforms no larger than 8 px. Animate the save result with `AnimatePresence`; use `useReducedMotion()` to remove transforms and shorten transitions for reduced-motion users. Do not animate width, height, or expensive layout properties.

- [ ] **Step 5: Route every gear button to its correct form**

```tsx
onOpenSettings={(candidate) => setSettingsModuleKey(candidate.key)}
```

Render `DiadocSettingsDrawer` when the selected key is `DIADOC`; otherwise render `ModuleSettingsDrawer`. The same button behavior applies to 1C and backups even when their activation switches remain disabled.

- [ ] **Step 6: Add success toast and regression behavior**

On successful save call `showToast({ tone: 'success', title: 'Настройки сохранены', description: item.title })`. On failure keep the drawer open and show the server message inline.

- [ ] **Step 7: Run component tests**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: PASS with twelve settings buttons and distinct forms.

- [ ] **Step 8: Commit the UI slice**

```bash
git add src/modules/company-automation/components/ModuleSettingsDrawer.tsx src/modules/company-automation/components/ModuleSettingsMotion.tsx src/modules/company-automation/components/CompanyModuleGrid.tsx src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/company-automation/components/DiadocSettingsDrawer.tsx
git commit -m "feat(automation): configure every module"
```

### Task 5: Verify the Vertical Slice

**Files:**
- Modify only files required by discovered regressions.

**Interfaces:**
- Verifies the complete database → server action → drawer → persisted reload flow.

- [ ] **Step 1: Read required Next.js 16.2 guidance before final Server Action edits**

Run:

```powershell
Get-Content -Raw node_modules/next/dist/docs/01-app/02-guides/server-actions.md
Get-Content -Raw node_modules/next/dist/docs/01-app/02-guides/data-security.md
Get-Content -Raw node_modules/next/dist/docs/01-app/01-getting-started/09-revalidating.md
```

- [ ] **Step 2: Generate and validate Prisma client**

Run: `npx prisma format && npx prisma validate && npx prisma generate`

Expected: all commands exit 0.

- [ ] **Step 3: Run focused tests**

Run:

```bash
npx vitest run src/database/prisma/company-module-setting-schema.test.ts src/modules/company-automation/settings-schema.test.ts src/modules/company-automation/server/actions.test.ts src/modules/company-automation/server/queries.test.ts src/modules/company-automation/components/CompanyModuleGrid.test.tsx
```

Expected: PASS.

- [ ] **Step 4: Run project quality checks**

Run:

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run build
```

Expected: exit 0; existing documented warnings may remain but no new errors.

- [ ] **Step 5: Inspect the final diff without touching unrelated work**

Run: `git diff --check && git status --short`

Expected: no whitespace errors; unrelated pre-existing dirty files remain unchanged.

- [ ] **Step 6: Confirm no uncommitted feature files remain**

```bash
git status --short
```

Expected: only the pre-existing unrelated dirty files are listed. If a verification repair changed a feature file, add that exact file, rerun its focused test, and commit it with `git commit -m "test(automation): verify module settings"`.
