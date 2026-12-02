'use client';

import { useEffect, useRef, useState } from 'react';
import { FiCamera, FiX } from 'react-icons/fi';

import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Overlays';

export function DocumentCameraCapture({
  open,
  onOpenChange,
  documentLabel,
  onCapture,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  documentLabel: string;
  onCapture(file: File): void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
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
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => setError('Не удалось включить камеру. Разрешите доступ в настройках браузера.'));
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [open]);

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
          className="pointer-events-none absolute inset-[9%] rounded-xl border-2 border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,.42)]"
        >
          <span className="absolute -top-7 left-0 text-xs font-semibold text-white">
            Все четыре угла должны быть видны
          </span>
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
