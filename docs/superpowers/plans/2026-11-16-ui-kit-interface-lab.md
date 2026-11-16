# Supa Pro UI Kit Interface Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Превратить `/ui-kit` в навигируемую рабочую лабораторию Supa Pro с расширенными кнопками, табами, панелями действий, каталогом иконок и полными состояниями, сохранив старые примеры.

**Architecture:** Новая интерактивная витрина и каталог якорей живут в отдельном клиентском компоненте рядом с маршрутом UI Kit. Общие примитивы расширяются только аддитивными вариантами с прежними значениями по умолчанию; существующий крупный `sections.tsx` остаётся владельцем старых разделов и только подключает новую композицию.

**Tech Stack:** Next.js 16.2 App Router, React 19.2, TypeScript 5 strict, Tailwind CSS 4, React Icons 5.7, Vitest 3, Testing Library, Playwright.

## Global Constraints

- Использовать только имя **Supa Pro** или русскую форму **СУПА ПРО**.
- Не изменять и не имитировать логотип Supa Pro.
- Использовать существующие семантические CSS variables и компоненты `src/shared/ui`.
- Не устанавливать новые зависимости.
- Сохранить старые секции, их `id`, `data-testid` и публичные API по умолчанию.
- Не затрагивать незавершённые изменения модуля штрафов.
- Все интерактивные цели — не меньше 44×44 px и доступны с клавиатуры.
- Светлая и тёмная темы должны использовать одну структуру и существующие токены.

---

### Task 1: Аддитивные варианты общих действий и табов

**Files:**
- Modify: `src/shared/ui/Button.tsx`
- Modify: `src/shared/ui/Navigation.tsx`
- Create: `src/shared/ui/Button.test.tsx`
- Create: `src/shared/ui/Navigation.test.tsx`

**Interfaces:**
- Consumes: существующие `ButtonProps`, `TabItem<T>` и `Tabs<T>`.
- Produces: `ButtonVariant` с вариантами `success` и `warning`; `TabsAppearance = 'underline' | 'pills' | 'contained'`; необязательные `TabItem.icon` и `Tabs.appearance`, где `underline` остаётся значением по умолчанию.

- [ ] **Step 1: Написать тесты совместимости и новых вариантов**

`src/shared/ui/Button.test.tsx` должен проверить, что `success` и `warning` используют семантические токены, а прежний `primary` не меняется:

```tsx
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it.each([
    ['success', '--color-success'],
    ['warning', '--color-warning'],
  ] as const)('публикует семантический вариант %s', (variant, token) => {
    expect(renderToStaticMarkup(createElement(Button, { variant }, 'Действие'))).toContain(token);
  });

  it('сохраняет primary вариантом по умолчанию', () => {
    expect(renderToStaticMarkup(createElement(Button, null, 'Сохранить'))).toContain(
      'data-ui-button="primary"',
    );
  });
});
```

`src/shared/ui/Navigation.test.tsx` должен отрендерить три appearance, проверить значение по умолчанию и переключение клавишей `ArrowRight`:

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Tabs } from './Navigation';

const items = [
  { value: 'overview', label: 'Обзор' },
  { value: 'events', label: 'События', badge: 3 },
] as const;

describe('Tabs', () => {
  it.each(['underline', 'pills', 'contained'] as const)('публикует appearance %s', (appearance) => {
    render(<Tabs items={items} value="overview" onChange={() => {}} appearance={appearance} />);
    expect(screen.getByRole('tablist')).toHaveAttribute('data-tabs-appearance', appearance);
  });

  it('сохраняет underline по умолчанию и поддерживает стрелочную навигацию', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Tabs items={items} value="overview" onChange={onChange} />);
    expect(screen.getByRole('tablist')).toHaveAttribute('data-tabs-appearance', 'underline');
    await user.click(screen.getByRole('tab', { name: 'Обзор' }));
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('events');
  });
});
```

- [ ] **Step 2: Запустить тесты и подтвердить ожидаемое падение**

Run: `npx vitest run src/shared/ui/Button.test.tsx src/shared/ui/Navigation.test.tsx`

Expected: FAIL, потому что новые варианты и `appearance` ещё отсутствуют.

- [ ] **Step 3: Расширить `Button` и `Tabs` без изменения defaults**

В `Button.tsx` добавить:

```tsx
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'soft'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'success'
  | 'warning';

success:
  'border-transparent bg-[var(--color-success)] text-[var(--color-text-inverse)] hover:brightness-95',
warning:
  'border-transparent bg-[var(--color-warning)] text-[var(--color-text)] hover:brightness-95',
```

В `Navigation.tsx` импортировать `ReactNode`, расширить `TabItem`, добавить appearance-классы и атрибут `data-tabs-appearance`. `underline` должен сохранить текущие классы; `pills` использует прозрачный контейнер и округлённые выбранные элементы; `contained` использует `--color-elevated` для контейнера и `--color-surface` для выбранного элемента. Иконка выводится перед подписью с `aria-hidden="true"` на её обёртке.

- [ ] **Step 4: Запустить целевые тесты**

Run: `npx vitest run src/shared/ui/Button.test.tsx src/shared/ui/Navigation.test.tsx`

Expected: PASS.

- [ ] **Step 5: Зафиксировать примитивы**

```bash
git add src/shared/ui/Button.tsx src/shared/ui/Navigation.tsx src/shared/ui/Button.test.tsx src/shared/ui/Navigation.test.tsx
git commit -m "feat(ui): expand Supa Pro actions and tabs"
```

---

### Task 2: Рабочая лаборатория и каталог иконок

**Files:**
- Create: `src/app/(protected)/ui-kit/interface-lab.tsx`
- Modify: `src/app/(protected)/ui-kit/sections.tsx`

**Interfaces:**
- Consumes: `Button`, `IconButton`, `Tabs`, `SegmentedControl`, `FilterChip`, `Badge`, `StatusIndicator`, `Alert`, `Card` и `react-icons/fi`.
- Produces: `InterfaceLab(): JSX.Element` и `UiKitCatalogNav(): JSX.Element`, подключаемые только маршрутом `/ui-kit`.

- [ ] **Step 1: Добавить browser-тесты новой структуры**

В `tests/ui-kit.spec.ts` добавить проверки:

```tsx
test('лаборатория публикует каталог действий, табов, иконок и состояний', async ({ page }) => {
  await expect(page.getByRole('navigation', { name: 'Разделы дизайн-системы' })).toBeVisible();
  await expect(page.getByTestId('ui-kit-interface-lab')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Кнопки и действия', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Табы и переключатели', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Каталог иконок', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Состояния интерфейса', level: 2 })).toBeVisible();
});

test('внутреннее меню переводит фокус к выбранному разделу', async ({ page }) => {
  const link = page.getByRole('link', { name: 'Кнопки' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#lab-actions$/);
});
```

- [ ] **Step 2: Запустить новые browser-тесты и подтвердить падение**

Run: `npx playwright test tests/ui-kit.spec.ts --grep "лаборатория|внутреннее меню" --workers=1`

Expected: FAIL, потому что новая лаборатория отсутствует.

- [ ] **Step 3: Создать `interface-lab.tsx`**

Файл должен начинаться с `'use client'`, хранить локальные состояния выбранных табов, сегмента и фильтров и экспортировать два компонента. Каталог разделов формируется типизированным массивом:

```tsx
const catalogGroups = [
  {
    label: 'Лаборатория',
    items: [
      ['lab-overview', 'Обзор'],
      ['lab-actions', 'Кнопки'],
      ['lab-tabs', 'Табы'],
      ['lab-toolbars', 'Панели'],
      ['lab-icons', 'Иконки'],
      ['lab-states', 'Состояния'],
    ],
  },
  {
    label: 'Каталог',
    items: [
      ['foundations', 'Основы'],
      ['forms', 'Формы'],
      ['data-display', 'Данные'],
      ['navigation', 'Навигация'],
      ['feedback', 'Обратная связь'],
      ['overlays', 'Слои'],
      ['fleet', 'Автопарк'],
    ],
  },
] as const;
```

`UiKitCatalogNav` выводит `<nav aria-label="Разделы дизайн-системы">` с обычными якорными ссылками. Desktop-вариант — компактная закреплённая rail-панель; mobile — горизонтально прокручиваемая строка без переполнения страницы.

`InterfaceLab` выводит секции с `scroll-mt-24` и следующими стабильными id: `lab-overview`, `lab-actions`, `lab-tabs`, `lab-toolbars`, `lab-icons`, `lab-states`. Матрицы строятся из конфигурационных массивов, но каждый интерактивный элемент остаётся реальным компонентом `src/shared/ui`.

Каталог иконок использует только именованные импорты из `react-icons/fi` и группы «Транспорт», «Клиенты», «Документы», «Финансы», «Телеметрия», «Безопасность», «Система». Эмодзи в новой витрине не используются.

- [ ] **Step 4: Подключить лабораторию, не перемещая старые секции**

В `sections.tsx` импортировать новые компоненты и изменить только корневую композицию:

```tsx
return (
  <div className="grid min-w-0 gap-6 xl:grid-cols-[14rem_minmax(0,1fr)]">
    <UiKitCatalogNav />
    <div className="min-w-0 space-y-0">
      <InterfaceLab />
      {/* все существующие KitSection и KitSectionFull остаются в прежнем порядке */}
    </div>
  </div>
);
```

- [ ] **Step 5: Запустить целевые browser-тесты**

Run: `npx playwright test tests/ui-kit.spec.ts --grep "лаборатория|внутреннее меню" --workers=1`

Expected: PASS.

- [ ] **Step 6: Зафиксировать лабораторию**

```bash
git add src/app/\(protected\)/ui-kit/interface-lab.tsx src/app/\(protected\)/ui-kit/sections.tsx tests/ui-kit.spec.ts
git commit -m "feat(ui-kit): add Supa Pro interface lab"
```

---

### Task 3: Совместимость, темы и визуальная проверка

**Files:**
- Modify: `tests/ui-kit.spec.ts`
- Modify only if required by a failing assertion: `src/app/(protected)/ui-kit/interface-lab.tsx`

**Interfaces:**
- Consumes: готовый маршрут `/ui-kit` и прежние `data-testid`.
- Produces: regression coverage desktop/mobile, light/dark, keyboard and overflow.

- [ ] **Step 1: Добавить регрессионные проверки**

Добавить тест, который на ширинах 390 и 1440 px проверяет отсутствие горизонтального переполнения, наличие прежнего `button-primary`, выбор contained-таба, переключение сегмента и читаемый canvas в обеих темах. Существующие ожидания прежнего названия заменить на утверждённый заголовок `Дизайн-система СУПА ПРО` только внутри `tests/ui-kit.spec.ts`.

- [ ] **Step 2: Запустить unit- и UI Kit тесты**

Run: `npx vitest run src/shared/ui/Button.test.tsx src/shared/ui/Navigation.test.tsx`

Expected: PASS.

Run: `npx playwright test tests/ui-kit.spec.ts --workers=1`

Expected: PASS.

- [ ] **Step 3: Выполнить статические проверки**

Run: `npm run lint`

Expected: exit code 0.

Run: `npm run typecheck`

Expected: exit code 0.

Run: `npm run build`

Expected: production build completes successfully.

- [ ] **Step 4: Выполнить визуальную проверку**

Открыть `/ui-kit` в локальном браузере и проверить 1440×1000 и 390×844 в светлой и тёмной теме. Исправить только наблюдаемые проблемы новой лаборатории: наложение закреплённого меню, обрезанные подписи, горизонтальный overflow, невидимый focus и недостаточный контраст.

- [ ] **Step 5: Зафиксировать итоговую регрессию**

```bash
git add tests/ui-kit.spec.ts src/app/\(protected\)/ui-kit/interface-lab.tsx
git commit -m "test(ui-kit): cover interface lab themes and layout"
```
