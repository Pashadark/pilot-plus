import { describe, expect, it } from 'vitest';

import { getDocumentCameraGuide, getDocumentCameraSourceRect } from './document-camera-guide';

describe('document camera guide', () => {
  it('uses a centered vertical frame for both passport pages', () => {
    for (const kind of ['PASSPORT_MAIN', 'PASSPORT_REGISTRATION'] as const) {
      const guide = getDocumentCameraGuide(kind);
      const source = getDocumentCameraSourceRect({
        kind,
        videoWidth: 1920,
        videoHeight: 1080,
        viewportWidth: 800,
        viewportHeight: 600,
      });

      expect(guide.orientation).toBe('portrait');
      expect(guide.aspectRatio).toBeCloseTo(0.704, 3);
      expect(source.width).toBeLessThan(source.height);
      expect(source.width / source.height).toBeCloseTo(0.704, 3);
      expect(source.x + source.width / 2).toBeCloseTo(960, 1);
      expect(source.y + source.height / 2).toBeCloseTo(540, 1);
    }
  });

  it('uses a centered horizontal card frame for both sides of a driver licence', () => {
    for (const kind of ['DRIVER_LICENSE', 'DRIVER_LICENSE_BACK'] as const) {
      const guide = getDocumentCameraGuide(kind);
      const source = getDocumentCameraSourceRect({
        kind,
        videoWidth: 1920,
        videoHeight: 1080,
        viewportWidth: 800,
        viewportHeight: 600,
      });

      expect(guide.orientation).toBe('landscape');
      expect(guide.aspectRatio).toBeCloseTo(1.586, 3);
      expect(source.width).toBeGreaterThan(source.height);
      expect(source.width / source.height).toBeCloseTo(1.586, 3);
    }
  });
});
