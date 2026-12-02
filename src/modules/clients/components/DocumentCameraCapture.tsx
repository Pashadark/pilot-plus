'use client';

import { useEffect, useRef, useState } from 'react';
import { FiCamera, FiCrosshair, FiX } from 'react-icons/fi';

import type { ClientOcrDocumentKind, ClientOcrFields } from '@/modules/clients/document-ocr';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Overlays';
import {
  analyzeDocumentFrame,
  documentFrameMessages,
  type DocumentFrameStatus,
} from './document-camera-quality';

type FocusCapabilities = MediaTrackCapabilities & { focusMode?: string[] };
type FocusConstraint = MediaTrackConstraintSet & { focusMode: string };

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
};

function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84));
}

export function DocumentCameraCapture({
  open,
  documentKind,
  onOpenChange,
  documentLabel,
  onCapture,
}: {
  open: boolean;
  documentKind: ClientOcrDocumentKind;
  onOpenChange(open: boolean): void;
  documentLabel: string;
  onCapture(file: File): void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const focusTrackRef = useRef<MediaStreamTrack | null>(null);
  const focusModesRef = useRef<string[]>([]);
  const [error, setError] = useState('');
  const [frameStatus, setFrameStatus] = useState<DocumentFrameStatus>('waiting');
  const [focusAvailable, setFocusAvailable] = useState(false);
  const [focusEnabled, setFocusEnabled] = useState(false);
  const [liveFields, setLiveFields] = useState<ClientOcrFields>({});
  const [liveOcrBusy, setLiveOcrBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let qualityTimer: number | undefined;
    let liveOcrInFlight = false;
    let liveOcrAttempts = 0;
    let lastLiveOcrAt = 0;
    void Promise.resolve().then(() => {
      if (!active) return;
      setFrameStatus('waiting');
      setFocusAvailable(false);
      setFocusEnabled(false);
      setLiveFields({});
      setLiveOcrBusy(false);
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
      .getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) video.srcObject = stream;

        const focusTrack = stream.getVideoTracks()[0] ?? null;
        focusTrackRef.current = focusTrack;
        if (focusTrack && typeof focusTrack.getCapabilities === 'function') {
          const capabilities = focusTrack.getCapabilities() as FocusCapabilities;
          const focusModes = capabilities.focusMode ?? [];
          focusModesRef.current = focusModes;
          const supportsContinuousFocus = focusModes.includes('continuous');
          setFocusAvailable(
            supportsContinuousFocus ||
              focusModes.includes('single-shot') ||
              focusModes.includes('manual'),
          );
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
        canvas.height = 180;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const recognizeLiveFrame = async () => {
          if (
            !active ||
            liveOcrInFlight ||
            liveOcrAttempts >= 8 ||
            !video?.videoWidth ||
            !video.videoHeight
          ) {
            return;
          }
          liveOcrInFlight = true;
          liveOcrAttempts += 1;
          lastLiveOcrAt = Date.now();
          setLiveOcrBusy(true);
          try {
            const preview = document.createElement('canvas');
            const sourceWidth = video.videoWidth * 0.82;
            const sourceHeight = video.videoHeight * 0.82;
            preview.width = Math.min(1280, Math.round(sourceWidth));
            preview.height = Math.round(preview.width * (sourceHeight / sourceWidth));
            preview
              .getContext('2d')
              ?.drawImage(
                video,
                video.videoWidth * 0.09,
                video.videoHeight * 0.09,
                sourceWidth,
                sourceHeight,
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
            setLiveFields((current) => {
              const next = { ...current };
              const writable = next as Record<string, string | undefined>;
              for (const [key, value] of Object.entries(result.fields ?? {})) {
                if (value) writable[key] = value;
              }
              return next;
            });
          } catch {
            // Live recognition is best-effort; the captured photo still uses full OCR.
          } finally {
            liveOcrInFlight = false;
            if (active) setLiveOcrBusy(false);
          }
        };
        qualityTimer = window.setInterval(() => {
          if (!active || !context || !video?.videoWidth || !video.videoHeight) return;
          const sourceX = video.videoWidth * 0.09;
          const sourceY = video.videoHeight * 0.09;
          const sourceWidth = video.videoWidth * 0.82;
          const sourceHeight = video.videoHeight * 0.82;
          context.drawImage(
            video,
            sourceX,
            sourceY,
            sourceWidth,
            sourceHeight,
            0,
            0,
            canvas.width,
            canvas.height,
          );
          const quality = analyzeDocumentFrame(
            context.getImageData(0, 0, canvas.width, canvas.height),
          );
          setFrameStatus(quality.status);
          if (quality.status === 'ready' && Date.now() - lastLiveOcrAt >= 2_200) {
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
      focusTrackRef.current = null;
      focusModesRef.current = [];
    };
  }, [documentKind, open]);

  const requestFocus = () => {
    const track = focusTrackRef.current;
    if (!track) return;
    const focusMode = focusModesRef.current.includes('single-shot') ? 'single-shot' : 'continuous';
    void track
      .applyConstraints({ advanced: [{ focusMode } as FocusConstraint] })
      .then(() => setFocusEnabled(true))
      .catch(() => setFocusEnabled(false));
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onCapture(new File([blob], `document-${Date.now()}.jpg`, { type: 'image/jpeg' }));
        onOpenChange(false);
      },
      'image/jpeg',
      0.92,
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) setError('');
        onOpenChange(next);
      }}
      title={`Сфотографировать: ${documentLabel}`}
      description="Расположите документ целиком внутри рамки, без бликов и обрезанных углов."
      className="max-w-3xl"
      footer={
        <div className="flex justify-end gap-2">
          {focusAvailable ? (
            <Button variant="soft" leadingIcon={<FiCrosshair aria-hidden />} onClick={requestFocus}>
              Навести фокус
            </Button>
          ) : null}
          <Button
            variant="secondary"
            leadingIcon={<FiX aria-hidden />}
            onClick={() => onOpenChange(false)}
          >
            Отмена
          </Button>
          <Button
            leadingIcon={<FiCamera aria-hidden />}
            onClick={capture}
            disabled={Boolean(error)}
          >
            Сделать снимок
          </Button>
        </div>
      }
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-md)] bg-black">
        <video ref={videoRef} autoPlay playsInline muted className="size-full object-cover" />
        <div
          data-testid="document-camera-guide"
          data-frame-status={frameStatus}
          className={`pointer-events-none absolute inset-[9%] rounded-xl border-[3px] transition-colors duration-200 ${
            frameStatus === 'ready'
              ? 'border-emerald-400 shadow-[0_0_0_999px_rgba(0,0,0,.38),0_0_24px_rgba(52,211,153,.65)]'
              : 'border-red-500 shadow-[0_0_0_999px_rgba(0,0,0,.48),0_0_24px_rgba(239,68,68,.55)]'
          }`}
        >
          <span
            className={`absolute top-3 left-3 rounded-full px-3 py-1.5 text-xs font-semibold text-white shadow-sm ${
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
          : focusAvailable
            ? 'Камера поддерживает фокусировку — при необходимости нажмите «Навести фокус».'
            : 'Эта камера не позволяет браузеру управлять фокусом. Держите документ неподвижно и немного измените расстояние.'}
      </p>
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">Данные из камеры</p>
          <span className="text-xs text-[var(--color-text-secondary)]">
            {liveOcrBusy ? 'Читаем документ…' : 'Зелёным — уже распознано'}
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {liveOcrFields[documentKind].map(({ key, label }) => {
            const value = liveFields[key];
            return (
              <div
                key={key}
                data-live-ocr-field
                className={`rounded-[var(--radius-sm)] border px-3 py-2 transition-colors duration-200 ${
                  value
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-[var(--color-text-primary)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]'
                }`}
              >
                <span className="block text-[11px] font-semibold tracking-wide uppercase">
                  {label}
                </span>
                <span className="mt-0.5 block min-h-5 text-sm font-medium">{value || 'Ищем…'}</span>
              </div>
            );
          })}
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--color-danger)]">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
