# Company Module Metadata Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Перестроить содержимое карточек автоматизации: статус рядом с названием, более информативное описание, версия и автор внизу, а у Авито — безопасная тестовая кнопка обновления.

**Architecture:** Версия, автор и тестовая доступная версия являются статическими метаданными реестра `COMPANY_MODULES`, поэтому схема БД и серверные настройки не меняются. `CompanyModuleCard` показывает метаданные и хранит только локальное состояние тестового сообщения; настоящая установка обновления отсутствует.

**Tech Stack:** Next.js 16.2.10, React 19, TypeScript, Tailwind CSS, Vitest, Testing Library.

## Global Constraints

- Использовать **Supa Pro** или **СУПА ПРО**; автор во всех карточках — `Pashadark`.
- Не менять логику тумблеров, права, аудит, БД и обработку уведомлений.
- Текущая тестовая версия всех модулей — `1.0.0`.
- Только Авито показывает доступную версию `1.1.0` и кнопку обновления.
- Кнопка не меняет сервер и сообщает о тестовом режиме.
- Статус располагается рядом с названием и всегда остаётся текстовым.

---

### Task 1: Зафиксировать метаданные и тестовое обновление тестами

**Files:**
- Modify: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`
- Modify: `src/modules/company-automation/modules.ts`
- Modify: `src/modules/company-automation/types.ts`
- Modify: `src/modules/company-automation/components/CompanyModuleCard.tsx`

**Interfaces:**
- Consumes: `CompanyModuleCardData`.
- Produces: поля `version: string`, `author: string`, `availableVersion?: string` и безопасная кнопка `Обновить Авито до версии 1.1.0`.

- [ ] **Step 1: Write failing tests**

```tsx
expect(screen.getAllByText('Версия 1.0.0')).toHaveLength(10);
expect(screen.getAllByText('Pashadark')).toHaveLength(10);
expect(screen.getByRole('button', { name: 'Обновить Авито до версии 1.1.0' })).toBeTruthy();
expect(screen.getAllByText('Актуальная версия')).toHaveLength(9);

fireEvent.click(screen.getByRole('button', { name: 'Обновить Авито до версии 1.1.0' }));
expect(screen.getByRole('status').textContent).toContain(
  'Тестовый режим — обновление ещё не устанавливается',
);
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because version metadata and update action do not exist.

- [ ] **Step 3: Add typed registry metadata**

```ts
export type CompanyModuleDefinition = {
  key: CompanyModuleKey;
  title: string;
  description: string;
  icon: CompanyModuleIcon;
  version: string;
  author: 'Pashadark';
  availableVersion?: string;
};
```

Каждая запись получает `version: '1.0.0'` и `author: 'Pashadark'`; только `AVITO` получает `availableVersion: '1.1.0'`.

- [ ] **Step 4: Reshape the card content**

Собрать строку `название + Badge` через `flex flex-wrap items-center gap-2`. Удалить прежний отдельный нижний блок статуса. В футере вывести `Версия 1.0.0`, `Pashadark` и либо кнопку обновления, либо `Актуальная версия`. По нажатию тестовой кнопки установить локальный `updateNotice` и показать сообщение с `role="status"`.

- [ ] **Step 5: Run focused regression tests**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: PASS.

### Task 2: Расширить описания модулей

**Files:**
- Modify: `src/modules/company-automation/modules.ts`
- Test: `src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

**Interfaces:**
- Consumes: существующий реестр модулей.
- Produces: описания длиной в две-три короткие строки без маркетингового текста.

- [ ] **Step 1: Add a failing content assertion**

```tsx
expect(
  screen.getByText(/Принимает новые обращения по аренде, уточняет автомобиль и даты/),
).toBeTruthy();
expect(screen.getByText(/Сравнивает GPS-точки с разрешённой территорией аренды/)).toBeTruthy();
```

- [ ] **Step 2: Verify the content test fails**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: FAIL because the descriptions are still short.

- [ ] **Step 3: Replace all ten descriptions**

Использовать точные тексты:

```ts
const descriptions = {
  AVITO: 'Принимает новые обращения по аренде, уточняет автомобиль и даты, передаёт менеджеру готовую заявку.',
  STAFF_BOT: 'Отправляет сотрудникам события автопарка, аренды, штрафы и рабочие напоминания в Telegram.',
  CLIENT_BOT: 'Предупреждает водителя о геозонах и важных событиях, показывает данные аренды и сроки оплаты.',
  GLONASSSOFT: 'Получает координаты, скорость и состояние автомобилей, формирует маршруты и события мониторинга.',
  GEOFENCES: 'Сравнивает GPS-точки с разрешённой территорией аренды, сообщает о выезде и возвращении.',
  DRIVING_SAFETY: 'Анализирует телеметрию, фиксирует превышения, резкие разгоны и торможения, создаёт события.',
  SERVICE_AND_IMPOUND: 'Подтверждает длительную стоянку в сервисе или на штрафстоянке и уведомляет рабочий бот.',
  RETURNS_AND_PAYMENTS: 'Контролирует возвраты, регулярные платежи и аренды с выкупом, заранее отправляет напоминания.',
  FINES: 'Синхронизирует штрафы, связывает их с автомобилем и клиентом, сообщает о новых начислениях.',
  BACKUPS: 'Проверяет резервное копирование и показывает время последней подтверждённой копии.',
};
```

- [ ] **Step 4: Run tests and static checks**

Run: `npx vitest run src/modules/company-automation/components/CompanyModuleGrid.test.tsx src/modules/profile/ProfileWorkspace.test.tsx`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

Run: `npm run lint -- src/modules/company-automation/modules.ts src/modules/company-automation/types.ts src/modules/company-automation/components/CompanyModuleCard.tsx src/modules/company-automation/components/CompanyModuleGrid.test.tsx`

Expected: PASS.

### Task 3: Commit and deploy

**Files:**
- Verify: scoped files from Tasks 1–2.

**Interfaces:**
- Consumes: tested UI-only change.
- Produces: production release with automatic rollback and no migration.

- [ ] **Step 1: Commit scoped files**

```bash
git add docs/superpowers/plans/2026-11-17-company-module-metadata.md \
  src/modules/company-automation/modules.ts \
  src/modules/company-automation/types.ts \
  src/modules/company-automation/components/CompanyModuleCard.tsx \
  src/modules/company-automation/components/CompanyModuleGrid.test.tsx
git commit -m "feat(profile): add module version metadata"
```

- [ ] **Step 2: Build and deploy with the existing runbook**

Создать проверяемый дамп PostgreSQL, собрать новый release с текущим `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, переключить слот только после успешной сборки и canary. Проверить `/login`, активный web-service и непрерывную работу GLONASSSoft worker.

