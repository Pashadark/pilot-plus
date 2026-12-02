# Automatic Passport Scanner Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Реализовать утверждённый вариант №1: широкое двухколоночное окно сканера с крупной камерой слева, распознанными данными справа и однократным автоматическим сохранением без кнопки ручного снимка.

**Architecture:** Существующий `DocumentCameraCapture` сохраняет поток камеры, анализ качества и live OCR. Компоновка меняется только внутри этого компонента; готовность вычисляется из существующего списка полей для текущего типа документа, а отдельный эффект запускает единственный полноразмерный снимок через 700 мс стабильного состояния `ready`.

**Tech Stack:** React 19, TypeScript, Next.js 16.2.10, Tailwind CSS, Vitest, Testing Library.

## Global Constraints

- Использовать только название Supa Pro/СУПА ПРО; логотип не перерисовывать.
- Настольная компоновка: камера 60% слева, данные 40% справа, максимальная ширина окна 72rem.
- Кнопки ручного снимка и ручной фокусировки отсутствуют; остаётся только «Отмена».
- Автосохранение выполняется один раз после полного распознавания обязательных полей, состояния кадра `ready` и задержки 700 мс.
- На узком экране камера и данные остаются вертикально друг под другом.
- Не менять серверный OCR, форматы документов и последующую форму редактирования.

---

### Task 1: Закрепить утверждённую компоновку тестом и интерфейсом

**Files:**
- Modify: `src/modules/clients/components/DocumentCameraCapture.test.tsx`
- Modify: `src/modules/clients/components/DocumentCameraCapture.tsx`

**Interfaces:**
- Consumes: `Modal`, `Button`, существующие `document-camera-guide` и `document-camera-fields`.
- Produces: широкое окно с `style.maxWidth = "min(96vw, 72rem)"`, сетку `3fr/2fr`, крупный блок камеры и правую колонку данных.

- [ ] **Step 1: Написать падающий тест компоновки**

В первом тесте компонента заменить проверку `max-w-6xl` и добавить проверки отсутствия ручных действий:

```tsx
const dialog = screen.getByRole('dialog');
expect(dialog.style.maxWidth).toBe('min(96vw, 72rem)');
expect(screen.getByTestId('document-camera-layout').className).toContain(
  'lg:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)]',
);
expect(screen.queryByRole('button', { name: 'Сделать снимок' })).toBeNull();
expect(screen.queryByRole('button', { name: 'Навести фокус' })).toBeNull();
expect(screen.getByRole('button', { name: 'Отмена' })).toBeTruthy();
```

- [ ] **Step 2: Запустить тест и подтвердить падение**

Run:

```bash
npx vitest run src/modules/clients/components/DocumentCameraCapture.test.tsx --reporter=verbose
```

Expected: FAIL по ширине, сетке и наличию кнопок ручного управления.

- [ ] **Step 3: Реализовать компоновку варианта №1**

В `DocumentCameraCapture.tsx`:

```tsx
<Modal
  style={{ maxWidth: 'min(96vw, 72rem)' }}
  className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
  footer={
    <div className="flex justify-end">
      <Button variant="secondary" leadingIcon={<FiX aria-hidden />} onClick={() => onOpenChange(false)}>
        Отмена
      </Button>
    </div>
  }
>
  <div
    data-testid="document-camera-layout"
    className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)] lg:items-start"
  >
    <section data-testid="document-camera-viewport" className="min-w-0">
      {cameraViewport}
      {cameraQualityCopy}
    </section>
    <aside data-testid="document-camera-fields" className="min-w-0">
      {recognizedFieldRows}
      {automaticSaveStatus}
    </aside>
  </div>
</Modal>
```

Здесь `cameraViewport`, `cameraQualityCopy`, `recognizedFieldRows` и `automaticSaveStatus` обозначают уже существующие JSX-блоки компонента, которые переносятся без изменения их OCR-логики; новые React-переменные с такими именами создавать не требуется.

Удалить `FiCamera`, `FiCrosshair`, кнопку «Сделать снимок» и ручный обработчик `requestFocus`. Непрерывный аппаратный автофокус оставить.

- [ ] **Step 4: Запустить тест и подтвердить прохождение компоновки**

Run:

```bash
npx vitest run src/modules/clients/components/DocumentCameraCapture.test.tsx --reporter=verbose
```

Expected: все существующие тесты и новая проверка компоновки PASS.

- [ ] **Step 5: Зафиксировать компоновку**

```bash
git add src/modules/clients/components/DocumentCameraCapture.tsx src/modules/clients/components/DocumentCameraCapture.test.tsx
git commit -m "fix(clients): match approved document scanner layout"
```

### Task 2: Добавить однократное автоматическое сохранение

**Files:**
- Modify: `src/modules/clients/components/DocumentCameraCapture.test.tsx`
- Modify: `src/modules/clients/components/DocumentCameraCapture.tsx`

**Interfaces:**
- Consumes: `liveOcrFields[documentKind]`, `liveFields`, `frameStatus`, существующий `onCapture(file)`.
- Produces: `allRequiredFieldsReady: boolean`, `autoCaptureCommittedRef`, эффект с задержкой 700 мс и статус «Все данные распознаны — сохраняем автоматически».

- [ ] **Step 1: Написать падающие тесты автоматического сохранения**

Добавить два сценария:

```tsx
it('не сохраняет документ, пока обязательные поля распознаны не полностью', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ fields: { lastName: 'ИВАНОВ', firstName: 'ИВАН' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ),
  );
  await screen.findByText('ИВАНОВ', {}, { timeout: 4_000 });
  expect(onCapture).not.toHaveBeenCalled();
});

it('автоматически сохраняет готовый документ ровно один раз', async () => {
  const fields = {
    lastName: 'ИВАНОВ',
    firstName: 'ИВАН',
    middleName: 'ИВАНОВИЧ',
    birthDate: '1990-07-15',
    passportSeries: '4512',
    passportNumber: '346678',
    passportIssuedAt: '2012-08-20',
    passportDivisionCode: '770-001',
    passportIssuedBy: 'ОТДЕЛОМ МВД РОССИИ ПО ГОРОДУ',
  };
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ fields }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ),
  );
  await screen.findByText('Все данные распознаны — сохраняем автоматически');
  await waitFor(() => expect(onCapture).toHaveBeenCalledOnce(), { timeout: 4_000 });
  expect(onOpenChange).toHaveBeenCalledWith(false);
  await new Promise((resolve) => setTimeout(resolve, 900));
  expect(onCapture).toHaveBeenCalledOnce();
});
```

- [ ] **Step 2: Запустить тест и подтвердить падение**

Run:

```bash
npx vitest run src/modules/clients/components/DocumentCameraCapture.test.tsx --reporter=verbose
```

Expected: новый тест полного распознавания FAIL, потому что автоматический снимок ещё не запускается.

- [ ] **Step 3: Реализовать готовность и автоматический снимок**

Добавить вычисление и защиту от повторного вызова:

```tsx
const autoCaptureCommittedRef = useRef(false);
const allRequiredFieldsReady = liveOcrFields[documentKind].every(({ key }) =>
  Boolean(liveFields[key]?.trim()),
);

useEffect(() => {
  if (!open || error || frameStatus !== 'ready' || !allRequiredFieldsReady) return;
  const timer = window.setTimeout(() => {
    if (autoCaptureCommittedRef.current) return;
    autoCaptureCommittedRef.current = true;
    capture();
  }, 700);
  return () => window.clearTimeout(timer);
}, [allRequiredFieldsReady, error, frameStatus, open]);
```

При каждом новом открытии сбрасывать `autoCaptureCommittedRef.current = false`. В `canvas.toBlob` при отсутствии blob вернуть флаг в `false`; при успехе вызвать существующие `onCapture` и `onOpenChange(false)`.

Добавить справа состояние:

```tsx
{allRequiredFieldsReady && frameStatus === 'ready' ? (
  <div role="status" className="border-emerald-500/40 bg-emerald-500/15">
    Все данные распознаны — сохраняем автоматически
  </div>
) : (
  <div role="status">Распознаём документ автоматически</div>
)}
```

- [ ] **Step 4: Запустить целевые тесты**

Run:

```bash
npx vitest run src/modules/clients/components/DocumentCameraCapture.test.tsx --reporter=verbose
```

Expected: тест неполных данных PASS, однократное автосохранение PASS, прежние тесты камеры PASS.

- [ ] **Step 5: Проверить качество и production-сборку**

Run:

```bash
npx eslint src/modules/clients/components/DocumentCameraCapture.tsx src/modules/clients/components/DocumentCameraCapture.test.tsx
npm run typecheck
npm run build
```

Expected: команды завершаются с exit code 0; допустимо известное предупреждение NFT из `next.config.ts`.

- [ ] **Step 6: Зафиксировать автосохранение**

```bash
git add src/modules/clients/components/DocumentCameraCapture.tsx src/modules/clients/components/DocumentCameraCapture.test.tsx
git commit -m "feat(clients): auto-save fully recognized documents"
```

### Task 3: Выпустить и проверить боевой релиз

**Files:**
- No source changes.

**Interfaces:**
- Consumes: проверенный commit ветки `codex/web-memory-hotfix`.
- Produces: неизменяемый релиз в `/opt/pilot-plus/releases`, активный blue/green слот и публичный HTTP 200.

- [ ] **Step 1: Отправить commits в GitHub**

```bash
git push origin codex/web-memory-hotfix
```

Expected: remote branch обновлена без force push.

- [ ] **Step 2: Собрать архив из точного commit и сверить SHA-256**

Создать `git archive`, загрузить его во временное имя на сервер и продолжить только при полном совпадении локальной и удалённой SHA-256.

- [ ] **Step 3: Установить зависимости и запустить штатный zero-downtime deploy**

```bash
release="20261202-document-scanner-$(git rev-parse --short HEAD)"
/usr/local/sbin/supapro-zero-downtime-deploy "/opt/pilot-plus/releases/$release"
```

Expected: новый слот проходит health-check, старый слот выключается только после переключения.

- [ ] **Step 4: Проверить боевой сайт**

Проверить `https://supapro.ru/login`, симлинк `/opt/pilot-plus/current`, активность нового systemd-слота и отсутствие maintenance-флага.

Expected: HTTP 200, current указывает на новый релиз, слот active/enabled, maintenance=off.
