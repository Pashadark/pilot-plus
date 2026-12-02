# Compact Module Settings Switch Implementation Plan

> **For Codex:** Use `executing-plans` and follow TDD: add the failing regression test before changing production code.

**Goal:** Replace oversized boolean checkboxes in module settings with the approved compact 36×20 switch while preserving the existing settings behavior.

**Architecture:** Keep `ModuleSettingsDrawer` as the sole owner of generic module settings. Render a local native checkbox with `role="switch"` and peer-based visual track/thumb only for boolean fields; do not alter the shared `Checkbox`, shared `Switch`, server actions, or stored settings format.

**Tech Stack:** React 19, TypeScript, Tailwind CSS 4, Vitest, Testing Library.

---

### Task 1: Lock the compact switch behavior with a regression test

**Files:**
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

1. Add a test that opens the Avito settings drawer and locates `Автоматически обрабатывать обращения` by role `switch`.
2. Assert that the native control uses the compact `h-5 w-9` track, has an adjacent `size-4` thumb, and is not the shared 44×44 checkbox.
3. Click the full setting row and assert the switch changes exactly once.
4. Run `npm run test:unit -- src/modules/company-automation/components/CompanyModuleGrid.test.tsx` and confirm the test fails because the current control has role `checkbox` and oversized classes.

### Task 2: Implement the approved compact switch

**Files:**
- Modify: `src/modules/company-automation/components/ModuleSettingsDrawer.tsx`

1. Remove the `Checkbox` import from the drawer.
2. Replace only the boolean-field control with a native checkbox using `role="switch"`, `h-5 w-9`, rounded track, firm blue checked state, visible focus ring, and reduced-motion-safe 200 ms transitions.
3. Add a non-interactive 16×16 white thumb using `peer-checked:translate-x-4`.
4. Center the compact switch vertically while retaining the whole minimum-56-pixel label row as the click target.
5. Keep `checked` and `onChange` wired to the existing `values` state so save payloads are unchanged.

### Task 3: Verify behavior and regression safety

**Files:**
- Verify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`
- Verify: `src/modules/company-automation/components/ModuleSettingsDrawer.tsx`

1. Re-run the focused Vitest file and confirm green.
2. Run `npm run lint -- src/modules/company-automation/components/ModuleSettingsDrawer.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx`.
3. Run `npm run typecheck`.
4. Run `git diff --check` and inspect the scoped diff to ensure unrelated working-tree changes were untouched.
