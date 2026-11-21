import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createTelegramSystemCheckService } from './telegram-system-check.server';

const actor = { id: 'admin-1', email: 'admin@supapro.ru' };

function dependencies() {
  return {
    now: vi.fn(() => new Date('2026-11-21T09:00:00.000Z')),
    createCheckId: vi.fn(() => 'check-1'),
    findBindings: vi.fn(),
    createJob: vi.fn(),
    findJob: vi.fn(),
    audit: vi.fn(),
  };
}

describe('staff Telegram system check', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [[], 'STAFF_GROUP_NOT_CONFIGURED'],
    [
      [
        { companyId: 'company-1', telegramChatId: '-1001' },
        { companyId: 'company-2', telegramChatId: '-1002' },
      ],
      'MULTIPLE_STAFF_GROUPS',
    ],
  ])('does not guess a destination for ambiguous bindings', async (bindings, errorCode) => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue(bindings);
    const service = createTelegramSystemCheckService(deps);

    await expect(service.start(actor)).resolves.toMatchObject({
      state: 'unavailable',
      errorCode,
    });
    expect(deps.createJob).not.toHaveBeenCalled();
  });

  it('enqueues an exact safe message with a unique event key', async () => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue([
      { companyId: 'company-1', telegramChatId: '-1001' },
    ]);
    deps.createJob.mockResolvedValue({ id: 'job-1' });
    const service = createTelegramSystemCheckService(deps);

    await expect(service.start(actor)).resolves.toMatchObject({
      checkId: 'check-1',
      delivery: { status: 'pending' },
      errorCode: null,
    });
    expect(deps.createJob).toHaveBeenCalledWith({
      companyId: 'company-1',
      chatId: 'staff:company-1',
      template: 'SYSTEM_BILLING_ALERT',
      eventKey: 'system-check:telegram:check-1',
      payload: {
        message:
          '✅ СУПА ПРО | Тест системы\n\nРабочий бот принимает и доставляет уведомления.',
      },
      availableAt: new Date('2026-11-21T09:00:00.000Z'),
    });
    expect(deps.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor,
        companyId: 'company-1',
        changes: { check: 'telegram', status: 'pending' },
      }),
    );
  });

  it.each([
    ['PENDING', 'pending', null],
    ['PROCESSING', 'pending', null],
    ['SENT', 'sent', null],
    ['ERROR', 'error', 'TELEGRAM_DELIVERY_ERROR'],
    ['CANCELLED', 'error', 'TELEGRAM_DELIVERY_CANCELLED'],
  ])('normalizes %s without exposing job internals', async (status, delivery, errorCode) => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue([
      { companyId: 'company-1', telegramChatId: '-1001' },
    ]);
    deps.findJob.mockResolvedValue({
      companyId: 'company-1',
      status,
      claimToken: 'must-not-leak',
      payload: { secret: 'must-not-leak' },
      lastErrorCode: 'raw-provider-error',
    });
    const service = createTelegramSystemCheckService(deps);

    const result = await service.get('check-1', actor);
    expect(result).toMatchObject({
      checkId: 'check-1',
      delivery: { status: delivery },
      errorCode,
    });
    expect(JSON.stringify(result)).not.toContain('must-not-leak');
    expect(JSON.stringify(result)).not.toContain('raw-provider-error');
  });

  it('returns not found when the check does not belong to the current staff group', async () => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue([
      { companyId: 'company-1', telegramChatId: '-1001' },
    ]);
    deps.findJob.mockResolvedValue({ companyId: 'company-2', status: 'SENT' });
    const service = createTelegramSystemCheckService(deps);

    await expect(service.get('check-1', actor)).resolves.toBeNull();
  });
});
