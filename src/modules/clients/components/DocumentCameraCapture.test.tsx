// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DocumentCameraCapture } from './DocumentCameraCapture';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DocumentCameraCapture', () => {
  it('включает живую камеру компьютера и показывает рамку документа', async () => {
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const view = render(
      <DocumentCameraCapture
        open
        onOpenChange={vi.fn()}
        documentLabel="Основной разворот паспорта"
        onCapture={vi.fn()}
      />,
    );

    await waitFor(() => expect(getUserMedia).toHaveBeenCalledOnce());
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: 'environment', width: { ideal: 1920 } },
      audio: false,
    });
    expect(screen.getByText('Все четыре угла должны быть видны')).toBeTruthy();
    expect(view.container.querySelector('video')?.srcObject).toBe(stream);

    view.unmount();
    expect(stop).toHaveBeenCalledOnce();
  });
});
