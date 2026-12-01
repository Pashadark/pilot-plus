# 1С Automation Placeholder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an honest, non-interactive 1С card to the Supa Pro company automation module grid.

**Architecture:** Extend the existing typed module catalog with `ONE_C`, add an explicit
`COMING_SOON` presentation state, and make the server query return a fixed non-connectable card.
The Server Action must reject forged toggle requests so the placeholder never writes settings.

**Tech Stack:** Next.js 16.2 App Router, React 19.2, TypeScript 5, Tailwind CSS 4, React Icons, Vitest 3.

## Global Constraints

- Use **Supa Pro** as the only current product name.
- The module description must name clients, rental contracts, payments, and fines.
- The placeholder must not create database rows, external requests, background jobs, or fake sync data.
- Use an existing React Icons glyph; do not redraw or imitate the 1С logo.
- Preserve unrelated working-tree changes.

---

### Task 1: Add the typed 1С placeholder end to end

**Files:**

- Modify: `src/modules/company-automation/types.ts`
- Modify: `src/modules/company-automation/modules.ts`
- Modify: `src/modules/company-automation/server/queries.ts`
- Modify: `src/modules/company-automation/server/actions.ts`
- Modify: `src/modules/company-automation/components/CompanyModuleIcon.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Test: `src/modules/company-automation/server/queries.test.ts`
- Test: `src/modules/company-automation/server/actions.test.ts`
- Test: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

**Interfaces:**

- Produces: `CompanyModuleKey` value `ONE_C`.
- Produces: `CompanyModuleStatus` value `COMING_SOON`.
- Produces: a `CompanyModuleCardData` with `enabled: false`, `canToggle: false`,
  `status: 'COMING_SOON'`, and `connectionHref: null`.

- [ ] **Step 1: Write failing UI, query, and action tests**

Update the fixture state in `CompanyModuleGrid.test.tsx` so `ONE_C` is coming soon, then assert the
card copy and disabled control:

```tsx
status:
  definition.key === 'ONE_C'
    ? 'COMING_SOON'
    : definition.key === 'BACKUPS'
      ? 'NOT_CONNECTED'
      : 'ENABLED',
enabled: definition.key !== 'BACKUPS' && definition.key !== 'ONE_C',
canToggle: definition.key !== 'BACKUPS' && definition.key !== 'ONE_C',
```

```tsx
expect(screen.getAllByRole('article')).toHaveLength(11);
expect(screen.getByRole('heading', { name: '1С' })).toBeTruthy();
expect(screen.getByText('Скоро')).toBeTruthy();
expect(
  screen.getByText(/Синхронизирует с 1С клиентов, договоры аренды, платежи и штрафы/),
).toBeTruthy();
expect(screen.getByRole('button', { name: 'Модуль 1С скоро' }).hasAttribute('disabled')).toBe(true);
```

Update `queries.test.ts`:

```ts
expect(cards).toHaveLength(11);
expect(cards?.find((card) => card.key === 'ONE_C')).toMatchObject({
  status: 'COMING_SOON',
  enabled: false,
  canToggle: false,
  connectionHref: null,
});
```

Update `actions.test.ts`:

```ts
it('does not allow the 1C placeholder to create settings', async () => {
  await expect(setCompanyModuleAction({ key: 'ONE_C', enabled: true })).resolves.toEqual({
    ok: false,
    message: 'Модуль пока готовится к подключению.',
  });
  expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run the focused tests and verify failure**

Run:

```powershell
npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts
```

Expected: FAIL because `ONE_C` and `COMING_SOON` are not implemented and the card count is still 10.

- [ ] **Step 3: Add the module key, state, copy, icon, query mapping, and mutation guard**

Extend the types:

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
  'ONE_C',
] as const;

export type CompanyModuleStatus =
  'ENABLED' | 'DISABLED' | 'ERROR' | 'NOT_CONNECTED' | 'COMING_SOON';

export type CompanyModuleIcon =
  | 'message'
  | 'users'
  | 'user'
  | 'satellite'
  | 'map'
  | 'activity'
  | 'tool'
  | 'calendar'
  | 'file'
  | 'database'
  | 'refresh';
```

Add the catalog definition:

```ts
{
  key: 'ONE_C',
  title: '1С',
  description:
    'Синхронизирует с 1С клиентов, договоры аренды, платежи и штрафы. Обмен данными и настройка подключения появятся в следующей версии.',
  icon: 'refresh',
  version: '0.1.0',
  author: 'Pashadark',
},
```

Return the fixed server state before policy-backed handling:

```ts
if (definition.key === 'ONE_C') {
  return {
    ...base,
    enabled: false,
    status: 'COMING_SOON',
    canToggle: false,
    lastSuccessAt: null,
    error: null,
  };
}
```

Reject forged mutation attempts:

```ts
if (key === 'ONE_C') {
  return { ok: false as const, message: 'Модуль пока готовится к подключению.' };
}
```

Use `FiRefreshCw` for the `ONE_C` icon presentation and add the card state:

```ts
COMING_SOON: { label: 'Скоро', tone: 'neutral' as const },
```

Render the fixed disabled control before the generic connection button:

```tsx
const moduleControl =
  item.status === 'COMING_SOON' ? (
    <Button
      type="button"
      size="xs"
      variant="soft"
      aria-label={`Модуль ${item.title} скоро`}
      disabled
    >
      Скоро
    </Button>
  ) : item.canToggle ? (
    <button
      type="button"
      role="switch"
      aria-label={item.title}
      aria-checked={item.enabled}
      disabled={pending}
      onClick={() => onToggle(item)}
      className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-wait disabled:opacity-65 ${item.enabled ? 'border-[var(--color-primary)] bg-[var(--color-primary)]' : 'border-[var(--color-border-strong)] bg-[var(--color-elevated)]'}`}
    >
      <span
        className={`block size-5 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none ${item.enabled ? 'translate-x-5' : 'translate-x-0'}`}
      />
    </button>
  ) : (
    <Button
      type="button"
      size="xs"
      variant="soft"
      aria-label={`Подключить ${item.title.toLocaleLowerCase('ru-RU')}`}
      disabled={!item.connectionHref}
      onClick={() => {
        if (item.connectionHref) window.location.assign(item.connectionHref);
      }}
    >
      Подключить
    </Button>
  );
```

- [ ] **Step 4: Run focused regression checks**

Run:

```powershell
npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts
npm run typecheck
npx eslint src/modules/company-automation/types.ts src/modules/company-automation/modules.ts src/modules/company-automation/server/queries.ts src/modules/company-automation/server/actions.ts src/modules/company-automation/components/CompanyModuleIcon.tsx src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts
npx prettier --check src/modules/company-automation/types.ts src/modules/company-automation/modules.ts src/modules/company-automation/server/queries.ts src/modules/company-automation/server/actions.ts src/modules/company-automation/components/CompanyModuleIcon.tsx src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts
git diff --check
```

Expected: all focused tests and static checks pass with no formatting errors.

- [ ] **Step 5: Commit the implementation**

```powershell
git add src/modules/company-automation/types.ts src/modules/company-automation/modules.ts src/modules/company-automation/server/queries.ts src/modules/company-automation/server/actions.ts src/modules/company-automation/components/CompanyModuleIcon.tsx src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts
git commit -m "feat: add 1c automation placeholder"
```
