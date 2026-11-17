# Compact Company Module Status Badges Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make only the company automation status badges visually compact while preserving their labels, tones, placement, and accessibility.

**Architecture:** Keep the shared `Badge` API unchanged and apply local Tailwind overrides in `CompanyModuleCard`. Protect the exact compact sizing with the existing component test suite.

**Tech Stack:** React 19.2, TypeScript 5, Tailwind CSS 4, Vitest 3, Testing Library.

## Global Constraints

- Apply the compact sizing only inside `CompanyModuleCard`.
- Keep all existing status labels and semantic tones unchanged.
- Keep the badge text visible so status is not communicated by color alone.
- Do not modify the switch, card layout, descriptions, metadata footer, light theme, or dark theme.
- Preserve unrelated uncommitted work in fines, clients, and rentals.

---

### Task 1: Compact the module status badge

**Files:**
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Test: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

**Interfaces:**
- Consumes: `Badge` with its existing `tone`, `className`, and HTML attributes.
- Produces: a locally compact status badge with `min-h-[18px] px-1.5! py-0! text-[10px] leading-none` and a `size-1` status dot. The important padding modifiers override the shared `sm` badge padding without changing the shared component.

- [ ] **Step 1: Write the failing test**

Add this assertion inside the existing test `places the status beside the title and shows version metadata`:

```tsx
const enabledStatus = screen.getAllByText('Включено')[0];
expect(enabledStatus.className).toContain('min-h-[18px]');
expect(enabledStatus.className).toContain('px-1.5!');
expect(enabledStatus.className).toContain('py-0!');
expect(enabledStatus.className).toContain('text-[10px]');
expect(enabledStatus.querySelector('[aria-hidden]')?.className).toContain('size-1');
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx
```

Expected: FAIL because the badge still uses the shared `sm` sizing and the dot still uses `size-1.5`.

- [ ] **Step 3: Implement the compact badge locally**

Change the status badge in `CompanyModuleCard` to:

```tsx
<Badge
  tone={status.tone}
  className="min-h-[18px] px-1.5! py-0! text-[10px] leading-none"
>
  <span className="mr-1 size-1 rounded-full bg-current" aria-hidden />
  {status.label}
</Badge>
```

- [ ] **Step 4: Run focused verification**

Run:

```powershell
npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx
npm run typecheck
npm run build
```

Expected: 8 component tests pass, TypeScript exits with code 0, and the Next.js production build succeeds.

- [ ] **Step 5: Commit the implementation**

```powershell
git add src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx
git commit -m "style(profile): compact module status badges"
```

