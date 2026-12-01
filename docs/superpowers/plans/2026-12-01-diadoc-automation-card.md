# Diadoc Automation Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a disabled Контур.Диадок automation module and standardize every module card on a switch plus the three statuses «Включено», «Ошибка», and «Выключено».

**Architecture:** Keep the existing typed module registry and server card query. Add `DIADOC` as a non-toggleable placeholder, collapse presentation-only connection states to `DISABLED`, render one switch component for every card, and use an official Kontur.Diadoc logo asset without redrawing it.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest, Testing Library, Tailwind CSS 4, `next/image`.

## Global Constraints

- Preserve the current uncommitted changes in `company-automation/server/actions.ts` and its test.
- Use an official Контур.Диадок logo asset; do not redraw or approximate the mark.
- No real Diadoc API calls, tokens, certificates, or database integration in this release.
- Remove «Скоро», «Подключить», and «Не подключено» from module-card UI.
- Status badges contain no leading dot.
- Write each behavior test first and verify the expected failure before implementation.

---

### Task 1: Add the typed Diadoc module definition

**Files:**
- Modify: `src/modules/company-automation/types.ts`
- Modify: `src/modules/company-automation/modules.ts`
- Create: `src/modules/company-automation/modules.test.ts`

**Interfaces:**
- Produces: `CompanyModuleKey` member `DIADOC` and a twelfth `CompanyModuleDefinition`.

- [ ] **Step 1: Write the failing registry test**

Add assertions:

```ts
expect(COMPANY_MODULES).toHaveLength(12);
expect(COMPANY_MODULE_BY_KEY.DIADOC).toMatchObject({
  title: 'Контур.Диадок',
  version: '0.1.0',
  author: 'Pashadark',
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/modules/company-automation/modules.test.ts`

Expected: FAIL because `DIADOC` is absent.

- [ ] **Step 3: Add the module key and definition**

Append `DIADOC` to `COMPANY_MODULE_KEYS` and add:

```ts
{
  key: 'DIADOC',
  title: 'Контур.Диадок',
  description:
    'Обменивается договорами, актами и другими закрывающими документами через API Контур.Диадока. Подключение будет доступно после настройки сертификата и доступа организации.',
  icon: 'file',
  version: '0.1.0',
  author: 'Pashadark',
}
```

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/company-automation/modules.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/company-automation/types.ts src/modules/company-automation/modules.ts src/modules/company-automation/modules.test.ts
git commit -m "feat(automation): register Diadoc module"
```

### Task 2: Add the official Diadoc logo

**Files:**
- Create: `public/integrations/diadoc-logo.svg` or the official source format returned by Kontur
- Modify: `src/modules/company-automation/components/CompanyModuleIcon.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

**Interfaces:**
- Produces: accessible `CompanyModuleIconView` branch for `DIADOC`.

- [ ] **Step 1: Write the failing icon test**

```ts
expect(
  screen.getByRole('img', { name: 'Контур.Диадок' }).querySelector('img')?.getAttribute('src'),
).toContain('diadoc-logo');
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because the image branch is absent.

- [ ] **Step 3: Save and render the official asset**

Obtain the logo from the official Kontur/Diadoc web property referenced by `https://developer.kontur.ru/doc/diadoc-api/index.html`. Save the exact asset without editing its paths, colors, aspect ratio, or crop. Render it through `next/image` in the same 48px integration tile pattern used by 1С and ГЛОНАСССофт.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: icon assertion passes.

- [ ] **Step 5: Commit**

```powershell
git add public/integrations/diadoc-logo.* src/modules/company-automation/components/CompanyModuleIcon.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx
git commit -m "feat(automation): add official Diadoc mark"
```

### Task 3: Collapse card statuses and query Diadoc as disabled

**Files:**
- Modify: `src/modules/company-automation/types.ts`
- Modify: `src/modules/company-automation/server/queries.ts`
- Modify: `src/modules/company-automation/server/queries.test.ts`

**Interfaces:**
- Produces: `CompanyModuleStatus = 'ENABLED' | 'DISABLED' | 'ERROR'` and `DIADOC` card state `{ enabled: false, status: 'DISABLED', canToggle: false }`.

- [ ] **Step 1: Write failing query tests**

Assert 1С, backups, missing integrations, and Diadoc all return disabled cards:

```ts
expect(cards?.find((card) => card.key === 'DIADOC')).toMatchObject({
  enabled: false,
  status: 'DISABLED',
  canToggle: false,
});
expect(cards?.find((card) => card.key === 'ONE_C')?.status).toBe('DISABLED');
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/company-automation/server/queries.test.ts`

Expected: FAIL because connection/coming-soon statuses remain.

- [ ] **Step 3: Simplify statuses and placeholder branches**

Remove `NOT_CONNECTED` and `COMING_SOON` from the status type. Return `DISABLED` for every missing integration. Handle placeholder keys with:

```ts
if (definition.key === 'ONE_C' || definition.key === 'BACKUPS' || definition.key === 'DIADOC') {
  return {
    ...base,
    enabled: false,
    status: 'DISABLED',
    canToggle: false,
    lastSuccessAt: null,
    error: null,
  };
}
```

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/company-automation/server/queries.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/company-automation/types.ts src/modules/company-automation/server/queries.ts src/modules/company-automation/server/queries.test.ts
git commit -m "refactor(automation): simplify module statuses"
```

### Task 4: Render a switch on every module and remove badge dots

**Files:**
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

**Interfaces:**
- Produces: one accessible `role="switch"` per card, with `disabled={!item.canToggle || pending}`.

- [ ] **Step 1: Replace old tests with failing behavior assertions**

```ts
expect(screen.getAllByRole('switch')).toHaveLength(12);
expect(screen.getByRole('switch', { name: 'Контур.Диадок' })).toBeDisabled();
expect(screen.queryByText('Скоро')).toBeNull();
expect(screen.queryByText('Подключить')).toBeNull();
expect(screen.queryByText('Не подключено')).toBeNull();
for (const badge of screen.getAllByTestId('module-status')) {
  expect(badge.querySelector('[data-status-dot]')).toBeNull();
}
```

- [ ] **Step 2: Run the component test and verify RED**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because buttons and dots still render.

- [ ] **Step 3: Implement the unified control**

Delete the `COMING_SOON`, connection button, and `Button` import used by module controls. Always render:

```tsx
<button
  type="button"
  role="switch"
  aria-label={item.title}
  aria-checked={item.enabled}
  disabled={!item.canToggle || pending}
  onClick={() => onToggle(item)}
  className={switchClasses}
>
  <span className={thumbClasses} />
</button>
```

Limit `statusPresentation` to enabled, disabled, and error. Add `data-testid="module-status"` to `Badge` and remove the decorative `<span>` before the label.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx
git commit -m "refactor(automation): use switches for every module"
```

### Task 5: Protect placeholder modules at the server boundary

**Files:**
- Modify: `src/modules/company-automation/server/actions.ts`
- Modify: `src/modules/company-automation/server/actions.test.ts`

**Interfaces:**
- Consumes: current uncommitted async-export fix in both files.
- Produces: deterministic rejection for `ONE_C`, `BACKUPS`, and `DIADOC`.

- [ ] **Step 1: Add the failing Diadoc action test**

```ts
await expect(setCompanyModuleAction({ key: 'DIADOC', enabled: true })).resolves.toEqual({
  ok: false,
  message: 'Модуль пока нельзя включить.',
});
expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
```

- [ ] **Step 2: Run the action test and verify RED**

Run: `npx vitest run src/modules/company-automation/server/actions.test.ts`

Expected: FAIL because `DIADOC` is not rejected explicitly.

- [ ] **Step 3: Extend the existing placeholder guard without overwriting dirty changes**

Use one constant:

```ts
const PLACEHOLDER_MODULES: ReadonlySet<CompanyModuleKey> = new Set([
  'ONE_C',
  'BACKUPS',
  'DIADOC',
]);
```

Return the existing placeholder error before any transaction. Keep all current async exports and existing AVITO/GLONASSSOFT/FINES behavior unchanged.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/company-automation/server/actions.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit only the intended action diff**

Review `git diff -- src/modules/company-automation/server/actions.ts src/modules/company-automation/server/actions.test.ts`, then commit the combined preserved change:

```powershell
git add src/modules/company-automation/server/actions.ts src/modules/company-automation/server/actions.test.ts
git commit -m "fix(automation): guard unavailable module switches"
```

### Task 6: Full verification

**Files:**
- Verify only.

- [ ] **Step 1: Run focused automation tests**

Run: `npx vitest run src/modules/company-automation src/modules/profile/ProfileWorkspace.test.tsx`

Expected: PASS.

- [ ] **Step 2: Run static checks**

Run: `npm run typecheck && npm run lint && git diff --check`

Expected: all commands exit 0.

- [ ] **Step 3: Build production bundle**

Run: `npm run build`

Expected: successful Next.js production build.

