# Kontur.Diadoc Integration MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a real Kontur.Diadoc module settings drawer, securely verify and store credentials, create unsigned rental-document drafts, and synchronize their state back into Supa Pro.

**Architecture:** Keep Diadoc as a bounded module with a typed HTTP client that has no Prisma knowledge. Server services own encrypted connection persistence, authorization, idempotent draft creation, and status mapping; the existing automation grid and rental detail UI call narrow Server Actions and receive secret-free DTOs.

**Tech Stack:** Next.js 16.2 App Router and Server Actions, React 19, TypeScript, Prisma 6/PostgreSQL, Zod 4, Vitest/Testing Library, existing AES-256-GCM field encryption and private storage.

## Global Constraints

- Use **Supa Pro** or **СУПА ПРО** only; the approved descriptor is «система управления парком автомобилей».
- Reuse the approved production Supa Pro logo exactly; this feature does not create or alter branding assets.
- Settings open from a dedicated gear button on configurable module cards; clicking the card itself must do nothing.
- Never expose Diadoc secrets in client DTOs, HTML, logs, audit payloads, errors, or URLs.
- Signing remains in Diadoc; Supa Pro never receives or creates a private signing key.
- Use `https://diadoc-api.kontur.ru` for production and `https://diadoc-api-staging.kontur.ru` for staging.
- Use `Authorization: Bearer <access_token>` and verify a box with `GET /GetBox?boxId=...`.
- Read and authorize again inside every Server Action; rendered UI is not a security boundary.
- Preserve unrelated dirty worktree changes.

---

### Task 1: Persist Diadoc connections and document links

**Files:**
- Modify: `src/database/prisma/schema.prisma`
- Create: `src/database/prisma/migrations/20261201190000_add_diadoc_integration/migration.sql`
- Create: `src/database/prisma/diadoc-schema.test.ts`

**Interfaces:**
- Produces: Prisma models `DiadocIntegration` and `DiadocDocumentLink`, enums `DiadocEnvironment` and `DiadocDocumentStatus`, plus relations from `Company`, `Rental`, `ClientDocument`, and `ClientDocumentVersion`.

- [ ] **Step 1: Write the failing schema test**

Assert the schema contains encrypted credential columns and does not contain plaintext `apiKey`, `accessToken`, or `clientSecret` columns:

```ts
expect(schema).toMatch(/model DiadocIntegration[\s\S]*apiKeyEncrypted\s+String/);
expect(schema).toMatch(/model DiadocIntegration[\s\S]*accessTokenEncrypted\s+String/);
expect(schema).not.toMatch(/\n\s+accessToken\s+String/);
expect(schema).toMatch(/@@unique\(\[companyId, clientDocumentVersionId\]\)/);
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/database/prisma/diadoc-schema.test.ts`

Expected: FAIL because the models do not exist.

- [ ] **Step 3: Add the minimal Prisma schema and SQL migration**

Use these domain values:

```prisma
enum DiadocEnvironment {
  TEST
  PRODUCTION
}

enum DiadocDocumentStatus {
  DRAFT
  WAITING_FOR_SIGNATURE
  SIGNED
  DECLINED
  CLARIFICATION_REQUESTED
  ANNULLED
  SYNC_ERROR
}
```

`DiadocIntegration` is keyed by `companyId` and stores `environment`, `boxId`, `apiKeyEncrypted`, `accessTokenEncrypted`, `enabled`, `verifiedAt`, `lastSuccessAt`, `lastErrorCode`, and `eventCursor`. `DiadocDocumentLink` stores the tenant/rental/document-version foreign keys, Diadoc `messageId` and `entityId`, normalized status, timestamps, and a unique `[companyId, clientDocumentVersionId]` key.

- [ ] **Step 4: Validate schema and test GREEN**

Run: `npx prisma format && npx prisma validate && npx vitest run src/database/prisma/diadoc-schema.test.ts`

Expected: schema valid and test PASS.

- [ ] **Step 5: Commit**

```bash
git add src/database/prisma/schema.prisma src/database/prisma/migrations/20261201190000_add_diadoc_integration/migration.sql src/database/prisma/diadoc-schema.test.ts
git commit -m "feat(diadoc): store integrations and document links"
```

### Task 2: Implement the typed Diadoc HTTP client

**Files:**
- Create: `src/modules/diadoc/client.ts`
- Create: `src/modules/diadoc/client.test.ts`
- Create: `src/modules/diadoc/types.ts`

**Interfaces:**
- Produces: `createDiadocClient(options: DiadocClientOptions): DiadocClient`.
- Produces: `getBox(boxId)`, `createDraft(input)`, `getDocflow(input)`, and `getNewEvents(input)` methods.
- Produces: `DiadocApiError` with safe `code`, `status`, and user-safe `message`; raw response bodies are never retained.

- [ ] **Step 1: Write failing client tests**

Cover exact base URLs, `Authorization: Bearer`, URL encoding, a 10-second abort timeout, JSON response validation, and safe mapping of `401`, `402`, `403`, `404`, `429`, and `5xx` without response-body leakage. Cover draft creation with:

```ts
{
  FromBoxId: input.fromBoxId,
  IsDraft: true,
  DocumentAttachments: [{
    SignedContent: { Content: input.content.toString('base64') },
    TypeNamedId: 'Nonformalized',
    Metadata: [{ Key: 'FileName', Value: input.fileName }],
  }],
}
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/diadoc/client.test.ts`

Expected: FAIL because `client.ts` does not exist.

- [ ] **Step 3: Implement the client with injected fetch**

`createDiadocClient` accepts `{ environment, accessToken, fetchImpl?, timeoutMs? }`; every method uses `Accept: application/json`, every mutation uses JSON content type, and `createDraft` supplies an operation id so retries are idempotent.

- [ ] **Step 4: Run tests GREEN**

Run: `npx vitest run src/modules/diadoc/client.test.ts`

Expected: PASS with no network access.

- [ ] **Step 5: Commit**

```bash
git add src/modules/diadoc/client.ts src/modules/diadoc/client.test.ts src/modules/diadoc/types.ts
git commit -m "feat(diadoc): add typed API client"
```

### Task 3: Add secure connection queries and actions

**Files:**
- Create: `src/modules/diadoc/server/config.ts`
- Create: `src/modules/diadoc/server/config.test.ts`
- Create: `src/modules/diadoc/server/actions.ts`
- Create: `src/modules/diadoc/server/actions.test.ts`
- Modify: `src/modules/company-automation/server/queries.ts`
- Modify: `src/modules/company-automation/server/queries.test.ts`
- Modify: `src/modules/company-automation/server/actions.ts`
- Modify: `src/modules/company-automation/server/actions.test.ts`

**Interfaces:**
- Produces: `DiadocSettingsDto` containing only `environment`, `boxId`, `hasApiKey`, `hasAccessToken`, `enabled`, `verifiedAt`, `lastSuccessAt`, and `lastErrorCode`.
- Produces: `verifyDiadocSettingsAction`, `saveDiadocSettingsAction`, and `deleteDiadocSettingsAction`.
- Updates: `setCompanyModuleAction` may toggle `DIADOC` only when verified credentials exist.

- [ ] **Step 1: Write failing validation and secret-leak tests**

Test `TEST | PRODUCTION`, a non-empty box id, new secrets between 8 and 4096 characters, blank fields preserving existing encrypted values, and DTO serialization that does not contain ciphertext or plaintext secrets.

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/diadoc/server/config.test.ts src/modules/diadoc/server/actions.test.ts src/modules/company-automation/server/queries.test.ts src/modules/company-automation/server/actions.test.ts`

Expected: FAIL because Diadoc is still returned as a permanently disabled module.

- [ ] **Step 3: Implement secure configuration**

Use `CLIENT_DATA_ENCRYPTION_KEY` with `encryptField`/`decryptField`. `verifyDiadocSettingsAction` verifies raw submitted credentials without persistence. `saveDiadocSettingsAction` verifies again before upsert, stores encrypted values, clears errors, sets `verifiedAt`, and audits only `{ environment, boxId, credentialsReplaced }`. Deletion removes the connection and its external links in one transaction after authorization.

- [ ] **Step 4: Enable the module only after verification**

`getCompanyModuleCards` returns Diadoc as configurable, `canToggle` only when `verifiedAt` is set, and includes the secret-free settings DTO. `setCompanyModuleAction` updates `DiadocIntegration.enabled`; it returns «Сначала проверьте настройки Диадока.» when the connection is absent or unverified.

- [ ] **Step 5: Run tests GREEN**

Run the four test files from Step 2.

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/diadoc/server src/modules/company-automation/server
git commit -m "feat(diadoc): manage encrypted connection settings"
```

### Task 4: Add the shared settings gear and Diadoc drawer

**Files:**
- Modify: `src/modules/company-automation/types.ts`
- Modify: `src/modules/company-automation/modules.ts`
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.tsx`
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`
- Create: `src/modules/diadoc/components/DiadocSettingsDrawer.tsx`
- Create: `src/modules/diadoc/components/DiadocSettingsDrawer.test.tsx`

**Interfaces:**
- Adds: `settingsKind?: 'DIADOC'` and `diadocSettings?: DiadocSettingsDto` to module card data.
- Adds: `onOpenSettings(item)` to `CompanyModuleCard`.
- Consumes: the three Server Actions from Task 3.

- [ ] **Step 1: Write failing component tests**

Assert only configurable fixtures render a gear button, its accessible name is `Настройки: Контур.Диадок`, clicking the card does not open a dialog, and clicking the gear opens a `Drawer` containing «Контур», «API Key», «Токен доступа», and `boxId`. Assert saved secrets render «Сохранён», not a value.

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/diadoc/components/DiadocSettingsDrawer.test.tsx`

Expected: FAIL because the gear and drawer do not exist.

- [ ] **Step 3: Implement the shared gear**

Use `FiSettings` and the existing `IconButton`/tooltip conventions. Do not make the article clickable. Render the gear only when `settingsKind` exists.

- [ ] **Step 4: Implement the drawer form**

Use the shared `Drawer`, inputs with `autoComplete="off"`, masked secret fields, pending labels, and existing toast provider. «Проверить подключение» calls verification; «Сохранить» repeats verification inside the save action; «Отключить и удалить доступы» requires an inline confirmation.

- [ ] **Step 5: Run tests GREEN**

Run the two test files from Step 2.

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/company-automation src/modules/diadoc/components
git commit -m "feat(diadoc): add module settings drawer"
```

### Task 5: Create idempotent rental-document drafts

**Files:**
- Create: `src/modules/diadoc/server/documents.ts`
- Create: `src/modules/diadoc/server/documents.test.ts`
- Create: `src/modules/diadoc/server/document-actions.ts`
- Create: `src/modules/diadoc/server/document-actions.test.ts`
- Modify: `src/modules/rentals/components/RentalDetailPanel.tsx`
- Modify: `src/modules/rentals/components/RentalDetailPanel.test.tsx`
- Modify: rental-detail query file that supplies `RentalDetailPanel` documents, located by `rg "<RentalDetailPanel" src/app src/modules` before editing.

**Interfaces:**
- Produces: `createRentalDocumentDraft(input, dependencies)` returning a secret-free link DTO.
- Produces: `createDiadocDraftAction(previousState, formData)`.
- Extends each rental document item with `clientDocumentVersionId` and optional Diadoc link status.

- [ ] **Step 1: Write failing service tests**

Test tenant ownership, enabled verified integration, `scanVerdict === 'CLEAN'`, PDF/DOCX MIME allowlist, private storage lookup, draft body, persisted IDs, safe audit, and idempotent reuse of an existing `[companyId, clientDocumentVersionId]` link.

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/diadoc/server/documents.test.ts src/modules/diadoc/server/document-actions.test.ts`

Expected: FAIL because the service does not exist.

- [ ] **Step 3: Implement the service and action**

Read credentials only on the server, decrypt immediately before creating the client, convert the private stream to a bounded buffer, create a recipient-less draft with `IsDraft: true`, select the first document attachment entity from the response, and persist the message/entity IDs. Never retry by creating a second local link.

- [ ] **Step 4: Add the rental UI action**

For each ready PDF/DOCX show «Создать черновик в Диадоке» only when the module is enabled. Show the normalized status instead when a link exists. Success and safe failure use the existing toast system and refresh the page.

- [ ] **Step 5: Run service and UI tests GREEN**

Run the four affected test files.

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/diadoc/server src/modules/rentals
git commit -m "feat(diadoc): create rental document drafts"
```

### Task 6: Synchronize statuses and event cursor

**Files:**
- Create: `src/modules/diadoc/server/status.ts`
- Create: `src/modules/diadoc/server/status.test.ts`
- Create: `src/modules/diadoc/server/sync.ts`
- Create: `src/modules/diadoc/server/sync.test.ts`
- Modify: `src/modules/diadoc/server/document-actions.ts`
- Modify: `src/modules/rentals/components/RentalDetailPanel.tsx`
- Modify: `src/modules/rentals/components/RentalDetailPanel.test.tsx`

**Interfaces:**
- Produces: `mapDiadocStatus(document): DiadocDocumentStatus`.
- Produces: `syncDiadocCompany(companyId, dependencies)` that reads V8 events using `afterIndexKey` and advances the cursor only after every event on the page is processed.
- Produces: `refreshDiadocDocumentAction(previousState, formData)` for manual refresh.

- [ ] **Step 1: Write failing mapping and cursor tests**

Cover draft, waiting signature, finished signed, decline, clarification, annulment, and unknown error. Assert a failed event leaves `eventCursor` unchanged; successful processing saves the last `IndexKey`.

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/diadoc/server/status.test.ts src/modules/diadoc/server/sync.test.ts`

Expected: FAIL because status sync does not exist.

- [ ] **Step 3: Implement mapping and synchronization**

Use `GetNewEvents (V8)` with `messageType=Draft,Letter`, `documentDirection=Outbound`, ascending order, and a bounded page size. For known linked documents call docflow lookup and update status/sync time. Sanitize all API errors to `lastErrorCode`.

- [ ] **Step 4: Add manual refresh UI**

Each linked document gets an «Обновить статус» action with pending feedback and toast. The action re-authorizes company/rental ownership before the API call.

- [ ] **Step 5: Run tests GREEN**

Run the four affected status/action/UI test files.

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/diadoc src/modules/rentals/components
git commit -m "feat(diadoc): synchronize document statuses"
```

### Task 7: Verify the complete integration

**Files:**
- Modify: `docs/PROJECT_GUIDE.md`
- Modify: `.env.example`

**Interfaces:**
- Documents: connection flow, required `CLIENT_DATA_ENCRYPTION_KEY`, and the fact that Supa Pro stores a client secret/access token but signing remains in Diadoc.

- [ ] **Step 1: Add focused documentation**

Document the gear entry point, encrypted credentials, staging and production endpoints, and the key handoff procedure without placing real credentials in the repository.

- [ ] **Step 2: Run focused tests**

Run: `npx vitest run src/modules/diadoc src/modules/company-automation src/modules/rentals/components/RentalDetailPanel.test.tsx src/database/prisma/diadoc-schema.test.ts`

Expected: all selected tests PASS.

- [ ] **Step 3: Run repository verification**

Run in order:

```bash
npx prisma format
npx prisma validate
npm run typecheck
npm run lint
npm run build
git diff --check
```

Expected: every command exits `0`; the build may retain the already documented unrelated NFT trace warning but must complete successfully.

- [ ] **Step 4: Review secret boundaries**

Run:

```bash
rg -n "apiKeyEncrypted|accessTokenEncrypted" src/modules/diadoc src/modules/company-automation
```

Expected: encrypted values appear only in server persistence/decryption code and tests, never in components or public DTOs.

- [ ] **Step 5: Commit documentation**

```bash
git add docs/PROJECT_GUIDE.md .env.example
git commit -m "docs(diadoc): document integration operations"
```
