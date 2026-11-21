import { describe, expect, it, vi } from 'vitest';

import { createServiceRestartController } from './restart-services.server';

const actor = { id: 'admin-1', email: 'admin@supapro.ru' };

function dependencies() {
  return {
    root: 'C:\\supapro-control',
    now: vi.fn(() => new Date('2026-11-21T09:00:00.000Z')),
    createRequestId: vi.fn(() => '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d'),
    writeFile: vi.fn(),
    rename: vi.fn(),
    readFile: vi.fn(),
    audit: vi.fn(),
  };
}

describe('Supa Pro service restart controller', () => {
  it('requires the exact confirmation phrase', async () => {
    const deps = dependencies();
    const controller = createServiceRestartController(deps);
    await expect(controller.request({ confirmation: 'перезагрузить', actor })).rejects.toThrow(
      'RESTART_CONFIRMATION_INVALID',
    );
    expect(deps.writeFile).not.toHaveBeenCalled();
  });

  it('atomically writes a private fixed-scope restart request and audit record', async () => {
    const deps = dependencies();
    const controller = createServiceRestartController(deps);
    await expect(
      controller.request({ confirmation: 'ПЕРЕЗАПУСТИТЬ', actor }),
    ).resolves.toMatchObject({
      requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
      state: 'accepted',
    });

    expect(deps.writeFile).toHaveBeenCalledWith(
      expect.stringMatching(/\.tmp$/u),
      JSON.stringify({
        requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
        requestedAt: '2026-11-21T09:00:00.000Z',
        actorUserId: 'admin-1',
      }),
      { encoding: 'utf8', mode: 0o600, flag: 'wx' },
    );
    expect(deps.rename).toHaveBeenCalledWith(
      expect.stringMatching(/\.tmp$/u),
      expect.stringMatching(/6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d\.request\.json$/u),
    );
    expect(deps.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor,
        changes: { operation: 'restart-supapro-services', status: 'accepted' },
      }),
    );
  });

  it('enforces a global 60-second cooldown', async () => {
    const deps = dependencies();
    const controller = createServiceRestartController(deps);
    await controller.request({ confirmation: 'ПЕРЕЗАПУСТИТЬ', actor });
    await expect(
      controller.request({ confirmation: 'ПЕРЕЗАПУСТИТЬ', actor }),
    ).rejects.toThrow('RESTART_COOLDOWN');
    expect(deps.writeFile).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed request ids before reading files', async () => {
    const deps = dependencies();
    const controller = createServiceRestartController(deps);
    await expect(controller.read('../etc/passwd')).resolves.toBeNull();
    expect(deps.readFile).not.toHaveBeenCalled();
  });

  it('returns accepted while a valid request has no status file', async () => {
    const deps = dependencies();
    deps.readFile
      .mockResolvedValueOnce(
        JSON.stringify({
          requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
          requestedAt: '2026-11-21T09:00:00.000Z',
          actorUserId: 'admin-1',
        }),
      )
      .mockRejectedValueOnce(Object.assign(new Error('missing'), { code: 'ENOENT' }));
    const controller = createServiceRestartController(deps);

    await expect(
      controller.read('6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d'),
    ).resolves.toMatchObject({ state: 'accepted', errorCode: null });
  });

  it.each([
    ['not-json', 'RESTART_STATUS_INVALID'],
    [
      JSON.stringify({
        state: 'healthy',
        updatedAt: '2026-11-21T08:40:00.000Z',
      }),
      'RESTART_STATUS_STALE',
    ],
  ])('turns malformed or stale status into a safe failure', async (status, errorCode) => {
    const deps = dependencies();
    deps.readFile
      .mockResolvedValueOnce(
        JSON.stringify({
          requestId: '6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d',
          requestedAt: '2026-11-21T08:39:00.000Z',
          actorUserId: 'admin-1',
        }),
      )
      .mockResolvedValueOnce(status);
    const controller = createServiceRestartController(deps);

    await expect(
      controller.read('6f8cb540-f7ac-4e1e-a44d-69b9f256bb0d'),
    ).resolves.toMatchObject({ state: 'failed', errorCode });
  });
});
