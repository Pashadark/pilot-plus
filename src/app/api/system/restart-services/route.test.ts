import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ readSession: vi.fn(), requestRestart: vi.fn() }));

vi.mock('@/services/auth/session', () => ({ readSession: mocks.readSession }));
vi.mock('@/modules/system-health/restart-services.server', () => ({
  requestServiceRestart: mocks.requestRestart,
}));

import { POST } from './route';

function request(body: unknown = { confirmation: 'ПЕРЕЗАПУСТИТЬ' }, origin = 'https://supapro.ru') {
  return new Request('https://supapro.ru/api/system/restart-services', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('service restart request route', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [null, 401],
    [{ id: 'member', role: 'MEMBER' }, 403],
  ])('requires a super administrator', async (user, status) => {
    mocks.readSession.mockResolvedValue(user);
    expect((await POST(request())).status).toBe(status);
    expect(mocks.requestRestart).not.toHaveBeenCalled();
  });

  it('rejects cross-origin requests and an invalid phrase', async () => {
    mocks.readSession.mockResolvedValue({
      id: 'admin',
      email: 'admin@supapro.ru',
      role: 'SUPER_ADMIN',
    });
    expect((await POST(request(undefined, 'https://evil.test'))).status).toBe(403);
    expect((await POST(request({ confirmation: 'да' }))).status).toBe(400);
    expect(mocks.requestRestart).not.toHaveBeenCalled();
  });

  it('returns 202 with a private uncached request status', async () => {
    const user = { id: 'admin', email: 'admin@supapro.ru', role: 'SUPER_ADMIN' };
    mocks.readSession.mockResolvedValue(user);
    mocks.requestRestart.mockResolvedValue({
      requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
      state: 'accepted',
      requestedAt: '2026-11-21T09:00:00.000Z',
      updatedAt: '2026-11-21T09:00:00.000Z',
      errorCode: null,
    });
    const response = await POST(request());
    expect(response.status).toBe(202);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(mocks.requestRestart).toHaveBeenCalledWith({
      confirmation: 'ПЕРЕЗАПУСТИТЬ',
      actor: { id: user.id, email: user.email },
    });
  });

  it('accepts the public same origin when Next.js receives the request behind Nginx', async () => {
    const user = { id: 'admin', email: 'admin@supapro.ru', role: 'SUPER_ADMIN' };
    mocks.readSession.mockResolvedValue(user);
    mocks.requestRestart.mockResolvedValue({
      requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
      state: 'accepted',
      requestedAt: '2026-11-21T09:00:00.000Z',
      updatedAt: '2026-11-21T09:00:00.000Z',
      errorCode: null,
    });

    const response = await POST(
      new Request('http://127.0.0.1:3001/api/system/restart-services', {
        method: 'POST',
        headers: {
          host: 'supapro.ru',
          origin: 'https://supapro.ru',
          'x-forwarded-proto': 'https',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ confirmation: 'ПЕРЕЗАПУСТИТЬ' }),
      }),
    );

    expect(response.status).toBe(202);
    expect(mocks.requestRestart).toHaveBeenCalled();
  });

  it('maps the global cooldown to 429', async () => {
    mocks.readSession.mockResolvedValue({
      id: 'admin',
      email: 'admin@supapro.ru',
      role: 'SUPER_ADMIN',
    });
    mocks.requestRestart.mockRejectedValue(new Error('RESTART_COOLDOWN'));
    expect((await POST(request())).status).toBe(429);
  });
});
