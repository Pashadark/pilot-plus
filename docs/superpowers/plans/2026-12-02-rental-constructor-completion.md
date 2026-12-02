# Rental Constructor Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Завершить конструктор аренды Supa Pro: правильный порядок физлицо/юрлицо, сканирование при создании клиента, быстрый и честный OCR с таймером, поиск территории, устойчивая выдача и мгновенный белый договор.

**Architecture:** Состояние `RentalConstructor` остаётся единственным источником данных мастера. Шаг 1 отвечает только за тип стороны, шаг 2 — за конкретного контрагента. OCR отделяет качество кадра от полноты документа, локальный `buildContractPreview` питает живую белую страницу, а точный PDF остаётся вторичным результатом серверного автосохранения.

**Tech Stack:** React 19, TypeScript, Next.js 16.2.10, Tailwind CSS, Vitest, Testing Library, Sharp, Tesseract CLI.

## Global Constraints

- Использовать только Supa Pro/СУПА ПРО и утверждённый дескриптор продукта.
- Не менять и не перерисовывать логотип.
- Сохранить tenant scope, защиту документов, антивирусную проверку и идемпотентность платежей.
- Не трогать посторонние пользовательские изменения в рабочем дереве.
- Любое изменение поведения начинается с падающего теста.

---

### Task 1: Разделить тип стороны и конкретного контрагента

**Files:**
- Modify: `src/modules/rentals/constructor/components/GeneralSection.tsx`
- Modify: `src/modules/rentals/constructor/components/ClientSection.tsx`
- Modify: `src/modules/rentals/constructor/components/RentalConstructor.tsx`
- Modify: `src/modules/rentals/constructor/domain/flow.ts`
- Test: `src/modules/rentals/constructor/components/RentalConstructor.test.tsx`
- Test: `src/modules/rentals/constructor/domain/flow.test.ts`

**Interfaces:**
- Consumes: `RentalConstructorState.counterpartyType`, `legalEntity`, `clientId`.
- Produces: `ClientSection` с параметрами `counterpartyType`, `legalEntity`, `onLegalEntityChange` и существующим выбором физлица.

- [ ] **Step 1: Write failing flow and component tests**

Проверить, что `GeneralSection` не показывает ФИО, `validateSection(state, 'general')` требует только тип стороны, а юридические реквизиты валидируются в `client`.

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/rentals/constructor/domain/flow.test.ts src/modules/rentals/constructor/components/RentalConstructor.test.tsx`

Expected: FAIL по старой ответственности шага 1 и ФИО в первом экране.

- [ ] **Step 3: Move legal fields to step 2**

`GeneralSection` оставляет только две карточки типа. `ClientSection` показывает поиск физлица для `INDIVIDUAL` и форму `RentalLegalEntityDetails` для `LEGAL_ENTITY`; имена `representativeAuthority` и `representativeAuthorityDetails` остаются едиными от формы до server action.

- [ ] **Step 4: Run tests and commit**

Run: `npx vitest run src/modules/rentals/constructor/domain/flow.test.ts src/modules/rentals/constructor/components/RentalConstructor.test.tsx`

Commit: `fix(rentals): separate counterparty type from client details`

### Task 2: Сделать OCR честным, быстрым и измеримым

**Files:**
- Modify: `src/modules/clients/components/document-camera-quality.ts`
- Modify: `src/modules/clients/components/DocumentCameraCapture.tsx`
- Modify: `src/modules/clients/client-ocr-image.ts`
- Modify: `src/app/(protected)/clients/document-ocr/route.ts`
- Test: `src/modules/clients/components/DocumentCameraCapture.test.tsx`
- Test: `src/modules/clients/client-ocr-image.test.ts`
- Test: `src/app/(protected)/clients/document-ocr/route.test.ts`

**Interfaces:**
- Produces: `scanElapsedSeconds: number`, визуальный статус `reading | ready`, полный обязательный набор полей как единственное условие зелёной рамки.

- [ ] **Step 1: Write failing scanner tests**

Проверить: частичный OCR оставляет рамку красной; полный набор делает её зелёной; `data-ocr-highlight` не содержит класса `border`; справа меняется «Время сканирования: 0,0 с»; итоговое время фиксируется после успеха.

- [ ] **Step 2: Write failing preprocessing test**

Для live-кадра шириной 960 px ожидать выход не шире 960 px, а не апскейл до 1800 px.

- [ ] **Step 3: Run tests and verify RED**

Run: `npx vitest run src/modules/clients/components/DocumentCameraCapture.test.tsx src/modules/clients/client-ocr-image.test.ts src/app/(protected)/clients/document-ocr/route.test.ts`

- [ ] **Step 4: Implement recognition completeness and timer**

Хранить объединённые поля в ref. Вычислять `recognitionComplete` по `liveOcrFields[documentKind]`. До полноты использовать красную рамку и «Читаем документ…»; после полноты — зелёную и автофиксацию времени. Полосы оставить только с `bg-emerald-300/25` без border/shadow.

- [ ] **Step 5: Remove live upscaling**

Добавить отдельный путь `createClientOcrPreviewImage`, который использует `resize({ width: 960, withoutEnlargement: true })`; полный OCR сохраняет 1800 px и дополнительные числовые зоны.

- [ ] **Step 6: Run tests and commit**

Commit: `fix(clients): make live document recognition honest and faster`

### Task 3: Добавить сканирование паспорта при создании физлица

**Files:**
- Modify: `src/modules/rentals/constructor/components/ClientSection.tsx`
- Modify: `src/modules/rentals/constructor/server/actions.ts`
- Test: `src/modules/rentals/constructor/components/ClientSection.test.tsx`
- Test: `src/modules/rentals/constructor/server/actions.test.ts`

**Interfaces:**
- Consumes: `ClientDocumentAutofillDialog`/`DocumentCameraCapture` и `ClientOcrFields`.
- Produces: редактируемые поля нового клиента, заполненные из главной страницы паспорта, плюс статус успеха со временем.

- [ ] **Step 1: Write failing new-client test**

После «Создать нового» ожидать кнопку «Сканировать паспорт»; после применения OCR ожидать значения ФИО, даты рождения и паспортных полей в доступных inputs и сообщение «Документ успешно распознан».

- [ ] **Step 2: Run test and verify RED**

Run: `npx vitest run src/modules/rentals/constructor/components/ClientSection.test.tsx`

- [ ] **Step 3: Implement editable OCR-backed form**

Заменить скрытые паспортные поля контролируемыми значениями состояния. Открывать сканер главной страницы до сохранения клиента; ручной ввод остаётся доступным при отказе камеры.

- [ ] **Step 4: Run tests and commit**

Commit: `feat(rentals): scan passport while creating client`

### Task 4: Заменить территорию на поисковый multi-select

**Files:**
- Create: `src/modules/rentals/constructor/components/TerritoryRegionPicker.tsx`
- Create: `src/modules/rentals/constructor/components/TerritoryRegionPicker.test.tsx`
- Modify: `src/modules/rentals/constructor/components/TermsSection.tsx`
- Modify: `src/modules/rentals/constructor/components/TermsSection.test.tsx`

**Interfaces:**
- `TerritoryRegionPicker({ regions, selectedCodes, onChange })` возвращает выбранные коды; `TermsSection` формирует `territory` из их названий.

- [ ] **Step 1: Write failing picker tests**

Проверить поиск без учёта регистра, видимость только совпадений, выбор найденного региона, постоянную видимость выбранных регионов и снятие выбора.

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/rentals/constructor/components/TerritoryRegionPicker.test.tsx src/modules/rentals/constructor/components/TermsSection.test.tsx`

- [ ] **Step 3: Implement compact accessible picker**

Использовать обычный search input, список labels с checkbox размером 16 px и отдельную область выбранных значений; не использовать огромные карточки или нестандартные SVG.

- [ ] **Step 4: Run tests and commit**

Commit: `fix(rentals): add searchable territory picker`

### Task 5: Исправить выдачу и карточки водителей

**Files:**
- Modify: `src/modules/rentals/constructor/components/HandoverSection.tsx`
- Modify: `src/modules/rentals/constructor/components/HandoverSection.test.tsx`

**Interfaces:**
- Сохраняет `RentalAllowedDriver { fullName, licenseSeries, licenseNumber }`.

- [ ] **Step 1: Write failing layout tests**

Проверить отсутствие места выдачи, отдельную карточку каждого водителя, ФИО на полной строке, серию/номер во второй строке и отдельную кнопку удаления.

- [ ] **Step 2: Run test and verify RED**

Run: `npx vitest run src/modules/rentals/constructor/components/HandoverSection.test.tsx`

- [ ] **Step 3: Implement responsive driver card**

Использовать `grid-cols-1 sm:grid-cols-2`, ФИО с `sm:col-span-2`, кнопку удаления в собственном flex-footer; всем контейнерам добавить `min-w-0`.

- [ ] **Step 4: Run tests and commit**

Commit: `fix(rentals): stabilize handover and driver layout`

### Task 6: Подключить мгновенный белый договор

**Files:**
- Modify: `src/modules/rentals/constructor/domain/preview.ts`
- Modify: `src/modules/rentals/constructor/domain/preview.test.ts`
- Modify: `src/modules/rentals/constructor/components/ContractPreview.tsx`
- Modify: `src/modules/rentals/constructor/components/ContractPreview.test.tsx`
- Modify: `src/modules/rentals/constructor/components/RentalConstructor.tsx`
- Modify: `src/modules/rentals/constructor/components/RentalConstructor.test.tsx`

**Interfaces:**
- `ContractPreview({ preview, exactPdfSource })` всегда принимает `ContractPreviewViewModel`; `exactPdfSource` появляется после сохранения.

- [ ] **Step 1: Write failing live-preview tests**

До `rentalId` ожидать белую страницу с «Не заполнено». После изменения даты, клиента, территории, водителя и выдачи ожидать новые значения без вызова server action. После сохранения ожидать ссылку на точный PDF.

- [ ] **Step 2: Run tests and verify RED**

Run: `npx vitest run src/modules/rentals/constructor/domain/preview.test.ts src/modules/rentals/constructor/components/ContractPreview.test.tsx src/modules/rentals/constructor/components/RentalConstructor.test.tsx`

- [ ] **Step 3: Expand view model and render paper**

Добавить counterparty, legal entity, agreement type, discount, deposit, regions, mileage, fuel и allowed drivers. Рендерить `article` с белым фоном, чёрным текстом и разделами договора; PDF оставить ссылкой «Открыть точный PDF».

- [ ] **Step 4: Wire memoized preview into desktop and mobile**

В `RentalConstructor` вычислять `buildContractPreview(state, bootstrap)` на каждом изменении состояния и передавать одинаковую модель в оба `ContractPreview`.

- [ ] **Step 5: Run tests and commit**

Commit: `feat(rentals): show live contract preview`

### Task 7: Полная проверка и боевой выпуск

**Files:** no source changes unless verification finds a regression.

- [ ] **Step 1: Run targeted suite**

Run: `npx vitest run src/modules/rentals/constructor src/modules/clients/components/DocumentCameraCapture.test.tsx src/modules/clients/client-ocr-image.test.ts src/app/(protected)/clients/document-ocr/route.test.ts`

- [ ] **Step 2: Run quality gates**

Run: `npm run lint && npm run typecheck && npm run test:unit && npm run build`

- [ ] **Step 3: Push exact commit and deploy**

Архивировать exact HEAD, сверить SHA-256 локально и на сервере, установить зависимости из lock-файла и запустить `/usr/local/sbin/supapro-zero-downtime-deploy`.

- [ ] **Step 4: Verify production**

Ожидать HTTP 200 на `https://supapro.ru/login`, новый `current`, active/enabled новый slot, inactive старый slot и `MAINTENANCE=off`.
