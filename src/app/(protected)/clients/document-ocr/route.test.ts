import { beforeEach, describe, expect, it, vi } from 'vitest';

const routeMocks = vi.hoisted(() => ({
  createPreview: vi.fn(async () => new Uint8Array([137, 80, 78, 71])),
  createCandidates: vi.fn(async () => []),
  parse: vi.fn(() => ({ lastName: 'ИВАНОВ' })),
}));

vi.mock('node:child_process', () => ({
  spawn: vi.fn(() => {
    const child = {
      stdout: {
        on(event: string, callback: (chunk: Uint8Array) => void) {
          if (event === 'data') callback(Buffer.from('ФАМИЛИЯ ИВАНОВ'));
          return child.stdout;
        },
      },
      stderr: { on: vi.fn() },
      on(event: string, callback: (code: number) => void) {
        if (event === 'close') queueMicrotask(() => callback(0));
        return child;
      },
      kill: vi.fn(),
    };
    return child;
  }),
}));

vi.mock('@/modules/clients/client-ocr-image', () => ({
  createClientOcrPreviewImage: routeMocks.createPreview,
  createClientOcrImageCandidates: routeMocks.createCandidates,
  createClientOcrNumberCandidates: vi.fn(async () => []),
  extractRussianPassportPortrait: vi.fn(async () => new Uint8Array()),
}));

vi.mock('@/modules/clients/document-ocr', () => ({
  isClientOcrDocumentKind: (value: unknown) =>
    value === 'PASSPORT_MAIN' || value === 'PASSPORT_REGISTRATION' || value === 'DRIVER_LICENSE',
  parseClientDocumentOcr: routeMocks.parse,
  mergeClientOcrSupplementalTexts: vi.fn(() => ({})),
  recognizeBestClientOcrCandidate: vi.fn(),
}));

vi.mock('@/modules/clients/access', () => ({
  getClientAccess: vi.fn().mockResolvedValue({
    scope: 'SYSTEM',
    companyIds: [],
    user: { id: 'user-1', email: 'admin@supapro.ru' },
  }),
}));

vi.mock('@/modules/client-documents/file-validation', () => ({
  maxUploadedFileBytes: 15 * 1024 * 1024,
  validateUploadedFile: vi.fn(() => ({ mime: 'image/png', extension: 'png', bytes: 4 })),
}));

import { POST } from './route';

function request(documentKind?: string, mode?: string) {
  const formData = new FormData();
  formData.set('file', new File([new Uint8Array([1, 2, 3, 4])], 'document.png'));
  if (documentKind) formData.set('documentKind', documentKind);
  if (mode) formData.set('mode', mode);
  return new Request('http://localhost/clients/document-ocr', {
    method: 'POST',
    body: formData,
  });
}

describe('client document OCR route', () => {
  beforeEach(() => vi.clearAllMocks());

  it('отклоняет запрос без типа документа до запуска OCR', async () => {
    const response = await POST(request());

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'Неизвестный тип документа.' });
  });

  it('отклоняет неизвестный тип документа до запуска OCR', async () => {
    const response = await POST(request('UNKNOWN'));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'Неизвестный тип документа.' });
  });

  it('для живой камеры распознаёт один текущий кадр без полного перебора поворотов', async () => {
    const response = await POST(request('PASSPORT_MAIN', 'live'));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ fields: { lastName: 'ИВАНОВ' } });
    expect(routeMocks.createPreview).toHaveBeenCalledOnce();
    expect(routeMocks.createCandidates).not.toHaveBeenCalled();
    expect(routeMocks.parse).toHaveBeenCalledWith('PASSPORT_MAIN', 'ФАМИЛИЯ ИВАНОВ');
  });
});
