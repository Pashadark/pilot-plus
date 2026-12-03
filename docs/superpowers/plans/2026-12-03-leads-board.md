# Leads Board Implementation Plan

> **For agentic workers:** Execute inline with red/green checkpoints.

**Goal:** Replace the leads card grid with the approved three-column Graphite board and persist status changes made by drag-and-drop or an accessible menu.

**Architecture:** Keep `/leads` authorization and query unchanged. `LeadsPage.tsx` composes the existing create form and a client-side `LeadsBoard.tsx`. Reuse `updateLeadStatusAction` for saves, revalidation, auditing and notifications. Derive the bot hint from known incoming Avito content without changing intake or database records.

**Tech Stack:** Next.js Server Actions, React optimistic state, native drag-and-drop, existing Tailwind tokens and icons, Vitest.

## Global Constraints

- Preserve branding and existing business statuses; no new dependencies, migrations, or production writes during verification.
- Render actual data only. Keep completed leads accessible and preserve the original notes.

## Task: Board and movement

- [x] In `src/modules/leads/components/LeadsBoard.test.tsx`, assert that a drag from «Новые» to «Связались» sends `leadId` and `CONTACTED`, a rejected save restores the initial card, and a menu selection works without a drag. Assert that an incoming Avito greeting is filterable as «Бот». Run the focused Vitest test and observe failure.
- [x] Implement the three active and two archived columns in `src/modules/leads/components/LeadsBoard.tsx`. Both drop and menu call the same move handler with the current source status; keep the server action tenant-scoped and handle a stale source status without recording a second transition. Expose saving/error states; preserve phone, comment, recipient company, responsible employee, dates in Moscow time, and next contact.
- [x] Replace the card grid in `src/modules/leads/components/LeadsPage.tsx`; show the existing create form on demand. Run `npx vitest run src/modules/leads`, scoped ESLint, `npm run typecheck`, `npm run build` and `git diff --check`. Check the layout against the approved mock at desktop and mobile if a local browser preview is available.
