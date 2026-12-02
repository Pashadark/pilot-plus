import { describe, expect, it } from 'vitest';

import { analyzeDocumentFrame, documentFrameMessages } from './document-camera-quality';

function frame(width: number, height: number, luminanceAt: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const luminance = luminanceAt(x, y);
      data[offset] = luminance;
      data[offset + 1] = luminance;
      data[offset + 2] = luminance;
      data[offset + 3] = 255;
    }
  }
  return { data, width, height };
}

describe('analyzeDocumentFrame', () => {
  it('даёт короткие подсказки для расстояния и фокуса прямо в камере', () => {
    expect(documentFrameMessages.waiting).toBe('Поместите документ в рамку');
    expect(documentFrameMessages['not-aligned']).toContain('Поднесите ближе');
    expect(documentFrameMessages['too-bright']).toContain('Отодвиньте');
    expect(documentFrameMessages.blurred).toContain('Не двигайте');
  });

  it('помечает резкий документ, заполняющий все четыре части рамки, как готовый', () => {
    const image = frame(40, 30, (x, y) => ((x + y) % 2 === 0 ? 70 : 190));

    expect(analyzeDocumentFrame(image).status).toBe('ready');
  });

  it('не разрешает снимок, когда документ размыт', () => {
    const image = frame(40, 30, () => 130);

    expect(analyzeDocumentFrame(image).status).toBe('blurred');
  });

  it('просит выровнять документ, если одна часть рамки остаётся пустой', () => {
    const image = frame(40, 30, (x, y) => {
      if (x < 20 && y < 15) return 5;
      return (x + y) % 2 === 0 ? 70 : 190;
    });

    expect(analyzeDocumentFrame(image).status).toBe('not-aligned');
  });

  it('сообщает о недостаточном освещении', () => {
    const image = frame(40, 30, () => 12);

    expect(analyzeDocumentFrame(image).status).toBe('too-dark');
  });
});
