'use client';

import { useEffect, useRef, useState } from 'react';
import { FiCamera, FiCheck, FiRefreshCw } from 'react-icons/fi';

import { DocumentDropzone } from '@/modules/client-documents/components/DocumentDropzone';
import type { ClientOcrDocumentKind, ClientOcrFields } from '@/modules/clients/document-ocr';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Overlays';
import { Input } from '@/shared/ui';
import { DocumentCameraCapture } from './DocumentCameraCapture';

export type ClientAutofillFiles = {
  passportMain: File;
  passportRegistration: File;
  driverLicenseFront: File;
  driverLicenseBack: File;
};

type FileKey = keyof ClientAutofillFiles;

const documents: readonly {
  key: FileKey;
  kind: ClientOcrDocumentKind;
  label: string;
}[] = [
  { key: 'passportMain', kind: 'PASSPORT_MAIN', label: 'Главная страница паспорта' },
  {
    key: 'passportRegistration',
    kind: 'PASSPORT_REGISTRATION',
    label: 'Страница с регистрацией',
  },
  { key: 'driverLicenseFront', kind: 'DRIVER_LICENSE', label: 'Права — лицевая сторона' },
  {
    key: 'driverLicenseBack',
    kind: 'DRIVER_LICENSE_BACK',
    label: 'Права — обратная сторона',
  },
];

type SelectedFiles = Partial<ClientAutofillFiles>;

export function ClientDocumentAutofillDialog({
  open,
  onOpenChange,
  onApply,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  onApply(fields: Record<string, string>, files: ClientAutofillFiles): void;
}) {
  const [files, setFiles] = useState<SelectedFiles>({});
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FileKey, string>>>({});
  const [cameraKey, setCameraKey] = useState<FileKey | null>(null);
  const [reviewFields, setReviewFields] = useState<Record<string, string> | null>(null);
  const [scanStep, setScanStep] = useState(0);
  const sessionStartedRef = useRef(false);
  const ready = documents.every(({ key }) => files[key]);
  const currentDocument = documents[scanStep] ?? documents[0];
  const currentFile = currentDocument ? files[currentDocument.key] : undefined;

  useEffect(() => {
    if (!open) {
      sessionStartedRef.current = false;
      return;
    }
    if (sessionStartedRef.current) return;
    sessionStartedRef.current = true;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setFiles({});
      setErrors({});
      setReviewFields(null);
      setScanStep(0);
      setCameraKey('passportMain');
    });
    return () => {
      active = false;
    };
  }, [open]);

  const recognize = async (selectedFiles: SelectedFiles = files) => {
    if (!documents.every(({ key }) => selectedFiles[key])) return;
    setBusy(true);
    setErrors({});
    const nextErrors: Partial<Record<FileKey, string>> = {};
    const results = await Promise.allSettled(
      documents.map(async ({ key, kind, label }) => {
        const payload = new FormData();
        payload.set('documentKind', kind);
        payload.set('file', selectedFiles[key] as File);
        const response = await fetch('/clients/document-ocr', { method: 'POST', body: payload });
        const result = (await response.json()) as { fields?: ClientOcrFields; error?: string };
        if (!response.ok || !result.fields) {
          throw new Error(result.error || `Не удалось распознать «${label}».`);
        }
        return { key, fields: result.fields };
      }),
    );
    const merged: Record<string, string> = {};
    results.forEach((result, index) => {
      const document = documents[index];
      if (!document) return;
      if (result.status === 'rejected') {
        nextErrors[document.key] =
          result.reason instanceof Error ? result.reason.message : 'Не удалось распознать файл.';
        return;
      }
      for (const [name, value] of Object.entries(result.value.fields)) {
        if (value) merged[name] = value;
      }
    });
    setErrors(nextErrors);
    setBusy(false);
    setReviewFields(merged);
  };

  const apply = () => {
    if (!reviewFields || !ready) return;
    onApply(reviewFields, files as ClientAutofillFiles);
    setReviewFields(null);
    onOpenChange(false);
  };

  const advance = () => {
    if (!currentFile) return;
    if (scanStep < documents.length - 1) {
      const nextStep = scanStep + 1;
      const nextDocument = documents[nextStep];
      if (!nextDocument) return;
      setScanStep(nextStep);
      setCameraKey(nextDocument.key);
      return;
    }
    void recognize();
  };

  const reviewLabels: Record<string, string> = {
    lastName: 'Фамилия',
    firstName: 'Имя',
    middleName: 'Отчество',
    birthDate: 'Дата рождения',
    passport: 'Паспорт',
    registrationAddress: 'Адрес регистрации',
    driverLicense: 'Водительское удостоверение',
    driverLicenseIssuedAt: 'Дата выдачи прав',
    driverLicenseExpiresAt: 'Срок действия прав',
    driverLicenseCategories: 'Категории прав',
  };

  return (
    <Modal
      open={open}
      onOpenChange={busy ? () => undefined : onOpenChange}
      title="Автозаполнение по документам"
      description="Покажите камере четыре стороны документов. После успешного чтения следующий этап откроется автоматически."
      className="max-h-[calc(100dvh-2rem)] max-w-3xl overflow-y-auto"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Отмена
          </Button>
          {reviewFields ? (
            <Button onClick={apply} loading={busy}>
              Сохранить проверенные данные
            </Button>
          ) : currentFile ? (
            <>
              <Button
                variant="soft"
                leadingIcon={<FiRefreshCw aria-hidden />}
                onClick={() => setCameraKey(currentDocument?.key ?? null)}
                disabled={busy}
              >
                Переснять
              </Button>
              <Button
                leadingIcon={<FiCheck aria-hidden />}
                onClick={advance}
                disabled={!ready && scanStep === documents.length - 1}
                loading={busy}
              >
                {busy
                  ? 'Распознаём документы…'
                  : scanStep === documents.length - 1
                    ? 'Распознать документы'
                    : 'Всё верно, дальше'}
              </Button>
            </>
          ) : (
            <Button
              leadingIcon={<FiCamera aria-hidden />}
              onClick={() => setCameraKey(currentDocument?.key ?? null)}
            >
              Открыть камеру
            </Button>
          )}
        </div>
      }
    >
      {reviewFields ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(reviewFields).map(([name, value]) => (
            <Input
              key={name}
              label={reviewLabels[name] ?? name}
              value={value}
              onChange={(event) =>
                setReviewFields((current) => ({ ...current, [name]: event.currentTarget.value }))
              }
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--color-primary)] uppercase">
                Шаг {scanStep + 1} из {documents.length}
              </p>
              <h3 className="mt-1 text-lg font-semibold">{currentDocument?.label}</h3>
            </div>
            <span className="rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-sm font-semibold text-[var(--color-primary)]">
              {currentFile ? 'Снимок готов' : 'Ожидает снимка'}
            </span>
          </div>
          {currentDocument ? (
            <DocumentDropzone
              id={`client-autofill-${currentDocument.key}`}
              label={`Запасная загрузка: ${currentDocument.label}`}
              accept=".jpg,.jpeg,.png,.webp"
              hint="Если веб-камера недоступна, выберите JPG, PNG или WebP до 15 МБ"
              file={currentFile ?? null}
              busy={busy}
              error={errors[currentDocument.key]}
              onFileSelect={(file) => {
                setFiles((current) => ({
                  ...current,
                  [currentDocument.key]: file ?? undefined,
                }));
                setErrors((current) => ({ ...current, [currentDocument.key]: undefined }));
              }}
            />
          ) : null}
          <p className="text-sm text-[var(--color-text-secondary)]">
            Покажите документ в камеру целиком: все четыре угла должны попадать в рамку, текст —
            быть резким, без бликов.
          </p>
        </div>
      )}
      <DocumentCameraCapture
        open={cameraKey !== null}
        documentKind={
          documents.find((document) => document.key === cameraKey)?.kind ?? 'PASSPORT_MAIN'
        }
        onOpenChange={(next) => !next && setCameraKey(null)}
        documentLabel={
          documents.find((document) => document.key === cameraKey)?.label ?? 'Документ'
        }
        onCapture={(file) => {
          if (!cameraKey) return;
          const capturedKey = cameraKey;
          const nextFiles = { ...files, [capturedKey]: file };
          setFiles(nextFiles);
          setErrors((current) => ({ ...current, [cameraKey]: undefined }));
          const currentIndex = documents.findIndex((document) => document.key === capturedKey);
          const nextDocument = documents[currentIndex + 1];
          if (nextDocument) {
            setScanStep(currentIndex + 1);
            window.setTimeout(() => setCameraKey(nextDocument.key), 0);
          } else {
            void recognize(nextFiles);
          }
        }}
        workflowSteps={documents.map((document, index) => ({
          key: document.key,
          label:
            document.key === 'passportMain'
              ? 'Паспорт'
              : document.key === 'passportRegistration'
                ? 'Прописка'
                : document.key === 'driverLicenseFront'
                  ? 'Права'
                  : 'Обратная сторона',
          complete: Boolean(files[document.key]),
          active: index === scanStep,
        }))}
      />
    </Modal>
  );
}
