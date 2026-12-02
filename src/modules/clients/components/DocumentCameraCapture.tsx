'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FiCheckCircle, FiX } from 'react-icons/fi';

import type { ClientOcrDocumentKind, ClientOcrFields } from '@/modules/clients/document-ocr';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Overlays';
import {
  analyzeDocumentFrame,
  documentFrameMessages,
  type DocumentFrameStatus,
} from './document-camera-quality';
import { getDocumentCameraGuide, getDocumentCameraSourceRect } from './document-camera-guide';

type FocusCapabilities = MediaTrackCapabilities & { focusMode?: string[] };
type FocusConstraint = MediaTrackConstraintSet & { focusMode: string };

const LIVE_OCR_MIN_INTERVAL_MS = 900;
const EMPTY_OCR_FRAMES_BEFORE_RESET = 1;

export type DocumentScanWorkflowStep = {
  key: string;
  label: string;
  complete: boolean;
  active: boolean;
};

type OcrHighlight = {
  key: keyof ClientOcrFields;
  top: string;
  left: string;
  width: string;
  height?: string;
};

const ocrHighlights: Record<ClientOcrDocumentKind, readonly OcrHighlight[]> = {
  PASSPORT_MAIN: [
    { key: 'passportIssuedBy', top: '12%', left: '12%', width: '76%', height: '8%' },
    { key: 'passportIssuedAt', top: '23%', left: '12%', width: '34%' },
    { key: 'passportDivisionCode', top: '23%', left: '54%', width: '34%' },
    { key: 'lastName', top: '48%', left: '38%', width: '50%' },
    { key: 'firstName', top: '57%', left: '38%', width: '50%' },
    { key: 'middleName', top: '66%', left: '38%', width: '50%' },
    { key: 'birthDate', top: '75%', left: '38%', width: '36%' },
    { key: 'passportSeries', top: '84%', left: '10%', width: '25%' },
    { key: 'passportNumber', top: '84%', left: '42%', width: '46%' },
  ],
  PASSPORT_REGISTRATION: [
    { key: 'registrationAddress', top: '36%', left: '10%', width: '80%', height: '22%' },
  ],
  DRIVER_LICENSE: [
    { key: 'driverLicense', top: '67%', left: '48%', width: '43%' },
    { key: 'driverLicenseIssuedAt', top: '46%', left: '48%', width: '20%' },
    { key: 'driverLicenseExpiresAt', top: '46%', left: '71%', width: '20%' },
  ],
  DRIVER_LICENSE_BACK: [
    { key: 'driverLicenseCategories', top: '35%', left: '12%', width: '76%', height: '30%' },
  ],
};

const liveOcrFields: Record<
  ClientOcrDocumentKind,
  readonly { key: keyof ClientOcrFields; label: string }[]
> = {
  PASSPORT_MAIN: [
    { key: 'lastName', label: 'Фамилия' },
    { key: 'firstName', label: 'Имя' },
    { key: 'middleName', label: 'Отчество' },
    { key: 'birthDate', label: 'Дата рождения' },
    { key: 'passportSeries', label: 'Серия паспорта' },
    { key: 'passportNumber', label: 'Номер паспорта' },
    { key: 'passportIssuedAt', label: 'Дата выдачи' },
    { key: 'passportDivisionCode', label: 'Код подразделения' },
    { key: 'passportIssuedBy', label: 'Кем выдан' },
  ],
  PASSPORT_REGISTRATION: [{ key: 'registrationAddress', label: 'Адрес регистрации' }],
  DRIVER_LICENSE: [
    { key: 'driverLicense', label: 'Серия и номер прав' },
    { key: 'driverLicenseIssuedAt', label: 'Дата выдачи прав' },
    { key: 'driverLicenseExpiresAt', label: 'Срок действия прав' },
  ],
  DRIVER_LICENSE_BACK: [{ key: 'driverLicenseCategories', label: 'Категории прав' }],
};

function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84));
}

function hasAllRequiredFields(kind: ClientOcrDocumentKind, fields: ClientOcrFields) {
  return liveOcrFields[kind].every(({ key }) => Boolean(fields[key]?.trim()));
}

export function DocumentCameraCapture({
  open,
  documentKind,
  onOpenChange,
  documentLabel,
  onCapture,
  onScanComplete,
  workflowSteps = [],
}: {
  open: boolean;
  documentKind: ClientOcrDocumentKind;
  onOpenChange(open: boolean): void;
  documentLabel: string;
  onCapture(file: File): void;
  onScanComplete?(elapsedMs: number): void;
  workflowSteps?: readonly DocumentScanWorkflowStep[];
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoCaptureCommittedRef = useRef(false);
  const [error, setError] = useState('');
  const [frameStatus, setFrameStatus] = useState<DocumentFrameStatus>('waiting');
  const [focusEnabled, setFocusEnabled] = useState(false);
  const [liveFields, setLiveFields] = useState<ClientOcrFields>({});
  const [liveOcrBusy, setLiveOcrBusy] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const elapsedMsRef = useRef(0);
  const guide = getDocumentCameraGuide(documentKind);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let qualityTimer: number | undefined;
    let liveOcrInFlight = false;
    let consecutiveEmptyFrames = 0;
    let lastLiveOcrAt = 0;
    let ocrComplete = false;
    let recognizedFields: ClientOcrFields = {};
    let lastQualityStatus: DocumentFrameStatus = 'waiting';
    const scanStartedAt = Date.now();
    autoCaptureCommittedRef.current = false;
    void Promise.resolve().then(() => {
      if (!active) return;
      setFrameStatus('waiting');
      setFocusEnabled(false);
      setLiveFields({});
      setLiveOcrBusy(false);
      elapsedMsRef.current = 0;
      setElapsedMs(0);
    });
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.getUserMedia) {
      void Promise.resolve().then(() => {
        if (active) setError('Камера недоступна в этом браузере или соединение не защищено.');
      });
      return () => {
        active = false;
      };
    }
    void mediaDevices
      .getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) video.srcObject = stream;

        const focusTrack = stream.getVideoTracks()[0] ?? null;
        if (focusTrack && typeof focusTrack.getCapabilities === 'function') {
          const capabilities = focusTrack.getCapabilities() as FocusCapabilities;
          const focusModes = capabilities.focusMode ?? [];
          const supportsContinuousFocus = focusModes.includes('continuous');
          if (supportsContinuousFocus) {
            void focusTrack
              .applyConstraints({
                advanced: [{ focusMode: 'continuous' } as FocusConstraint],
              })
              .then(() => {
                if (active) setFocusEnabled(true);
              })
              .catch(() => {
                if (active) setFocusEnabled(false);
              });
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = 240;
        canvas.height = Math.round(canvas.width / guide.aspectRatio);
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const sourceRect = () =>
          getDocumentCameraSourceRect({
            kind: documentKind,
            videoWidth: video?.videoWidth || 1,
            videoHeight: video?.videoHeight || 1,
            viewportWidth: viewportRef.current?.clientWidth || 800,
            viewportHeight: viewportRef.current?.clientHeight || 600,
          });
        const recognizeLiveFrame = async () => {
          if (
            !active ||
            liveOcrInFlight ||
            !video?.videoWidth ||
            !video.videoHeight
          ) {
            return;
          }
          liveOcrInFlight = true;
          lastLiveOcrAt = Date.now();
          setLiveOcrBusy(true);
          try {
            const preview = document.createElement('canvas');
            const crop = sourceRect();
            preview.width = Math.min(960, Math.round(crop.width));
            preview.height = Math.round(preview.width * (crop.height / crop.width));
            preview
              .getContext('2d')
              ?.drawImage(
                video,
                crop.x,
                crop.y,
                crop.width,
                crop.height,
                0,
                0,
                preview.width,
                preview.height,
              );
            const blob = await canvasBlob(preview);
            if (!blob || !active) return;
            const payload = new FormData();
            payload.set('mode', 'live');
            payload.set('documentKind', documentKind);
            payload.set('file', new File([blob], 'live-document.jpg', { type: 'image/jpeg' }));
            const response = await fetch('/clients/document-ocr', {
              method: 'POST',
              body: payload,
            });
            const result = (await response.json()) as { fields?: ClientOcrFields };
            if (!active || !response.ok || !result.fields) return;
            const hasDetectedFields = Object.values(result.fields).some((value) => value?.trim());
            if (!hasDetectedFields) {
              consecutiveEmptyFrames += 1;
              ocrComplete = false;
              if (consecutiveEmptyFrames >= EMPTY_OCR_FRAMES_BEFORE_RESET) {
                recognizedFields = {};
                setLiveFields({});
              }
              setFrameStatus(lastQualityStatus === 'ready' ? 'reading' : lastQualityStatus);
              return;
            }
            consecutiveEmptyFrames = 0;
            const next = { ...recognizedFields };
            const writable = next as Record<string, string | undefined>;
            for (const [key, value] of Object.entries(result.fields ?? {})) {
              if (value) writable[key] = value;
            }
            recognizedFields = next;
            ocrComplete = hasAllRequiredFields(documentKind, next);
            if (ocrComplete) {
              elapsedMsRef.current = Date.now() - scanStartedAt;
              setElapsedMs(elapsedMsRef.current);
            }
            setLiveFields(next);
            setFrameStatus(
              ocrComplete ? 'ready' : lastQualityStatus === 'ready' ? 'reading' : lastQualityStatus,
            );
          } catch {
            // Live recognition is best-effort; the captured photo still uses full OCR.
          } finally {
            liveOcrInFlight = false;
            if (active) setLiveOcrBusy(false);
          }
        };
        qualityTimer = window.setInterval(() => {
          if (!active || !context || !video?.videoWidth || !video.videoHeight) return;
          const crop = sourceRect();
          context.drawImage(
            video,
            crop.x,
            crop.y,
            crop.width,
            crop.height,
            0,
            0,
            canvas.width,
            canvas.height,
          );
          const quality = analyzeDocumentFrame(
            context.getImageData(0, 0, canvas.width, canvas.height),
          );
          lastQualityStatus = quality.status;
          const hardFailure = quality.status === 'too-dark' || quality.status === 'too-bright';
          if (!ocrComplete) {
            elapsedMsRef.current = Date.now() - scanStartedAt;
            setElapsedMs(elapsedMsRef.current);
          }
          setFrameStatus(
            ocrComplete ? 'ready' : quality.status === 'ready' ? 'reading' : quality.status,
          );
          if (
            quality.status !== 'waiting' &&
            !hardFailure &&
            Date.now() - lastLiveOcrAt >= LIVE_OCR_MIN_INTERVAL_MS
          ) {
            void recognizeLiveFrame();
          }
        }, 450);
      })
      .catch(() => setError('Не удалось включить камеру. Разрешите доступ в настройках браузера.'));
    return () => {
      active = false;
      if (qualityTimer !== undefined) window.clearInterval(qualityTimer);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [documentKind, guide.aspectRatio, open]);

  const capture = useCallback(() => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      autoCaptureCommittedRef.current = false;
      return;
    }
    const crop = getDocumentCameraSourceRect({
      kind: documentKind,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      viewportWidth: viewportRef.current?.clientWidth || 800,
      viewportHeight: viewportRef.current?.clientHeight || 600,
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(crop.width);
    canvas.height = Math.round(crop.height);
    canvas
      .getContext('2d')
      ?.drawImage(
        video,
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          autoCaptureCommittedRef.current = false;
          return;
        }
        onCapture(new File([blob], `document-${Date.now()}.jpg`, { type: 'image/jpeg' }));
        onScanComplete?.(elapsedMsRef.current);
        onOpenChange(false);
      },
      'image/jpeg',
      0.92,
    );
  }, [documentKind, onCapture, onOpenChange, onScanComplete]);

  const allRequiredFieldsReady = hasAllRequiredFields(documentKind, liveFields);

  useEffect(() => {
    if (
      !open ||
      error ||
      frameStatus !== 'ready' ||
      !allRequiredFieldsReady ||
      autoCaptureCommittedRef.current
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (autoCaptureCommittedRef.current) return;
      autoCaptureCommittedRef.current = true;
      capture();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [allRequiredFieldsReady, capture, error, frameStatus, open]);

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) setError('');
        onOpenChange(next);
      }}
      title={`Сфотографировать: ${documentLabel}`}
      description="Расположите документ целиком внутри рамки, без бликов и обрезанных углов."
      hideTitle
      style={{
        maxWidth: 'min(96vw, 72rem)',
        background: 'transparent',
        border: 0,
        boxShadow: 'none',
        padding: 0,
      }}
      className="max-h-[calc(100dvh-2rem)] overflow-y-auto lg:overflow-visible"
    >
      <div
        data-testid="document-camera-layout"
        className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)] lg:items-stretch"
      >
        <section
          data-testid="document-camera-card"
          className="min-w-0 rounded-[var(--radius-panel)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-floating)]"
        >
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[var(--color-text-primary)]">Камера</h2>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              {documentLabel}. Держите документ целиком внутри рамки.
            </p>
          </div>
          <div
            ref={viewportRef}
            data-testid="document-camera-viewport"
            className="relative aspect-[4/3] w-full overflow-hidden rounded-[var(--radius-md)] bg-black"
          >
            <video ref={videoRef} autoPlay playsInline muted className="size-full object-cover" />
            <div
              data-testid="document-camera-guide"
              data-frame-status={frameStatus}
              data-document-orientation={guide.orientation}
              style={
                guide.orientation === 'portrait'
                  ? {
                      height: `${guide.sizeFraction * 100}%`,
                      aspectRatio: String(guide.aspectRatio),
                    }
                  : {
                      width: `${guide.sizeFraction * 100}%`,
                      aspectRatio: String(guide.aspectRatio),
                    }
              }
              className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border-[3px] shadow-[0_0_0_999px_rgba(0,0,0,.48)] transition-colors duration-200 ${
                frameStatus === 'ready' ? 'border-emerald-400' : 'border-red-500'
              }`}
            >
              {ocrHighlights[documentKind].map(({ key, ...position }) =>
                liveFields[key] ? (
                  <span
                    key={key}
                    aria-hidden
                    data-ocr-highlight={key}
                    style={position}
                    className="absolute h-[5%] rounded-sm bg-emerald-300/25 transition-opacity duration-200"
                  />
                ) : null,
              )}
              <span
                className={`absolute bottom-3 left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full px-3 py-1.5 text-center text-xs font-semibold text-white shadow-sm ${
                  frameStatus === 'ready' ? 'bg-emerald-600/90' : 'bg-red-600/90'
                }`}
              >
                {documentFrameMessages[frameStatus]}
              </span>
            </div>
          </div>
          <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
            {focusEnabled
              ? 'Непрерывный автофокус камеры включён.'
              : 'Держите документ неподвижно и немного измените расстояние, если изображение нечёткое.'}
          </p>
          {error ? (
            <p role="alert" className="mt-3 text-sm text-[var(--color-danger)]">
              {error}
            </p>
          ) : null}
        </section>
        <aside
          data-testid="document-camera-fields"
          className="flex min-w-0 flex-col rounded-[var(--radius-panel)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-floating)] lg:max-h-[calc(100dvh-2rem)]"
        >
          {workflowSteps.length ? (
            <ol className="mb-4 grid grid-cols-2 gap-2" aria-label="Этапы сканирования">
              {workflowSteps.map((step) => (
                <li
                  key={step.key}
                  data-testid={`scan-step-${step.key}`}
                  className={`flex min-w-0 items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 py-2 text-xs font-semibold ${
                    step.complete
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-600'
                      : step.active
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
                  }`}
                >
                  <span aria-hidden>{step.complete ? '✓' : step.active ? '●' : '○'}</span>
                  <span className="truncate">{step.label}</span>
                </li>
              ))}
            </ol>
          ) : null}
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
              Данные из камеры
            </h2>
            <div className="text-right text-xs text-[var(--color-text-secondary)]">
              <span className="block">Время сканирования: {(elapsedMs / 1000).toFixed(1)} с</span>
              <span className="mt-1 block">{liveOcrBusy ? 'Читаем…' : 'Зелёным — распознано'}</span>
            </div>
          </div>
          <div className="grid min-h-0 flex-1 gap-2 overflow-y-auto pr-1">
            {liveOcrFields[documentKind].map(({ key, label }) => {
              const value = liveFields[key];
              return (
                <div
                  key={key}
                  data-live-ocr-field
                  className={`rounded-[var(--radius-sm)] border px-3 py-2 transition-colors duration-200 ${
                    value
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-[var(--color-text-primary)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]'
                  }`}
                >
                  <span className="block text-[11px] font-semibold tracking-wide uppercase">
                    {label}
                  </span>
                  <span className="mt-0.5 block min-h-5 text-sm font-medium">
                    {value || 'Ищем…'}
                  </span>
                </div>
              );
            })}
          </div>
          <div
            role="status"
            className={`mt-3 flex items-start gap-3 rounded-[var(--radius-sm)] border px-3 py-3 text-sm font-medium ${
              allRequiredFieldsReady && frameStatus === 'ready'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-[var(--color-text-primary)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]'
            }`}
          >
            <FiCheckCircle
              aria-hidden
              className={`mt-0.5 shrink-0 ${
                allRequiredFieldsReady && frameStatus === 'ready'
                  ? 'text-emerald-500'
                  : 'text-[var(--color-text-tertiary)]'
              }`}
            />
            <span>
              {allRequiredFieldsReady && frameStatus === 'ready'
                ? 'Все данные распознаны — сохраняем автоматически'
                : 'Распознаём документ автоматически'}
            </span>
          </div>
          <Button
            variant="secondary"
            leadingIcon={<FiX aria-hidden />}
            className="mt-4 w-full justify-center"
            onClick={() => onOpenChange(false)}
          >
            Отмена
          </Button>
        </aside>
      </div>
    </Modal>
  );
}
