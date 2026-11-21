// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ServiceRestartPanel } from './ServiceRestartPanel';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ServiceRestartPanel', () => {
  it('requires the exact phrase before requesting a scoped restart', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
          state: 'accepted',
          requestedAt: '2026-11-21T09:00:00.000Z',
          updatedAt: '2026-11-21T09:00:00.000Z',
          errorCode: null,
        }),
        { status: 202, headers: { 'content-type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetcher);
    render(<ServiceRestartPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Перезапустить сервисы' }));
    const submit = screen.getByRole('button', { name: 'Подтвердить перезапуск' });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Фраза подтверждения'), {
      target: { value: 'ПЕРЕЗАПУСТИТЬ' },
    });
    fireEvent.click(submit);

    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    expect(fetcher).toHaveBeenCalledWith(
      '/api/system/restart-services',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ confirmation: 'ПЕРЕЗАПУСТИТЬ' }),
      }),
    );
    expect((await screen.findByRole('status')).textContent).toContain('Запрос принят');
  });
});
