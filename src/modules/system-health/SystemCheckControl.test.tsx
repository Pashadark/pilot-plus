// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SystemCheckControl } from './SystemCheckControl';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('SystemCheckControl', () => {
  it('runs the selected component check and renders the result in place', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          key: 'postgresql',
          state: 'healthy',
          checkedAt: '2026-11-21T09:00:00.000Z',
          latencyMs: 7,
          message: 'PostgreSQL отвечает.',
          errorCode: null,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetcher);
    render(<SystemCheckControl checkKey="postgresql" />);

    fireEvent.click(screen.getByRole('button', { name: 'Проверить PostgreSQL' }));
    await screen.findByText('PostgreSQL отвечает.');
    expect(fetcher).toHaveBeenCalledWith(
      '/api/system/checks/postgresql',
      expect.objectContaining({ method: 'POST', body: '{}' }),
    );
    expect(screen.getByText('7 мс')).toBeTruthy();
  });

  it('shows a safe error when the check endpoint fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 503 })));
    render(<SystemCheckControl checkKey="redis" />);
    fireEvent.click(screen.getByRole('button', { name: 'Проверить Redis' }));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toContain('Не удалось выполнить проверку.'),
    );
  });
});
