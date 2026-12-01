# Company Module Card Rating Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace automation module cards with the approved 1A layout and add persistent, tenant-scoped 1–5 star ratings plus a module information drawer.

**Architecture:** Prisma stores one rating per company, user, and module. Server-only queries return only the current tenant aggregate and the current user’s score; a validated Server Action performs an upsert and returns a safe aggregate DTO. Client components keep the existing module switch flow, open the existing settings drawer where supported, open a new information drawer for every module, and update rating state after the server confirms the write.

**Tech Stack:** Next.js 16.2 App Router and Server Actions, React 19.2, TypeScript strict mode, Prisma 6.16/PostgreSQL 17, Tailwind CSS 4, React Icons, Vitest/Testing Library.

## Global Constraints

- Use **Supa Pro** as the only current product name; Russian UI may use **СУПА ПРО**.
- Preserve the approved production module logos exactly as currently implemented.
- Preserve the existing module switch dimensions and behavior: 48×28 (`h-7 w-12`).
- The approved 1A layout has header actions, two body panels, a full-width divider, version at footer left, and `Разработчик: Pashadark` at footer right.
- All reads and writes are tenant-scoped and every Server Action re-checks authentication and company membership.
- Do not overwrite unrelated working-tree changes.

---

### Task 1: Persist one rating per user and module

**Files:**
- Modify: `src/database/prisma/schema.prisma`
- Create: `src/database/prisma/migrations/20261201213000_add_company_module_ratings/migration.sql`
- Create: `src/database/prisma/company-module-rating-schema.test.ts`

**Interfaces:**
- Produces Prisma model `CompanyModuleRating` with unique key `companyId_userId_key`.
- Score is an integer constrained to `1..5` by PostgreSQL and server validation.

- [ ] **Step 1: Write the failing schema test**

```ts
expect(schema).toContain('model CompanyModuleRating {');
expect(schema).toContain('@@unique([companyId, userId, key])');
expect(migration).toContain('CHECK ("score" BETWEEN 1 AND 5)');
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `npx vitest run src/database/prisma/company-module-rating-schema.test.ts`

Expected: FAIL because the model and migration do not exist.

- [ ] **Step 3: Add the model, relations, and additive migration**

```prisma
model CompanyModuleRating {
  id        String   @id @default(cuid())
  companyId String
  company   Company  @relation(fields: [companyId], references: [id], onDelete: Cascade)
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  key       String   @db.VarChar(64)
  score     Int
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  updatedAt DateTime @updatedAt @db.Timestamptz(3)

  @@unique([companyId, userId, key])
  @@index([companyId, key])
}
```

The SQL migration creates the table, foreign keys with `ON DELETE CASCADE`, the unique index, the aggregate index, and `CONSTRAINT "CompanyModuleRating_score_check" CHECK ("score" BETWEEN 1 AND 5)`.

- [ ] **Step 4: Validate and test the schema**

Run: `npx prisma format && npx prisma validate && npx vitest run src/database/prisma/company-module-rating-schema.test.ts`

Expected: Prisma schema valid and test PASS.

- [ ] **Step 5: Commit the data layer**

```bash
git add src/database/prisma/schema.prisma src/database/prisma/migrations/20261201213000_add_company_module_ratings/migration.sql src/database/prisma/company-module-rating-schema.test.ts
git commit -m "feat(automation): store module ratings"
```

### Task 2: Expose safe rating aggregates and module content

**Files:**
- Modify: `src/modules/company-automation/types.ts`
- Modify: `src/modules/company-automation/modules.ts`
- Modify: `src/modules/company-automation/server/queries.ts`
- Modify: `src/modules/company-automation/server/queries.test.ts`

**Interfaces:**
- Produces `ModuleRatingData = { average: number | null; count: number; userScore: number | null }`.
- Extends `CompanyModuleCardData` with `capabilities`, `changelog`, and `rating`.

- [ ] **Step 1: Extend query tests with tenant aggregates**

```ts
mocks.prisma.companyModuleRating.groupBy.mockResolvedValue([
  { key: 'DIADOC', _avg: { score: 4 }, _count: { _all: 2 } },
]);
mocks.prisma.companyModuleRating.findMany.mockResolvedValue([
  { key: 'DIADOC', score: 5 },
]);
expect(cards?.find((card) => card.key === 'DIADOC')?.rating).toEqual({
  average: 4,
  count: 2,
  userScore: 5,
});
```

- [ ] **Step 2: Run the query test and confirm it fails**

Run: `npx vitest run src/modules/company-automation/server/queries.test.ts`

Expected: FAIL because rating queries and DTO fields are missing.

- [ ] **Step 3: Add content and rating DTOs**

```ts
export type ModuleRatingData = {
  average: number | null;
  count: number;
  userScore: number | null;
};

export type CompanyModuleCardData = CompanyModuleDefinition & {
  rating: ModuleRatingData;
  // existing state fields remain unchanged
};
```

Each `COMPANY_MODULES` definition receives truthful `capabilities: readonly string[]` and `changelog: readonly string[]`. Diadoc 0.1.0 names Box ID settings, encrypted secrets, and connection verification.

- [ ] **Step 4: Query aggregate and current user score in parallel**

```ts
const [ratingAggregates, userRatings] = await Promise.all([
  prisma.companyModuleRating.groupBy({
    by: ['key'],
    where: { companyId },
    _avg: { score: true },
    _count: { _all: true },
  }),
  prisma.companyModuleRating.findMany({
    where: { companyId, userId: access.userId },
    select: { key: true, score: true },
  }),
]);
```

Map only known module keys and return `average`, `count`, and `userScore`; never return user IDs or raw rows.

- [ ] **Step 5: Run the focused query test**

Run: `npx vitest run src/modules/company-automation/server/queries.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit safe read DTOs**

```bash
git add src/modules/company-automation/types.ts src/modules/company-automation/modules.ts src/modules/company-automation/server/queries.ts src/modules/company-automation/server/queries.test.ts
git commit -m "feat(automation): expose module rating summaries"
```

### Task 3: Add the validated rating mutation

**Files:**
- Modify: `src/modules/company-automation/server/actions.ts`
- Modify: `src/modules/company-automation/server/actions.test.ts`

**Interfaces:**
- Produces async Server Action `rateCompanyModuleAction(input: { key: CompanyModuleKey; score: number })`.
- Returns `{ ok: true, rating: ModuleRatingData }` or `{ ok: false, message: string }`.

- [ ] **Step 1: Add failing authorization, range, and upsert tests**

```ts
await expect(rateCompanyModuleAction({ key: 'DIADOC', score: 6 })).resolves.toEqual({
  ok: false,
  message: 'Оценка должна быть от 1 до 5.',
});
expect(transactionClient.companyModuleRating.upsert).toHaveBeenCalledWith({
  where: { companyId_userId_key: { companyId: 'company-1', userId: 'user-1', key: 'DIADOC' } },
  create: { companyId: 'company-1', userId: 'user-1', key: 'DIADOC', score: 5 },
  update: { score: 5 },
});
```

- [ ] **Step 2: Run the action test and confirm it fails**

Run: `npx vitest run src/modules/company-automation/server/actions.test.ts`

Expected: FAIL because the rating action is absent.

- [ ] **Step 3: Implement validation, authorization, upsert, and safe aggregate**

```ts
const ratingInputSchema = z.object({
  key: z.enum(COMPANY_MODULE_KEYS),
  score: z.number().int().min(1).max(5),
});

export async function rateCompanyModuleAction(input: { key: CompanyModuleKey; score: number }) {
  const parsed = ratingInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, message: 'Оценка должна быть от 1 до 5.' };
  const access = await getCompanyAutomationAccess();
  if (!access) return { ok: false as const, message: 'Требуется авторизация.' };

  const rating = await prisma.$transaction(async (tx) => {
    await tx.companyModuleRating.upsert({
      where: { companyId_userId_key: { companyId: access.companyId, userId: access.userId, key: parsed.data.key } },
      create: { companyId: access.companyId, userId: access.userId, key: parsed.data.key, score: parsed.data.score },
      update: { score: parsed.data.score },
    });
    const aggregate = await tx.companyModuleRating.aggregate({
      where: { companyId: access.companyId, key: parsed.data.key },
      _avg: { score: true },
      _count: { _all: true },
    });
    return { average: aggregate._avg.score, count: aggregate._count._all, userScore: parsed.data.score };
  });
  revalidatePath('/profile');
  return { ok: true as const, rating };
}
```

- [ ] **Step 4: Run the focused action tests**

Run: `npx vitest run src/modules/company-automation/server/actions.test.ts`

Expected: PASS, including the existing Diadoc and switch cases.

- [ ] **Step 5: Commit the mutation**

```bash
git add src/modules/company-automation/server/actions.ts src/modules/company-automation/server/actions.test.ts
git commit -m "feat(automation): rate company modules"
```

### Task 4: Build the approved 1A card and information drawer

**Files:**
- Create: `src/modules/company-automation/components/ModuleRating.tsx`
- Create: `src/modules/company-automation/components/ModuleInfoDrawer.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

**Interfaces:**
- `ModuleRating` receives `moduleKey`, `title`, `initialRating`, and `onSaved`.
- `ModuleInfoDrawer` receives selected `CompanyModuleCardData | null`, `open`, and `onOpenChange`.
- `CompanyModuleCard` adds `onOpenInfo` and keeps `onOpenSettings`/`onToggle` unchanged.

- [ ] **Step 1: Add failing UI tests for the approved layout**

```ts
expect(screen.getAllByRole('button', { name: /Информация:/ })).toHaveLength(12);
expect(screen.getByText('Что нового · 0.1.0')).toBeTruthy();
expect(screen.getByText('Разработчик:').parentElement?.textContent).toContain('Pashadark');
expect(screen.getByTestId('module-card-divider-DIADOC')).toBeTruthy();
fireEvent.click(screen.getByRole('button', { name: 'Информация: Контур.Диадок' }));
expect(screen.getByRole('dialog', { name: 'О модуле Контур.Диадок' })).toBeTruthy();
```

Add a rating interaction test that clicks `Оценить Контур.Диадок на 5 из 5`, verifies the pending disabled state, then confirms aggregate text and a success toast after the mocked Server Action resolves.

- [ ] **Step 2: Run the component test and confirm it fails**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because the 1A layout, info drawer, and rating controls are absent.

- [ ] **Step 3: Implement the accessible rating control**

Render five `button` elements inside `role="radiogroup"`; each has `aria-label="Оценить ${title} на ${score} из 5"`, `aria-checked`, visible focus, and filled/outlined `FiStar`. Call `rateCompanyModuleAction`, keep the old state until success, block the five buttons while pending, and use `useToast()` for success/error feedback.

- [ ] **Step 4: Implement the information drawer**

Use the existing shared `Drawer`. Show description, capabilities, changelog, version, and developer. Do not query or expose secrets.

- [ ] **Step 5: Rebuild the card with the approved 1A geometry**

Header: icon/title/status and info/settings/switch. Body: responsive changelog and rating panels. Divider: `border-t` with stable test ID. Footer: version left, `Разработчик: Pashadark` right. Keep the existing switch classes containing `h-7 w-12` and all existing module state/error behavior.

- [ ] **Step 6: Wire selected info module and rating updates in the grid**

Store `infoModuleKey`, derive the selected card from current `items`, render one `ModuleInfoDrawer`, and update only the matching card’s rating after server confirmation.

- [ ] **Step 7: Run focused component tests**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: PASS.

- [ ] **Step 8: Commit the user interface**

```bash
git add src/modules/company-automation/components src/modules/profile/ProfileWorkspace.test.tsx
git commit -m "feat(automation): redesign module cards"
```

### Task 5: Verify the vertical feature

**Files:**
- Modify only if verification exposes a focused defect in files from Tasks 1–4.

**Interfaces:**
- The complete feature must work without changing unrelated toast or fine-sync work already present in the worktree.

- [ ] **Step 1: Run focused tests**

Run: `npx vitest run src/database/prisma/company-module-rating-schema.test.ts src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: all tests PASS.

- [ ] **Step 2: Run static verification**

Run: `npx prisma validate && npm run typecheck && npm run lint`

Expected: all commands exit 0.

- [ ] **Step 3: Run production build**

Run: `npm run build`

Expected: production build completes; the known Prisma NFT trace warning may remain but no new error is accepted.

- [ ] **Step 4: Inspect the final diff**

Run: `git diff --check && git status --short`

Expected: no whitespace errors; unrelated pre-existing modifications remain uncommitted and untouched.

- [ ] **Step 5: Commit any focused verification fix**

If Tasks 1–4 required a correction, stage only the affected automation/rating files and commit with `fix(automation): verify module ratings`. If no correction was required, do not create an empty commit.
