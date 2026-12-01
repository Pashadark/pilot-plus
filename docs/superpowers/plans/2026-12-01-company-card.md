# Company Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a fully editable company profile card with copy and Word download actions to the Supa Pro profile.

**Architecture:** Extend the existing `Company` record with the four missing structured fields, expose a company-card view model through the profile query, and isolate validation, mutation, clipboard formatting, DOCX generation, and UI into focused profile-module files. Every server boundary rechecks the authenticated user's company and management role.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Prisma 6, Zod 4, `docx` 9, Vitest, Testing Library, Tailwind CSS 4.

## Global Constraints

- Use **Supa Pro** or **СУПА ПРО** for the product name.
- Reuse existing Supa Pro components and tokens; do not redraw the product logo.
- Preserve unrelated dirty-worktree changes.
- Write each behavior test first and verify the expected failure before implementation.
- Only `SUPER_ADMIN` and `COMPANY_ADMIN` may update or download the company card.
- Do not put bank account values or personal details into audit-log text.

---

### Task 1: Persist the missing company-card fields

**Files:**
- Modify: `src/database/prisma/schema.prisma`
- Create: `src/database/prisma/migrations/20261201170000_add_company_card_fields/migration.sql`
- Modify: `src/database/prisma/schema.test.ts`

**Interfaces:**
- Produces: nullable `Company.registrationDate`, `Company.registrationAuthority`, `Company.okved`, and `Company.edoParticipantId` fields.

- [ ] **Step 1: Write the failing schema test**

Add expectations to `schema.test.ts`:

```ts
expect(companyModel).toMatch(/registrationDate\s+DateTime\?\s+@db\.Date/);
expect(companyModel).toMatch(/registrationAuthority\s+String\?/);
expect(companyModel).toMatch(/okved\s+String\?/);
expect(companyModel).toMatch(/edoParticipantId\s+String\?/);
```

- [ ] **Step 2: Run the schema test and verify RED**

Run: `npx vitest run src/database/prisma/schema.test.ts`

Expected: FAIL because the four fields are absent.

- [ ] **Step 3: Add the Prisma fields and migration**

Add to `Company`:

```prisma
registrationDate       DateTime? @db.Date
registrationAuthority  String?
okved                   String?
edoParticipantId        String?
```

Create migration:

```sql
ALTER TABLE "Company"
  ADD COLUMN "registrationDate" DATE,
  ADD COLUMN "registrationAuthority" TEXT,
  ADD COLUMN "okved" TEXT,
  ADD COLUMN "edoParticipantId" TEXT;
```

- [ ] **Step 4: Validate schema and verify GREEN**

Run: `npx prisma format && npx prisma validate && npx vitest run src/database/prisma/schema.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/database/prisma/schema.prisma src/database/prisma/schema.test.ts src/database/prisma/migrations/20261201170000_add_company_card_fields/migration.sql
git commit -m "feat(profile): store company card details"
```

### Task 2: Define validation and canonical card formatting

**Files:**
- Create: `src/modules/profile/company-card.ts`
- Create: `src/modules/profile/company-card.test.ts`
- Modify: `src/modules/profile/types.ts`

**Interfaces:**
- Produces: `CompanyCardDetails`, `CompanyCardActionState`, `parseCompanyCardInput(formData)`, `companyCardRows(details)`, and `companyCardClipboardText(details)`.

- [ ] **Step 1: Write failing validation and formatter tests**

Cover a valid IP card, invalid 12-digit OGRNIP, invalid 19-digit account, a future registration date, and omission of empty rows from copied text:

```ts
expect(parseCompanyCardInput(validFormData).ok).toBe(true);
expect(parseCompanyCardInput(form({ ogrnip: '123' }))).toMatchObject({
  ok: false,
  state: { fieldErrors: { ogrnip: expect.any(String) } },
});
expect(companyCardClipboardText({ ...details, kpp: '' })).not.toContain('КПП');
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/profile/company-card.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement typed validation and row formatting**

Use a Zod object that trims all text and applies these exact rules:

```ts
const digits = (length: number, label: string) =>
  z.string().regex(new RegExp(`^\\d{${length}}$`), `${label}: требуется ${length} цифр`);

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  legalName: z.string().trim().max(300),
  entrepreneurName: z.string().trim().max(200),
  inn: z.union([digits(10, 'ИНН'), digits(12, 'ИНН')]),
  kpp: z.union([z.literal(''), digits(9, 'КПП')]),
  ogrn: z.union([z.literal(''), digits(13, 'ОГРН')]),
  ogrnip: z.union([z.literal(''), digits(15, 'ОГРНИП')]),
  registrationDate: z.string().date().or(z.literal('')),
  registrationAuthority: z.string().trim().max(500),
  okved: z.string().trim().max(32),
  legalAddress: z.string().trim().max(500),
  actualAddress: z.string().trim().max(500),
  bankName: z.string().trim().max(300),
  settlementAccount: z.union([z.literal(''), digits(20, 'Расчётный счёт')]),
  bik: z.union([z.literal(''), digits(9, 'БИК')]),
  correspondentAccount: z.union([z.literal(''), digits(20, 'Корреспондентский счёт')]),
  phone: z.string().trim().max(64),
  email: z.union([z.literal(''), z.email()]),
  edoParticipantId: z.string().trim().max(160),
});
```

Build rows in the same order as the paper card and filter rows whose value is empty.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/profile/company-card.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/profile/company-card.ts src/modules/profile/company-card.test.ts src/modules/profile/types.ts
git commit -m "feat(profile): validate company card details"
```

### Task 3: Load the editable company card with explicit access

**Files:**
- Modify: `src/modules/profile/profile-model.ts`
- Modify: `src/modules/profile/get-profile-view-model.ts`
- Modify: `src/modules/profile/profile-model.test.ts`
- Create: `src/modules/profile/get-profile-view-model.test.ts`

**Interfaces:**
- Produces: `ProfileViewModel.company.card: CompanyCardDetails`, `ProfileViewModel.company.id`, and `ProfileViewModel.company.canManage`.

- [ ] **Step 1: Write failing query tests**

Assert the query selects every card field and that management permission is true for `SUPER_ADMIN` or `COMPANY_ADMIN`, false for `DISPATCHER`:

```ts
expect(result.company.card).toMatchObject({
  inn: '772500473517',
  ogrnip: '326774600538979',
  okved: '77.11',
});
expect(result.company.canManage).toBe(true);
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/profile/profile-model.test.ts src/modules/profile/get-profile-view-model.test.ts`

Expected: FAIL because `card` and `canManage` are absent.

- [ ] **Step 3: Extend the profile query and view model**

Select the structured fields from `membership.company`, format `registrationDate` as `YYYY-MM-DD`, and compute:

```ts
const canManage =
  session.user.role === 'SUPER_ADMIN' || membership?.role === 'COMPANY_ADMIN';
```

Keep the existing `name`, `office`, `legalRole`, and `members` properties intact.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/profile/profile-model.test.ts src/modules/profile/get-profile-view-model.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/profile/profile-model.ts src/modules/profile/get-profile-view-model.ts src/modules/profile/profile-model.test.ts src/modules/profile/get-profile-view-model.test.ts
git commit -m "feat(profile): load company card details"
```

### Task 4: Save company-card changes securely

**Files:**
- Create: `src/modules/profile/company-card-actions.ts`
- Create: `src/modules/profile/company-card-actions.test.ts`

**Interfaces:**
- Produces: async server action `updateCompanyCardAction(previousState, formData): Promise<CompanyCardActionState>`.

- [ ] **Step 1: Write failing authorization and mutation tests**

Test no session, dispatcher denial, owner success, scoped `updateMany`, revalidation, and audit redaction:

```ts
expect(prisma.company.updateMany).toHaveBeenCalledWith({
  where: { id: 'company-1', members: { some: { userId: 'user-1' } } },
  data: expect.objectContaining({ inn: '772500473517' }),
});
expect(JSON.stringify(prisma.auditLog.create.mock.calls)).not.toContain('40802810706600000298');
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/profile/company-card-actions.test.ts`

Expected: FAIL because the action does not exist.

- [ ] **Step 3: Implement the action**

Authenticate, select the first membership including its role, allow only `SUPER_ADMIN` or `COMPANY_ADMIN`, parse with `parseCompanyCardInput`, and update inside a transaction. Store only field names in audit changes:

```ts
changes: {
  before: { fields: changedFields },
  after: { fields: changedFields },
}
```

Use `entityType: 'SYSTEM'`, `entityId: companyId`, `action: 'UPDATE'`, then `revalidatePath('/profile')`.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/profile/company-card-actions.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/profile/company-card-actions.ts src/modules/profile/company-card-actions.test.ts
git commit -m "feat(profile): save company card details"
```

### Task 5: Build the editable card UI and copy action

**Files:**
- Create: `src/modules/profile/CompanyCardForm.tsx`
- Create: `src/modules/profile/CompanyCardPreview.tsx`
- Create: `src/modules/profile/CompanyCardSection.tsx`
- Create: `src/modules/profile/CompanyCardSection.test.tsx`
- Modify: `src/modules/profile/ProfileWorkspace.tsx`
- Modify: `src/modules/profile/ProfileWorkspace.test.tsx`

**Interfaces:**
- Consumes: `profile.company.card`, `profile.company.canManage`, `updateCompanyCardAction`, and `companyCardClipboardText`.
- Produces: responsive company-card workspace in the `company` tab.

- [ ] **Step 1: Write failing component tests**

Assert editable fields for an owner, read-only values for a dispatcher, copy success/error toasts, download link, and preservation of the employee list:

```ts
expect(screen.getByLabelText('ИНН')).toHaveValue('772500473517');
expect(screen.getByRole('button', { name: 'Копировать реквизиты' })).toBeTruthy();
expect(screen.getByRole('link', { name: 'Скачать карточку' })).toHaveAttribute(
  'href',
  '/profile/company-card.docx',
);
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/profile/CompanyCardSection.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: FAIL because the section is absent.

- [ ] **Step 3: Implement focused components**

Use `Input` controls grouped under «Организация», «Банковские реквизиты», and «Контакты и ЭДО». Use `useActionState` and the existing toast provider. `CompanyCardPreview` renders a `dl` and invokes:

```ts
await navigator.clipboard.writeText(companyCardClipboardText(details));
```

Show success and failure toasts. Render a normal anchor styled with the shared button classes for `/profile/company-card.docx`. Replace only the old four-row company card; leave the employees card below the new section.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/profile/CompanyCardSection.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/profile/CompanyCardForm.tsx src/modules/profile/CompanyCardPreview.tsx src/modules/profile/CompanyCardSection.tsx src/modules/profile/CompanyCardSection.test.tsx src/modules/profile/ProfileWorkspace.tsx src/modules/profile/ProfileWorkspace.test.tsx
git commit -m "feat(profile): add editable company card"
```

### Task 6: Generate and download the Word card

**Files:**
- Create: `src/modules/profile/company-card-docx.ts`
- Create: `src/modules/profile/company-card-docx.test.ts`
- Create: `src/app/(protected)/profile/company-card.docx/route.ts`
- Create: `src/app/(protected)/profile/company-card.docx/route.test.ts`

**Interfaces:**
- Produces: `buildCompanyCardDocx(details): Promise<Uint8Array>` and authenticated `GET` download route.

- [ ] **Step 1: Write failing DOCX and route tests**

Unzip the generated DOCX with `JSZip` and assert `word/document.xml` contains «КАРТОЧКА ПРЕДПРИЯТИЯ», the entrepreneur name, INN, and bank. Test 401/403 and successful headers:

```ts
expect(response.headers.get('content-type')).toContain(
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
);
expect(response.headers.get('content-disposition')).toContain('.docx');
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/profile/company-card-docx.test.ts 'src/app/(protected)/profile/company-card.docx/route.test.ts'`

Expected: FAIL because builder and route do not exist.

- [ ] **Step 3: Implement DOCX builder and route**

Build an A4 document with centered bold title, two-column table from `companyCardRows`, and signature line. The route authenticates, selects the user's company and role again, rejects non-managers, calls the builder, and returns a `Response` with attachment filename `Карточка-предприятия.docx` using UTF-8 `filename*`.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/modules/profile/company-card-docx.test.ts 'src/app/(protected)/profile/company-card.docx/route.test.ts'`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/profile/company-card-docx.ts src/modules/profile/company-card-docx.test.ts 'src/app/(protected)/profile/company-card.docx/route.ts' 'src/app/(protected)/profile/company-card.docx/route.test.ts'
git commit -m "feat(profile): download company card as Word"
```

### Task 7: Full verification

**Files:**
- Verify only.

- [ ] **Step 1: Regenerate Prisma client**

Run: `npx prisma generate`

Expected: exit code 0.

- [ ] **Step 2: Run focused tests**

Run: `npx vitest run src/modules/profile src/database/prisma/schema.test.ts 'src/app/(protected)/profile/company-card.docx/route.test.ts'`

Expected: PASS.

- [ ] **Step 3: Run static checks**

Run: `npm run typecheck && npm run lint && git diff --check`

Expected: all commands exit 0.

- [ ] **Step 4: Build production bundle**

Run: `npm run build`

Expected: successful Next.js production build.

