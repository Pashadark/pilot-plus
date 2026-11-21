import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  readSession: vi.fn(),
  run: vi.fn(),
  startTelegram: vi.fn(),
}));

vi.mock('@/services/auth/session', () => ({ readSession: mocks.readSession }));
vi.mock('@/modules/system-health/active-checks.server', () => ({
  runActiveSystemCheck: mocks.run,
}));
vi.mock('@/modules/system-health/telegram-system-check.server', () => ({
  startStaffTelegramCheck: mocks.startTelegram,
}));

import { POST } from './route';

function request(headers: Record<string, string> = {}) {
  return new Request('https://supapro.ru/api/system/checks/postgresql', {
    method: 'POST',
    headers: {
      origin: 'https://supapro.ru',
      'content-type': 'application/json',
      ...headers,
    },
    body: '{}',
  });
}

const context = (key: string) => ({ params: Promise.resolve({ key }) }) as never;

describe('active system check route', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [null, 401],
    [{ id: 'member', role: 'MEMBER' }, 403],
  ])('rejects unauthorized users before probing', async (user, status) => {
    mocks.readSession.mockResolvedValue(user);
    const response = await POST(request(), context('postgresql'));
    expect(response.status).toBe(status);
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it('rejects a cross-origin mutation', async () => {
    mocks.readSession.mockResolvedValue({ id: 'admin', role: 'SUPER_ADMIN' });
    const response = await POST(request({ origin: 'https://evil.test' }), context('postgresql'));
    expect(response.status).toBe(403);
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it('rejects an unknown key', async () => {
    mocks.readSession.mockResolvedValue({ id: 'admin', role: 'SUPER_ADMIN' });
    const response = await POST(request(), context('systemctl restart postgresql'));
    expect(response.status).toBe(404);
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it('returns an uncached safe result', async () => {
    mocks.readSession.mockResolvedValue({ id: 'admin', role: 'SUPER_ADMIN' });
    mocks.run.mockResolvedValue({
      key: 'postgresql',
      state: 'healthy',
      checkedAt: '2026-11-21T09:00:00.000Z',
      latencyMs: 4,
      message: 'Сервис доступен.',
      errorCode: null,
    });

    const response = await POST(request(), context('postgresql'));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(mocks.run).toHaveBeenCalledWith('postgresql', 'admin');
  });

  it('accepts the public same origin when Next.js receives the request behind Nginx', async () => {
    mocks.readSession.mockResolvedValue({ id: 'admin', role: 'SUPER_ADMIN' });
    mocks.run.mockResolvedValue({
      key: 'postgresql',
      state: 'healthy',
      checkedAt: '2026-11-21T09:00:00.000Z',
      latencyMs: 4,
      message: 'Сервис доступен.',
      errorCode: null,
    });

    const response = await POST(
      new Request('http://127.0.0.1:3001/api/system/checks/postgresql', {
        method: 'POST',
        headers: {
          host: 'supapro.ru',
          origin: 'https://supapro.ru',
          'x-forwarded-proto': 'https',
          'content-type': 'application/json',
        },
        body: '{}',
      }),
      context('postgresql'),
    );

    expect(response.status).toBe(200);
    expect(mocks.run).toHaveBeenCalledWith('postgresql', 'admin');
  });

  it('starts a real staff Telegram delivery check for the bot card', async () => {
    mocks.readSession.mockResolvedValue({
      id: 'admin',
      email: 'admin@supapro.ru',
      role: 'SUPER_ADMIN',
    });
    mocks.startTelegram.mockResolvedValue({
      key: 'bot-process',
      state: 'degraded',
      checkedAt: '2026-11-21T09:00:00.000Z',
      latencyMs: 0,
      message: 'Тестовое сообщение поставлено в очередь доставки.',
      errorCode: null,
      checkId: 'check-1',
      delivery: { status: 'pending' },
    });

    const response = await POST(request(), context('bot-process'));
    expect(response.status).toBe(200);
    expect(mocks.startTelegram).toHaveBeenCalledWith({
      id: 'admin',
      email: 'admin@supapro.ru',
    });
    expect(mocks.run).not.toHaveBeenCalled();
  });
});
