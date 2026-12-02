# Rental Counterparty Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Поддержать договоры с физическими и юридическими лицами, сохранение распознанных документов с камеры, процентную скидку, структурированные территории и водителей, восстановить реквизиты компании и установить фон тёмной темы `#2a2a2f`.

**Architecture:** Существующая физическая карточка `Client` остаётся обязательным контактным лицом аренды. Для юридического контрагента добавляется отдельный справочник `LegalEntity`, ссылка и данные представителя в `Rental`, а подтверждённый договор получает неизменяемый snapshot. UI мастера передаёт тип контрагента, проценты, коды регионов и JSON водителей; сервер повторно валидирует и нормализует значения.

**Tech Stack:** Next.js текущей установленной версии, React, TypeScript, Prisma/PostgreSQL, Vitest/Testing Library, Tailwind CSS, Web MediaDevices API, существующий OCR-конвейер СУПА ПРО.

## Global Constraints

- Новое публичное название продукта — только **Supa Pro** или **СУПА ПРО**.
- Базовый фон тёмной темы — сплошной `#2a2a2f`; без градиентов и фоновых изображений.
- Скидка — целое число от 0 до 20 процентов и применяется до залога.
- Дополнительные услуги не вводятся и не попадают в новые договоры; старые значения только читаются.
- Существующие подписанные договоры и их snapshots не изменяются.
- Каждое изменение поведения выполняется через RED → GREEN → REFACTOR.
- Перед изменением Next.js-кода прочитать релевантные документы из `node_modules/next/dist/docs/`.
- Не изменять уже находящиеся в рабочем дереве несвязанные файлы toast, fines и пользовательские стили.

---

### Task 1: Восстановление карточки компании и защита рабочих данных

**Files:**
- Modify: `src/modules/profile/company-card-actions.ts`
- Modify: `src/modules/profile/company-card-actions.test.ts`
- Modify: `src/database/prisma/seed.ts`
- Modify: `src/database/prisma/fleet-seed.test.ts`
- Create: `scripts/repair-production-company-card.sql`

**Interfaces:**
- Produces: `updateCompanyCardAction` с точным кодом ошибки и аудитом реального diff.
- Produces: сид, который обновляет реквизиты только при `isDemo = true` и `slug = 'pilot-demo'`.

- [ ] **Step 1: Написать падающие тесты защиты**

```ts
it('does not overwrite a non-demo company', async () => {
  const company = { id: 'real', slug: 'pilot-demo', isDemo: false };
  await seedFleet(fakeDatabase(company), 'admin', []);
  expect(fakeDatabase(company).companyUpdates).toEqual([]);
});

it('returns a precondition error when the company row is not updated', async () => {
  const result = await updateCompanyCardActionWith(dependencies({ updateCount: 0 }), formData());
  expect(result).toMatchObject({ status: 'error', code: 'COMPANY_CONFLICT' });
});
```

- [ ] **Step 2: Запустить RED**

Run: `npx vitest run src/modules/profile/company-card-actions.test.ts src/database/prisma/fleet-seed.test.ts`

Expected: FAIL — отсутствует внедряемое действие и сид всё ещё допускает обновление исторической записи по slug.

- [ ] **Step 3: Выделить тестируемое действие и усилить guard сида**

```ts
export function updateCompanyCardActionWith(dependencies: CompanyCardDependencies) {
  return async (_previous: CompanyCardActionState, formData: FormData) => {
    // parse → access → scoped transaction → audit exact changed fields
  };
}
```

В `seedFleet` существующая компания с `isDemo !== true` не получает ни одного изменения реквизитов или флага.

- [ ] **Step 4: Добавить одноразовый repair SQL**

SQL обновляет только строку с ожидаемыми `id`, `inn` и `name`, записывает подтверждённые владельцем реквизиты, проверяет `ROW_COUNT = 1` и не содержит паролей или API-ключей.

- [ ] **Step 5: Запустить GREEN и зафиксировать**

Run: `npx vitest run src/modules/profile/company-card-actions.test.ts src/database/prisma/fleet-seed.test.ts`

Expected: PASS.

Commit: `fix(profile): protect and restore company card`

---

### Task 2: Схема юридических контрагентов

**Files:**
- Modify: `src/database/prisma/schema.prisma`
- Create: `src/database/prisma/migrations/20261202130000_add_legal_rental_counterparties/migration.sql`
- Create: `src/modules/legal-entities/domain.ts`
- Create: `src/modules/legal-entities/domain.test.ts`
- Create: `src/modules/legal-entities/server/actions.ts`
- Create: `src/modules/legal-entities/server/actions.test.ts`

**Interfaces:**
- Produces: `LegalEntityInput`, `parseLegalEntityInput(formData)`.
- Produces: `RentalCounterpartyType = 'INDIVIDUAL' | 'LEGAL_ENTITY'`.
- Produces: `upsertLegalEntityAction` с tenant-проверкой.

- [ ] **Step 1: Написать RED для реквизитов**

```ts
it('requires Russian legal entity identifiers and bank details', () => {
  const result = parseLegalEntityInput(form({ inn: '7725004735', kpp: '772501001' }));
  expect(result).toMatchObject({ ok: false });
});

it('accepts a complete legal entity', () => {
  expect(parseLegalEntityInput(completeLegalEntityForm())).toMatchObject({ ok: true });
});
```

- [ ] **Step 2: Запустить RED**

Run: `npx vitest run src/modules/legal-entities/domain.test.ts`

Expected: FAIL — модуль отсутствует.

- [ ] **Step 3: Добавить модели и миграцию**

```prisma
enum RentalCounterpartyType { INDIVIDUAL LEGAL_ENTITY }
enum RepresentativeAuthorityType { CHARTER POWER_OF_ATTORNEY }

model LegalEntity {
  id                    String   @id @default(cuid())
  companyId             String
  fullName              String
  shortName             String?
  inn                   String
  kpp                   String?
  ogrn                  String
  legalAddress          String
  actualAddress         String?
  phone                 String?
  email                 String?
  bankName              String?
  settlementAccount     String?
  bik                   String?
  correspondentAccount String?
  archivedAt            DateTime?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
  @@unique([companyId, inn])
}
```

В `Rental` добавить тип, nullable `legalEntityId` и поля представителя; `clientId` остаётся контактным физическим лицом.

- [ ] **Step 4: Реализовать парсер и tenant-scoped action**

ИНН принимает 10 цифр, КПП 9 цифр, ОГРН 13 цифр; счета — 20 цифр, БИК — 9. Доверенность требует номер и дату, устав очищает эти поля.

- [ ] **Step 5: Запустить Prisma-проверки и тесты**

Run: `npx prisma format && npx prisma validate && npx vitest run src/modules/legal-entities/domain.test.ts src/modules/legal-entities/server/actions.test.ts`

Expected: PASS.

Commit: `feat(rentals): add legal counterparties`

---

### Task 3: Первый шаг мастера — физическое или юридическое лицо

**Files:**
- Modify: `src/modules/rentals/constructor/domain/types.ts`
- Modify: `src/modules/rentals/constructor/domain/flow.ts`
- Modify: `src/modules/rentals/constructor/components/RentalConstructor.tsx`
- Create: `src/modules/rentals/constructor/components/CounterpartySection.tsx`
- Create: `src/modules/rentals/constructor/components/LegalEntityForm.tsx`
- Modify: `src/modules/rentals/constructor/server/bootstrap.ts`
- Modify: `src/modules/rentals/constructor/server/actions-core.ts`
- Modify: `src/modules/rentals/constructor/server/actions.ts`
- Modify: `src/modules/rentals/constructor/components/RentalConstructor.test.tsx`

**Interfaces:**
- Consumes: `LegalEntityInput`, `RentalCounterpartyType` из Task 2.
- Produces: `RentalConstructorState.counterpartyType`, `legalEntityId` и поля представителя.

- [ ] **Step 1: Написать RED для переключателя и условных полей**

```tsx
fireEvent.click(screen.getByRole('radio', { name: 'Юридическое лицо' }));
expect(screen.getByLabelText('ИНН организации')).toBeTruthy();
expect(screen.getByLabelText('ФИО представителя')).toBeTruthy();
expect(screen.getByLabelText('Основание полномочий')).toBeTruthy();
```

- [ ] **Step 2: Запустить RED**

Run: `npx vitest run src/modules/rentals/constructor/components/RentalConstructor.test.tsx`

Expected: FAIL — переключатель отсутствует.

- [ ] **Step 3: Реализовать UI и восстановление черновика**

Первый раздел становится «Сторона договора». Для юрлица доступны поиск существующей организации, создание новой и представитель. При смене типа показывается подтверждение очистки несовместимых полей.

- [ ] **Step 4: Передать поля в autosave/finalize**

`draftFormData` отправляет `counterpartyType`, `legalEntityId`, `representativeName`, `representativePosition`, `representativeAuthorityType`, номер и дату доверенности. Сервер проверяет принадлежность организации текущей компании.

- [ ] **Step 5: Запустить GREEN**

Run: `npx vitest run src/modules/rentals/constructor/components/RentalConstructor.test.tsx src/modules/rentals/constructor/server/actions-core.test.ts`

Expected: PASS.

Commit: `feat(rentals): select contract counterparty`

---

### Task 4: Камера, рамка и сохранение OCR

**Files:**
- Create: `src/modules/clients/components/DocumentCameraCapture.tsx`
- Create: `src/modules/clients/components/DocumentCameraCapture.test.tsx`
- Modify: `src/modules/clients/components/ClientDocumentAutofillDialog.tsx`
- Modify: `src/modules/clients/components/ClientDocumentAutofillDialog.test.tsx`
- Modify: `src/modules/rentals/constructor/components/DocumentsSection.tsx`
- Modify: `src/modules/clients/actions.ts`
- Modify: `src/modules/clients/actions.test.ts`
- Modify: `src/modules/rentals/constructor/server/bootstrap.ts`

**Interfaces:**
- Produces: `DocumentCameraCapture({ kind, onCapture, onCancel })`.
- Consumes: `applyClientOcrReviewAction` и существующий OCR parser.

- [ ] **Step 1: Написать RED камеры**

```tsx
expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
  video: { facingMode: { ideal: 'environment' } },
  audio: false,
});
expect(screen.getByTestId('passport-main-frame')).toBeTruthy();
```

- [ ] **Step 2: Написать RED сохранения OCR**

После `onApply` ожидается вызов `applyClientOcrReviewAction`, обновление полей и последующая загрузка подтверждённых файлов. Текущий код должен упасть, потому что `DocumentsSection.applyAutofill` игнорирует `_fields`.

- [ ] **Step 3: Реализовать захват**

Открывать stream только при открытом диалоге, останавливать все tracks при закрытии/unmount, рисовать кадр в canvas, возвращать JPEG File. Для каждого типа документа использовать собственное соотношение рамки.

- [ ] **Step 4: Реализовать редактируемое подтверждение и сохранение**

Диалог показывает распознанные ФИО, дату рождения, паспорт, регистрацию, права и даты. Пользователь редактирует значения; action обновляет только эти поля, не очищая существующие телефон/email/адрес при отсутствующем OCR-значении.

- [ ] **Step 5: Запустить GREEN**

Run: `npx vitest run src/modules/clients/components/DocumentCameraCapture.test.tsx src/modules/clients/components/ClientDocumentAutofillDialog.test.tsx src/modules/clients/actions.test.ts`

Expected: PASS.

Commit: `feat(clients): capture and save document ocr`

---

### Task 5: Процентная скидка и удаление дополнительных услуг

**Files:**
- Modify: `src/modules/rentals/domain/types.ts`
- Modify: `src/modules/rentals/domain/calculate-rental.ts`
- Modify: `src/modules/rentals/domain/calculate-rental.test.ts`
- Modify: `src/modules/rentals/constructor/domain/types.ts`
- Modify: `src/modules/rentals/constructor/components/TermsSection.tsx`
- Modify: `src/modules/rentals/edit/components/RentalTermsEditor.tsx`
- Modify: `src/modules/rentals/server/actions.ts`
- Modify: `src/modules/rentals/server/actions.test.ts`

**Interfaces:**
- Produces: `calculateDiscountMinor(baseMinor, discountPercent): number`.
- Produces: новые договоры с `servicesMinor = 0`.

- [ ] **Step 1: Написать RED расчёта**

```ts
expect(calculateDiscountMinor(300_000, 20)).toBe(60_000);
expect(() => calculateDiscountMinor(300_000, 21)).toThrow('от 0 до 20');
```

- [ ] **Step 2: Запустить RED**

Run: `npx vitest run src/modules/rentals/domain/calculate-rental.test.ts`

Expected: FAIL — функция отсутствует.

- [ ] **Step 3: Реализовать расчёт и UI**

Поле «Скидка, %» имеет `min=0`, `max=20`, `step=1`. Денежная скидка вычисляется от `billableDays * dailyRateMinor`. Поле услуг удаляется из конструктора и редактора, а action принудительно задаёт ноль для нового договора.

- [ ] **Step 4: Запустить GREEN и регрессии**

Run: `npx vitest run src/modules/rentals/domain/calculate-rental.test.ts src/modules/rentals/server/actions.test.ts src/modules/rentals/constructor/components/RentalConstructor.test.tsx`

Expected: PASS.

Commit: `feat(rentals): use percentage discounts`

---

### Task 6: Выбор территории и структурированные водители

**Files:**
- Create: `src/modules/rentals/constructor/components/TerritoryRegionPicker.tsx`
- Create: `src/modules/rentals/constructor/components/TerritoryRegionPicker.test.tsx`
- Create: `src/modules/rentals/constructor/components/AllowedDriversEditor.tsx`
- Create: `src/modules/rentals/constructor/components/AllowedDriversEditor.test.tsx`
- Modify: `src/modules/rentals/constructor/components/TermsSection.tsx`
- Modify: `src/modules/rentals/constructor/components/HandoverSection.tsx`
- Modify: `src/modules/rentals/constructor/domain/types.ts`
- Modify: `src/modules/rentals/constructor/server/bootstrap.ts`
- Modify: `src/modules/rentals/server/actions.ts`
- Modify: `src/modules/rentals/server/confirm-rental.ts`

**Interfaces:**
- Produces: `AllowedDriverInput = { fullName: string; licenseSeries: string; licenseNumber: string }`.
- Produces: `territoryRegionCodes: string[]` и нормализованный текст территории.

- [ ] **Step 1: Написать RED компонентов**

```tsx
fireEvent.change(screen.getByLabelText('Серия прав'), { target: { value: '9910' } });
fireEvent.change(screen.getByLabelText('Номер прав'), { target: { value: '123456' } });
expect(screen.queryByText('Серия должна содержать 4 цифры')).toBeNull();
```

Проверить быстрый выбор Москвы и Московской области и множественный поиск регионов.

- [ ] **Step 2: Запустить RED**

Run: `npx vitest run src/modules/rentals/constructor/components/AllowedDriversEditor.test.tsx src/modules/rentals/constructor/components/TerritoryRegionPicker.test.tsx`

Expected: FAIL — компоненты отсутствуют.

- [ ] **Step 3: Реализовать компоненты**

Водители передаются как JSON и валидируются повторно на сервере. Территории загружаются из `RussianRegion`; готовые наборы только выбирают коды, а не сохраняют произвольный текст.

- [ ] **Step 4: Убрать дубли адресов из выдачи**

`HandoverSection` содержит только одометр, топливо, водителей, состояние и платежи. `pickupAddress` и `returnAddress` остаются в `TermsSection`.

- [ ] **Step 5: Сохранять `RentalDriver` snapshots**

При подтверждении транзакционно заменить строки текущего черновика на валидированный список с `sortOrder`; не менять водителей уже подтверждённого договора вне отдельного аудируемого сценария.

- [ ] **Step 6: Запустить GREEN**

Run: `npx vitest run src/modules/rentals/constructor/components/AllowedDriversEditor.test.tsx src/modules/rentals/constructor/components/TerritoryRegionPicker.test.tsx src/modules/rentals/server/confirm-rental.test.ts`

Expected: PASS.

Commit: `feat(rentals): structure territory and drivers`

---

### Task 7: Snapshots и документы для двух типов контрагента

**Files:**
- Modify: `src/modules/rentals/domain/build-snapshot.ts`
- Modify: `src/modules/rentals/domain/build-snapshot.test.ts`
- Modify: `src/modules/rentals/documents/docx/approved-template.ts`
- Modify: `src/modules/rentals/documents/docx/generate-docx.test.ts`
- Modify: `src/modules/rentals/documents/docx/sections/terms.ts`
- Modify: `src/modules/rentals/components/rental-detail-presentation.ts`

**Interfaces:**
- Consumes: LegalEntity и представитель из Tasks 2–3, водителей из Task 6.
- Produces: `snapshot.counterparty` discriminated union.

- [ ] **Step 1: Написать RED двух snapshots**

```ts
expect(individual.counterparty.type).toBe('INDIVIDUAL');
expect(legal.counterparty).toMatchObject({
  type: 'LEGAL_ENTITY',
  legalEntity: { inn: '7725004735' },
  representative: { authorityType: 'CHARTER' },
});
```

- [ ] **Step 2: Запустить RED**

Run: `npx vitest run src/modules/rentals/domain/build-snapshot.test.ts src/modules/rentals/documents/docx/generate-docx.test.ts`

Expected: FAIL — snapshot содержит только физического клиента.

- [ ] **Step 3: Реализовать discriminated snapshot и DOCX**

Физлицо сохраняет текущий блок. Юрлицо выводит организацию, реквизиты и формулировку полномочий представителя. Таблица допущенных водителей содержит ФИО и серию/номер прав. Новые документы не содержат строку «Дополнительные услуги».

- [ ] **Step 4: Запустить GREEN**

Run: `npx vitest run src/modules/rentals/domain/build-snapshot.test.ts src/modules/rentals/documents/docx/generate-docx.test.ts src/modules/rentals/components/rental-detail-presentation.test.ts`

Expected: PASS.

Commit: `feat(rentals): generate legal entity contracts`

---

### Task 8: Фон тёмной темы

**Files:**
- Modify: `src/app/graphite.css`
- Modify: `src/app/globals.css`
- Create: `src/theme/dark-theme-background.test.ts`

**Interfaces:**
- Produces: единый токен `--app-bg: #2a2a2f` для graphite dark theme.

- [ ] **Step 1: Написать RED токена**

```ts
expect(graphiteCss).toMatch(
  /:root\[data-interface='graphite'\]\[data-theme='dark'\][\s\S]*--app-bg:\s*#2a2a2f/,
);
```

- [ ] **Step 2: Запустить RED**

Run: `npx vitest run src/theme/dark-theme-background.test.ts`

Expected: FAIL — текущий `--app-bg` имеет другое значение.

- [ ] **Step 3: Изменить только общий dark token**

Не добавлять локальные фоновые классы и не менять светлую тему. Сохранить контраст surface/elevated относительно нового canvas.

- [ ] **Step 4: Запустить GREEN**

Run: `npx vitest run src/theme/dark-theme-background.test.ts`

Expected: PASS.

Commit: `style(theme): set graphite dark background`

---

### Task 9: Полная проверка, миграция и выпуск

**Files:**
- Modify only if failures require scoped fixes in files from Tasks 1–8.

**Interfaces:**
- Produces: проверенный production build и безопасную последовательность миграции.

- [ ] **Step 1: Запустить целевые тесты**

Run: `npm run test:unit`

Expected: PASS.

- [ ] **Step 2: Проверить типы, формат и миграции**

Run: `npm run typecheck && npm run lint && git diff --check && npx prisma validate && npm run build`

Expected: все команды завершаются с кодом 0.

- [ ] **Step 3: Проверить мастер в браузере**

Проверить физлицо, юрлицо с уставом, юрлицо с доверенностью, камеру, отказ камеры, скидку 20%, несколько регионов, двух водителей и отсутствие дублей адресов.

- [ ] **Step 4: Выпустить миграцию до приложения**

Сделать резервную копию БД, применить Prisma migration, развернуть приложение и выполнить repair SQL только после проверки precondition.

- [ ] **Step 5: Проверить production данные**

Read-only запросом сверить рабочую компанию, создать и удалить тестовый черновик физлица и юрлица, скачать документы и проверить фон dark mode.

- [ ] **Step 6: Финальный commit при необходимости**

Commit: `chore: verify rental counterparty release`
