# Client Card Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the client card's underline tab row with the approved segmented Supa Pro navigation panel.

**Architecture:** Keep `ClientWorkspaceTabs` as the only state owner and preserve its current public props and tab-panel rendering. Change only the tab metadata and presentation, using existing React Icons and Supa Pro design tokens; extend its focused component test to cover counters, icons, selection, and responsive scrolling.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, `react-icons/fi`, Vitest, Testing Library.

## Global Constraints

- Use **Supa Pro** as the product name; Russian display copy may use **СУПА ПРО**.
- Reuse the existing design-system tokens in dark and light themes.
- Do not add dependencies or change server data flow.
- Preserve the existing five sections and real counters.
- Keep `tablist`, `tab`, `tabpanel`, `aria-selected`, keyboard focus, and a minimum 44-pixel target.
- On narrow screens, keep one-line tabs and horizontal scrolling.

---

### Task 1: Segmented client workspace navigation

**Files:**
- Modify: `src/modules/clients/components/ClientWorkspaceTabs.tsx`
- Test: `src/modules/clients/components/ClientWorkspaceTabs.test.tsx`

**Interfaces:**
- Consumes: existing `ClientWorkspaceTabs` props (`rentalCount`, `fineCount`, `commentCount`, and five `ReactNode` panels).
- Produces: the unchanged `ClientWorkspaceTabs` component API with structured tab metadata `{ id, label, count, icon, content }` and the approved segmented visual presentation.

- [ ] **Step 1: Write the failing component expectations**

Extend the existing test to require independent visible count badges, an active segment, and a horizontally scrollable segmented container:

```tsx
const tablist = screen.getByRole('tablist', { name: 'Разделы карточки клиента' });
expect(tablist.className).toContain('overflow-x-auto');
expect(tablist.className).toContain('bg-[var(--color-elevated)]');
expect(screen.getByTestId('client-tab-count-rentals').textContent).toBe('3');
expect(screen.getByTestId('client-tab-count-fines').textContent).toBe('4');
expect(screen.getByRole('tab', { name: 'Обзор' }).getAttribute('aria-selected')).toBe('true');
```

- [ ] **Step 2: Run the focused test and verify the new expectations fail**

Run:

```bash
npx vitest run src/modules/clients/components/ClientWorkspaceTabs.test.tsx
```

Expected: FAIL because the current underline navigation has no independent count elements or segmented background.

- [ ] **Step 3: Implement the approved segmented panel**

Add icons and independent counts to tab metadata, then render the buttons inside one rounded token-based surface:

```tsx
import { FiFileText, FiGrid, FiMessageSquare, FiTruck, FiAlertCircle } from 'react-icons/fi';

const tabs = [
  { id: 'overview', label: 'Обзор', icon: FiGrid, content: overview },
  { id: 'rentals', label: 'Аренды', count: rentalCount, icon: FiTruck, content: rentals },
  { id: 'fines', label: 'Штрафы', count: fineCount, icon: FiAlertCircle, content: fines },
  { id: 'documents', label: 'Документы', icon: FiFileText, content: documents },
  { id: 'comments', label: 'Комментарии', count: commentCount, icon: FiMessageSquare, content: comments },
] satisfies Array<{ id: Tab; label: string; count?: number; icon: IconType; content: ReactNode }>;
```

The tablist uses `grid min-w-max grid-cols-5`, an elevated rounded background, token borders, and a six-pixel gap. Each tab keeps `min-h-11`, stays on one line, and uses selected-state utilities for the blue filled segment and white text. Counters use separate `data-testid="client-tab-count-${tab.id}"` spans and selected-state-safe colors. Decorative icons use `aria-hidden="true"`.

- [ ] **Step 4: Run focused regression tests**

Run:

```bash
npx vitest run src/modules/clients/components/ClientWorkspaceTabs.test.tsx src/modules/clients/components/ClientDetailPage.test.tsx
```

Expected: both test files PASS; switching to “Штрафы” and “Комментарии” still renders the correct panel.

- [ ] **Step 5: Run static and production checks**

Run:

```bash
npm run typecheck
npx prettier --check src/modules/clients/components/ClientWorkspaceTabs.tsx src/modules/clients/components/ClientWorkspaceTabs.test.tsx
git diff --check
npm run build
```

Expected: all commands exit 0. The existing Next.js NFT tracing warning may appear, but compilation, TypeScript, and route generation must succeed.

- [ ] **Step 6: Verify responsive and theme presentation**

Open a client detail page at desktop and phone widths. Confirm five equal segments on desktop, horizontal scrolling on phone, visible focus, correct dark/light tokens, and no changes to the client header or tab content.

- [ ] **Step 7: Commit the focused implementation**

```bash
git add src/modules/clients/components/ClientWorkspaceTabs.tsx src/modules/clients/components/ClientWorkspaceTabs.test.tsx
git commit -m "feat: redesign client card tabs"
```
