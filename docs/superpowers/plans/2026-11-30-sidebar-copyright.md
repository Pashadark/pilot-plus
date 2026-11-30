# Sidebar Copyright Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Добавить ненавязчивую авторскую подпись в нижнюю часть настольной боковой панели СУПА ПРО.

**Architecture:** Текст остаётся частью существующего `Sidebar`, сразу после формы выхода. Отдельный компонент не нужен: блок статический, не имеет состояния и показывается только при `expanded=true`.

**Tech Stack:** React 19, Tailwind CSS 4, Vitest, server-side static markup tests.

## Global Constraints

- Использовать только название **СУПА ПРО**.
- Не изменять логотип и мобильную навигацию.
- Текст: `© 2026 СУПА ПРО`, `Разработано с любовью ❤️ к автомобилям`, `by Pashadark`.
- Сохранить графитовую тему и намеренно низкий визуальный контраст.

---

### Task 1: Copyright footer

**Files:**
- Modify: `src/shared/components/app-shell/Sidebar.test.ts`
- Modify: `src/shared/components/app-shell/Sidebar.tsx`

**Interfaces:**
- Consumes: `SidebarProps.expanded?: boolean`
- Produces: статический блок `data-sidebar-copyright="true"`

- [ ] **Step 1: Write the failing test**

Добавить тест, который рендерит раскрытый `Sidebar` и проверяет три точных текста и `data-sidebar-copyright="true"`. Дополнительно проверить, что при `expanded=false` блока нет.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/shared/components/app-shell/Sidebar.test.ts`
Expected: FAIL, потому что копирайт ещё не отрисован.

- [ ] **Step 3: Write minimal implementation**

После формы выхода добавить условный блок:

```tsx
{expanded ? (
  <div data-sidebar-copyright="true">
    <p>© 2026 СУПА ПРО</p>
    <p>Разработано с любовью ❤️ к автомобилям</p>
    <p>by Pashadark</p>
  </div>
) : null}
```

Оформить существующими переменными темы: размер 10 px, `var(--color-text-muted)`, правая строка выровнена вправо.

- [ ] **Step 4: Run verification**

Run:

```bash
npx vitest run src/shared/components/app-shell/Sidebar.test.ts
npx eslint src/shared/components/app-shell/Sidebar.tsx src/shared/components/app-shell/Sidebar.test.ts
git diff --check
```

Expected: все тесты проходят, ESLint и diff-check завершаются с кодом 0.

- [ ] **Step 5: Production build and deployment**

Run: `npm run build`, затем штатный `deploy/supapro-zero-downtime-deploy.sh` в новом релизе. Проверить `https://supapro.ru/login` и визуально нижнюю часть панели после входа.
