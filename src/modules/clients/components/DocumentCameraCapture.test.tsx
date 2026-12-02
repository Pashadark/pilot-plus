// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DocumentCameraCapture } from './DocumentCameraCapture';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DocumentCameraCapture', () => {
  it('включает живую камеру компьютера и показывает рамку документа', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const stop = vi.fn();
    const applyConstraints = vi.fn().mockResolvedValue(undefined);
    const videoTrack = {
      stop,
      getCapabilities: () => ({ focusMode: ['manual', 'continuous'] }),
      applyConstraints,
    };
    const stream = {
      getTracks: () => [videoTrack],
      getVideoTracks: () => [videoTrack],
    } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const view = render(
      <DocumentCameraCapture
        open
        documentKind="PASSPORT_MAIN"
        onOpenChange={vi.fn()}
        documentLabel="Основной разворот паспорта"
        onCapture={vi.fn()}
      />,
    );

    await waitFor(() => expect(getUserMedia).toHaveBeenCalledOnce());
    expect(getUserMedia).toHaveBeenCalledWith({
      video: {
        facingMode: 'environment',
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 30, max: 30 },
      },
      audio: false,
    });
    expect(screen.getByText('Документ не виден')).toBeTruthy();
    const dialog = screen.getByRole('dialog');
    expect(dialog.style.maxWidth).toBe('min(96vw, 72rem)');
    expect(dialog.style.background).toBe('transparent');
    expect(dialog.style.border).toBe('0px');
    expect(dialog.style.boxShadow).toBe('none');
    expect(dialog.style.padding).toBe('0px');
    expect(dialog.querySelector('footer')).toBeNull();
    expect(screen.getByTestId('document-camera-layout').className).toContain(
      'lg:grid-cols-[minmax(0,3fr)_minmax(20rem,2fr)]',
    );
    expect(screen.getByTestId('document-camera-card').className).toContain(
      'bg-[var(--color-surface)]',
    );
    expect(screen.getByTestId('document-camera-card').className).toContain('shadow-');
    expect(screen.getByTestId('document-camera-fields').className).toContain(
      'bg-[var(--color-surface)]',
    );
    expect(screen.getByTestId('document-camera-fields').className).toContain('shadow-');
    expect(screen.queryByRole('button', { name: 'Сделать снимок' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Навести фокус' })).toBeNull();
    expect(
      within(screen.getByTestId('document-camera-fields')).getByRole('button', { name: 'Отмена' }),
    ).toBeTruthy();
    const guide = screen.getByTestId('document-camera-guide');
    expect(guide.getAttribute('data-document-orientation')).toBe('portrait');
    expect(guide.className).toContain('border-red-500');
    expect(within(guide).getByText('Документ не виден')).toBeTruthy();
    expect(view.container.querySelector('video')?.srcObject).toBe(stream);
    await waitFor(() =>
      expect(applyConstraints).toHaveBeenCalledWith({
        advanced: [{ focusMode: 'continuous' }],
      }),
    );

    view.unmount();
    expect(stop).toHaveBeenCalledOnce();
  });

  it('оставляет водительское удостоверение в горизонтальной рамке', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const videoTrack = { stop: vi.fn(), getCapabilities: () => ({}), applyConstraints: vi.fn() };
    const stream = {
      getTracks: () => [videoTrack],
      getVideoTracks: () => [videoTrack],
    } as unknown as MediaStream;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });

    render(
      <DocumentCameraCapture
        open
        documentKind="DRIVER_LICENSE"
        onOpenChange={vi.fn()}
        documentLabel="Водительское удостоверение"
        onCapture={vi.fn()}
      />,
    );

    await waitFor(() =>
      expect(
        screen.getByTestId('document-camera-guide').getAttribute('data-document-orientation'),
      ).toBe('landscape'),
    );
  });

  it('не делает рамку зелёной только из-за хорошего качества кадра', async () => {
    const data = new Uint8ClampedArray(240 * 180 * 4);
    for (let index = 0; index < data.length; index += 4) {
      const luminance = (index / 4) % 2 === 0 ? 70 : 190;
      data[index] = luminance;
      data[index + 1] = luminance;
      data[index + 2] = luminance;
      data[index + 3] = 255;
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => ({ data, width: 240, height: 180 }),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
      callback(null);
    });

    const videoTrack = {
      stop: vi.fn(),
      getCapabilities: () => ({}),
      applyConstraints: vi.fn(),
    };
    const stream = {
      getTracks: () => [videoTrack],
      getVideoTracks: () => [videoTrack],
    } as unknown as MediaStream;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });

    const view = render(
      <DocumentCameraCapture
        open
        documentKind="DRIVER_LICENSE"
        onOpenChange={vi.fn()}
        documentLabel="Водительское удостоверение"
        onCapture={vi.fn()}
      />,
    );
    const video = view.container.querySelector('video');
    expect(video).toBeTruthy();
    Object.defineProperty(video, 'videoWidth', { configurable: true, value: 1280 });
    Object.defineProperty(video, 'videoHeight', { configurable: true, value: 720 });

    await waitFor(
      () => {
        const guide = screen.getByTestId('document-camera-guide');
        expect(guide.getAttribute('data-frame-status')).toBe('reading');
        expect(guide.className).toContain('border-red-500');
      },
      { timeout: 1_500 },
    );
    expect(screen.getByText('Читаем документ…')).toBeTruthy();
  });

  it('подсвечивает бледно-зелёным строки, уже прочитанные из живого кадра', async () => {
    const data = new Uint8ClampedArray(240 * 180 * 4);
    for (let index = 0; index < data.length; index += 4) {
      const luminance = 130;
      data[index] = luminance;
      data[index + 1] = luminance;
      data[index + 2] = luminance;
      data[index + 3] = 255;
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => ({ data, width: 240, height: 180 }),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
      callback(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }));
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ fields: { lastName: 'ИВАНОВ', firstName: 'ИВАН' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const videoTrack = {
      stop: vi.fn(),
      getCapabilities: () => ({}),
      applyConstraints: vi.fn(),
    };
    const stream = {
      getTracks: () => [videoTrack],
      getVideoTracks: () => [videoTrack],
    } as unknown as MediaStream;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });

    const onCapture = vi.fn();
    const view = render(
      <DocumentCameraCapture
        open
        documentKind="PASSPORT_MAIN"
        onOpenChange={vi.fn()}
        documentLabel="Основной разворот паспорта"
        onCapture={onCapture}
      />,
    );
    const video = view.container.querySelector('video');
    Object.defineProperty(video, 'videoWidth', { configurable: true, value: 1280 });
    Object.defineProperty(video, 'videoHeight', { configurable: true, value: 720 });

    const recognized = await screen.findByText('ИВАНОВ', {}, { timeout: 4_000 });
    expect(recognized.closest('[data-live-ocr-field]')?.className).toContain('bg-emerald-500/15');
    expect(screen.getByText('Фамилия')).toBeTruthy();
    expect(screen.getByTestId('document-camera-guide').className).toContain('border-red-500');
    const highlight = screen
      .getByTestId('document-camera-guide')
      .querySelector('[data-ocr-highlight="lastName"]');
    expect(highlight?.className).toContain('bg-emerald-300/25');
    expect(highlight?.className).not.toContain('border');
    expect(highlight?.className).not.toContain('shadow');
    expect(screen.getByText(/Время сканирования:/)).toBeTruthy();
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2), {
      timeout: 1_900,
    });
    expect(onCapture).not.toHaveBeenCalled();
  });

  it('автоматически сохраняет полностью распознанный документ ровно один раз', async () => {
    const data = new Uint8ClampedArray(240 * 180 * 4);
    for (let index = 0; index < data.length; index += 4) {
      const luminance = (index / 4) % 2 === 0 ? 70 : 190;
      data[index] = luminance;
      data[index + 1] = luminance;
      data[index + 2] = luminance;
      data[index + 3] = 255;
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => ({ data, width: 240, height: 180 }),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
      callback(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }));
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            fields: {
              lastName: 'ИВАНОВ',
              firstName: 'ИВАН',
              middleName: 'ИВАНОВИЧ',
              birthDate: '1990-07-15',
              passportSeries: '4512',
              passportNumber: '346678',
              passportIssuedAt: '2012-08-20',
              passportDivisionCode: '770-001',
              passportIssuedBy: 'ОТДЕЛОМ МВД РОССИИ ПО ГОРОДУ',
            },
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        ),
      ),
    );
    const videoTrack = {
      stop: vi.fn(),
      getCapabilities: () => ({}),
      applyConstraints: vi.fn(),
    };
    const stream = {
      getTracks: () => [videoTrack],
      getVideoTracks: () => [videoTrack],
    } as unknown as MediaStream;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });
    const onCapture = vi.fn();
    const onOpenChange = vi.fn();

    const view = render(
      <DocumentCameraCapture
        open
        documentKind="PASSPORT_MAIN"
        onOpenChange={onOpenChange}
        documentLabel="Основной разворот паспорта"
        onCapture={onCapture}
      />,
    );
    const video = view.container.querySelector('video');
    Object.defineProperty(video, 'videoWidth', { configurable: true, value: 1280 });
    Object.defineProperty(video, 'videoHeight', { configurable: true, value: 720 });

    await screen.findByText(
      'Все данные распознаны — сохраняем автоматически',
      {},
      { timeout: 4_000 },
    );
    await waitFor(() => expect(onCapture).toHaveBeenCalledOnce(), { timeout: 4_000 });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(onCapture).toHaveBeenCalledOnce();
  });

  it('считает OCR надёжнее локальной оценки резкости и делает рамку зелёной', async () => {
    const data = new Uint8ClampedArray(240 * 180 * 4).fill(130);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => ({ data, width: 240, height: 180 }),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
      callback(new Blob([new Uint8Array([1])], { type: 'image/jpeg' }));
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            fields: {
              lastName: 'ИВАНОВ',
              firstName: 'ИВАН',
              middleName: 'ИВАНОВИЧ',
              birthDate: '1990-07-15',
              passportSeries: '4512',
              passportNumber: '346678',
              passportIssuedAt: '2012-08-20',
              passportDivisionCode: '770-001',
              passportIssuedBy: 'ГУ МВД РОССИИ ПО Г. МОСКВЕ',
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );
    const track = { stop: vi.fn(), getCapabilities: () => ({}), applyConstraints: vi.fn() };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [track],
          getVideoTracks: () => [track],
        }),
      },
    });

    const view = render(
      <DocumentCameraCapture
        open
        documentKind="PASSPORT_MAIN"
        onOpenChange={vi.fn()}
        documentLabel="Паспорт"
        onCapture={vi.fn()}
      />,
    );
    const video = view.container.querySelector('video');
    Object.defineProperty(video, 'videoWidth', { configurable: true, value: 1280 });
    Object.defineProperty(video, 'videoHeight', { configurable: true, value: 720 });

    await waitFor(
      () => expect(screen.getByTestId('document-camera-guide').className).toContain('border-emerald'),
      { timeout: 4_000 },
    );
    expect(screen.getByText('Документ виден хорошо')).toBeTruthy();
  });

  it('очищает старые поля и подсветку, когда документ убрали из кадра', async () => {
    const data = new Uint8ClampedArray(240 * 180 * 4).fill(130);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => ({ data, width: 240, height: 180 }),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
      callback(new Blob([new Uint8Array([1])], { type: 'image/jpeg' }));
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ fields: { lastName: 'ИВАНОВ' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValue(
        new Response(JSON.stringify({ fields: {} }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const track = { stop: vi.fn(), getCapabilities: () => ({}), applyConstraints: vi.fn() };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [track],
          getVideoTracks: () => [track],
        }),
      },
    });

    const view = render(
      <DocumentCameraCapture
        open
        documentKind="PASSPORT_MAIN"
        onOpenChange={vi.fn()}
        documentLabel="Паспорт"
        onCapture={vi.fn()}
      />,
    );
    const video = view.container.querySelector('video');
    Object.defineProperty(video, 'videoWidth', { configurable: true, value: 1280 });
    Object.defineProperty(video, 'videoHeight', { configurable: true, value: 720 });

    await screen.findByText('ИВАНОВ', {}, { timeout: 4_000 });
    await waitFor(() => expect(screen.queryByText('ИВАНОВ')).toBeNull(), { timeout: 5_000 });
    expect(
      screen
        .getByTestId('document-camera-guide')
        .querySelector('[data-ocr-highlight="lastName"]'),
    ).toBeNull();
  });

  it('показывает четыре этапа сканирования справа от камеры', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const track = { stop: vi.fn(), getCapabilities: () => ({}), applyConstraints: vi.fn() };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [track],
          getVideoTracks: () => [track],
        }),
      },
    });

    render(
      <DocumentCameraCapture
        open
        documentKind="PASSPORT_REGISTRATION"
        onOpenChange={vi.fn()}
        documentLabel="Прописка"
        onCapture={vi.fn()}
        workflowSteps={[
          { key: 'passport', label: 'Паспорт', complete: true, active: false },
          { key: 'registration', label: 'Прописка', complete: false, active: true },
          { key: 'license-front', label: 'Права', complete: false, active: false },
          { key: 'license-back', label: 'Обратная сторона', complete: false, active: false },
        ]}
      />,
    );

    const fields = screen.getByTestId('document-camera-fields');
    expect(within(fields).getByText('Паспорт')).toBeTruthy();
    expect(within(fields).getByText('Прописка')).toBeTruthy();
    expect(within(fields).getByText('Права')).toBeTruthy();
    expect(within(fields).getByText('Обратная сторона')).toBeTruthy();
    expect(within(fields).getByTestId('scan-step-passport').textContent).toContain('✓');
  });
});
