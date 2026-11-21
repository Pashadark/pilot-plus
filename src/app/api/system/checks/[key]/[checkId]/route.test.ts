import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ readSession: vi.fn(), get: vi.fn() }));

vi.mock('@/services/auth/session', () => ({ readSession: mocks.readSession }));
vi.mock('@/modules/system-health/telegram-system-check.server', () => ({
  getStaffTelegramCheck: mocks.get,
}));

import { GET } from './route';

const request = new Request(
  'https://supapro.ru/api/system/checks/bot-process/6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
);
const context = (key = 'bot-process', checkId = '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d') =>
  ({ params: Promise.resolve({ key, checkId }) }) as never;

describe('Telegram system check polling route', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [null, 401],
    [{ id: 'member', email: 'm@supapro.ru', role: 'MEMBER' }, 403],
  ])('rejects unauthorized users', async (user, status) => {
    mocks.readSession.mockResolvedValue(user);
    const response = await GET(request, context());
    expect(response.status).toBe(status);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('rejects unsupported check keys and malformed ids', async () => {
    mocks.readSession.mockResolvedValue({
      id: 'admin',
      email: 'admin@supapro.ru',
      role: 'SUPER_ADMIN',
    });
    expect((await GET(request, context('postgresql'))).status).toBe(404);
    expect((await GET(request, context('bot-process', '../secret'))).status).toBe(404);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown or foreign check', async () => {
    mocks.readSession.mockResolvedValue({
      id: 'admin',
      email: 'admin@supapro.ru',
      role: 'SUPER_ADMIN',
    });
    mocks.get.mockResolvedValue(null);
    const response = await GET(request, context());
    expect(response.status).toBe(404);
  });

  it('returns only the normalized uncached delivery result', async () => {
    const actor = { id: 'admin', email: 'admin@supapro.ru', role: 'SUPER_ADMIN' };
    mocks.readSession.mockResolvedValue(actor);
    mocks.get.mockResolvedValue({
      key: 'bot-process',
      state: 'healthy',
      checkedAt: '2026-11-21T09:00:00.000Z',
      latencyMs: 0,
      message: 'Тестовое сообщение доставлено в рабочую группу.',
      errorCode: null,
      checkId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
      delivery: { status: 'sent' },
    });

    const response = await GET(request, context());
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(mocks.get).toHaveBeenCalledWith(
      '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
      { id: actor.id, email: actor.email },
    );
    expect(await response.json()).not.toHaveProperty('payload');
  });
});
