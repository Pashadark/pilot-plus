import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ readSession: vi.fn(), readStatus: vi.fn() }));

vi.mock('@/services/auth/session', () => ({ readSession: mocks.readSession }));
vi.mock('@/modules/system-health/restart-services.server', () => ({
  readServiceRestartStatus: mocks.readStatus,
}));

import { GET } from './route';

const request = new Request(
  'https://supapro.ru/api/system/restart-services/6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
);
const context = (requestId = '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d') =>
  ({ params: Promise.resolve({ requestId }) }) as never;

describe('service restart status route', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [null, 401],
    [{ id: 'member', role: 'MEMBER' }, 403],
  ])('requires a super administrator', async (user, status) => {
    mocks.readSession.mockResolvedValue(user);
    expect((await GET(request, context())).status).toBe(status);
    expect(mocks.readStatus).not.toHaveBeenCalled();
  });

  it('returns 404 for malformed or unknown request ids', async () => {
    mocks.readSession.mockResolvedValue({ id: 'admin', role: 'SUPER_ADMIN' });
    mocks.readStatus.mockResolvedValue(null);
    expect((await GET(request, context('../etc/passwd'))).status).toBe(404);
    expect((await GET(request, context())).status).toBe(404);
  });

  it('returns only normalized uncached status', async () => {
    mocks.readSession.mockResolvedValue({ id: 'admin', role: 'SUPER_ADMIN' });
    mocks.readStatus.mockResolvedValue({
      requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
      state: 'healthy',
      requestedAt: '2026-11-21T09:00:00.000Z',
      updatedAt: '2026-11-21T09:00:20.000Z',
      errorCode: null,
    });
    const response = await GET(request, context());
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).not.toHaveProperty('actorUserId');
  });
});
