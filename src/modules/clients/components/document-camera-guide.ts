import type { ClientOcrDocumentKind } from '@/modules/clients/document-ocr';

const passportPageAspectRatio = 88 / 125;
const driverLicenseAspectRatio = 85.6 / 53.98;

export type DocumentCameraGuide = {
  orientation: 'portrait' | 'landscape';
  aspectRatio: number;
  sizeFraction: number;
};

export function getDocumentCameraGuide(kind: ClientOcrDocumentKind): DocumentCameraGuide {
  if (kind === 'DRIVER_LICENSE' || kind === 'DRIVER_LICENSE_BACK') {
    return {
      orientation: 'landscape',
      aspectRatio: driverLicenseAspectRatio,
      sizeFraction: 0.84,
    };
  }

  return {
    orientation: 'portrait',
    aspectRatio: passportPageAspectRatio,
    sizeFraction: 0.82,
  };
}

export function getDocumentCameraSourceRect({
  kind,
  videoWidth,
  videoHeight,
  viewportWidth,
  viewportHeight,
}: {
  kind: ClientOcrDocumentKind;
  videoWidth: number;
  videoHeight: number;
  viewportWidth: number;
  viewportHeight: number;
}) {
  const guide = getDocumentCameraGuide(kind);
  const guideWidth =
    guide.orientation === 'portrait'
      ? viewportHeight * guide.sizeFraction * guide.aspectRatio
      : viewportWidth * guide.sizeFraction;
  const guideHeight =
    guide.orientation === 'portrait'
      ? viewportHeight * guide.sizeFraction
      : guideWidth / guide.aspectRatio;
  const guideX = (viewportWidth - guideWidth) / 2;
  const guideY = (viewportHeight - guideHeight) / 2;

  const coverScale = Math.max(viewportWidth / videoWidth, viewportHeight / videoHeight);
  const hiddenX = (videoWidth * coverScale - viewportWidth) / 2;
  const hiddenY = (videoHeight * coverScale - viewportHeight) / 2;

  return {
    x: (guideX + hiddenX) / coverScale,
    y: (guideY + hiddenY) / coverScale,
    width: guideWidth / coverScale,
    height: guideHeight / coverScale,
  };
}
