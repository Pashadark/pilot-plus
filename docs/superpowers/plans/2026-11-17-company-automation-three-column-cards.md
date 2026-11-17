# Company Automation Three-Column Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Показать десять модулей автоматизации СУПА ПРО красивой адаптивной сеткой по три карточки на широком экране с узнаваемыми знаками внешних интеграций и цветными пиктограммами внутренних модулей.

**Architecture:** Существующие данные, тумблеры и Server Action не меняются. Меняется только presentational-слой `CompanyModuleGrid` и `CompanyModuleCard`; внешний брендовый знак выбирается по ключу модуля, внутренние пиктограммы используют локальную палитру и существующий набор `react-icons`.

**Tech Stack:** Next.js 16.2.10, React 19, TypeScript, Tailwind CSS, React Icons, Vitest, Testing Library.

## Global Constraints

- Использовать имя **Supa Pro** или **СУПА ПРО**; не показывать историческое имя репозитория.
- Не изменять логику включения модулей, права, аудит и серверные источники состояния.
- Не перерисовывать и не изменять логотип СУПА ПРО.
- Широкий desktop: три карточки в ряд; планшет: две; телефон: одна.
- Авито, Telegram и ГЛОНАСССофт получают узнаваемые знаки; внутренние модули — цветные предметные пиктограммы.
- Светлая и тёмная темы должны использовать существующие токены и не иметь горизонтального переполнения.

---

### Task 1: Зафиксировать адаптивную сетку и семантику иконок тестами

**Files:**
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`

**Interfaces:**
- Consumes: `CompanyModuleCardData[]`, существующий `setCompanyModuleAction`.
- Produces: `CompanyModuleGrid` с `data-testid="company-module-grid"`; каждая карточка содержит доступную графику с именем модуля.

- [ ] **Step 1: Write the failing tests**

Добавить проверки:

```tsx
const grid = screen.getByTestId('company-module-grid');
expect(grid.className).toContain('xl:grid-cols-3');
expect(grid.className).toContain('md:grid-cols-2');
expect(screen.getByRole('img', { name: 'Авито' })).toBeTruthy();
expect(screen.getByRole('img', { name: 'Рабочий бот' })).toBeTruthy();
expect(screen.getByRole('img', { name: 'ГЛОНАСССофт' })).toBeTruthy();
```

- [ ] **Step 2: Run tests and verify they fail**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because the grid has two columns and icons are decorative.

- [ ] **Step 3: Implement the minimal responsive contract**

Изменить корневой класс сетки:

```tsx
<div data-testid="company-module-grid" className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
```

Передать модульной графике `role="img"` и `aria-label={item.title}`, а вложенную SVG-иконку скрыть через `aria-hidden`.

- [ ] **Step 4: Run the focused test**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: PASS.

### Task 2: Оформить брендовые знаки и цветные пиктограммы

**Files:**
- Create: `src/modules/company-automation/components/CompanyModuleIcon.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Test: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

**Interfaces:**
- Consumes: `CompanyModuleKey`, `CompanyModuleIcon`, `title`.
- Produces: `CompanyModuleIconView({ moduleKey, icon, title })` с единым контейнером `48 × 48 px` и графикой одинакового визуального веса.

- [ ] **Step 1: Extend the failing test with all icon containers**

```tsx
expect(screen.getAllByTestId('company-module-icon')).toHaveLength(10);
expect(screen.getByRole('img', { name: 'Клиентский бот' })).toBeTruthy();
expect(screen.getByRole('img', { name: 'Геозоны' })).toBeTruthy();
```

- [ ] **Step 2: Verify the test fails**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because the shared icon component does not exist.

- [ ] **Step 3: Implement `CompanyModuleIconView`**

Создать компонент с явной таблицей оформления:

```tsx
const presentation = {
  STAFF_BOT: { icon: SiTelegram, surface: 'bg-[#229ED9]', foreground: 'text-white' },
  CLIENT_BOT: { icon: SiTelegram, surface: 'bg-[#229ED9]', foreground: 'text-white' },
  GEOFENCES: { icon: FiMap, surface: 'bg-[#e8f3ff] dark:bg-[#17324c]', foreground: 'text-[#0067ff]' },
  DRIVING_SAFETY: { icon: FiActivity, surface: 'bg-[#fff0e4] dark:bg-[#3d2b1f]', foreground: 'text-[#f97316]' },
} satisfies Partial<Record<CompanyModuleKey, IconPresentation>>;
```

Авито рендерить существующим четырёхкружным знаком без изменения цветов. ГЛОНАСССофт оформить локальным официальным знаком, если он доступен из проверяемого источника; иначе использовать нейтральную спутниковую пиктограмму и не выдавать её за официальный логотип.

- [ ] **Step 4: Reshape the card without changing behavior**

Карточка становится вертикальной: строка `иконка + тумблер`, ниже название и двухстрочное описание, внизу статус. Использовать `min-h-52`, `rounded-[var(--radius-lg)]`, текущие поверхности и границы, спокойное усиление границы при hover и заметный keyboard focus.

- [ ] **Step 5: Run focused tests**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: PASS.

### Task 3: Проверка качества и релиз

**Files:**
- Verify only: files changed in Tasks 1–2.

**Interfaces:**
- Consumes: готовые карточки.
- Produces: проверенный production release без изменения схемы БД.

- [ ] **Step 1: Run static checks**

Run: `npm run typecheck`

Expected: PASS.

Run: `npm run lint -- src/modules/company-automation/components/CompanyModuleGrid.tsx src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleIcon.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: PASS.

- [ ] **Step 2: Run the production build**

Run: `npm run build`

Expected: PASS; no new TypeScript or route-generation errors.

- [ ] **Step 3: Commit only scoped files**

```bash
git add docs/superpowers/plans/2026-11-17-company-automation-three-column-cards.md \
  src/modules/company-automation/components/CompanyModuleGrid.tsx \
  src/modules/company-automation/components/CompanyModuleCard.tsx \
  src/modules/company-automation/components/CompanyModuleIcon.tsx \
  src/modules/company-automation/components/CompanyModuleGrid.test.tsx
git commit -m "feat(profile): polish automation module cards"
```

- [ ] **Step 4: Deploy with the existing production runbook**

Создать резервную копию БД, собрать новый release на сервере с контролируемым освобождением памяти, переключить активный слот и проверить `/login`, сервис web и GLONASSSoft worker. При неуспешной canary-проверке автоматически вернуть предыдущий release.

