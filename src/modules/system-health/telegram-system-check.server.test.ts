import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createTelegramSystemCheckService } from './telegram-system-check.server';

const actor = { id: 'admin-1', email: 'admin@supapro.ru' };

function dependencies() {
  return {
    now: vi.fn(() => new Date('2026-11-21T09:00:00.000Z')),
    createCheckId: vi.fn(() => 'check-1'),
    findBindings: vi.fn(),
    enqueue: vi.fn(),
    findJob: vi.fn(),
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
    expect(deps.enqueue).not.toHaveBeenCalled();
  });

  it('enqueues an exact safe message with a unique event key', async () => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue([
      { companyId: 'company-1', telegramChatId: '-1001' },
    ]);
    deps.enqueue.mockResolvedValue({ id: 'job-1', created: true });
    const service = createTelegramSystemCheckService(deps);

    await expect(service.start(actor)).resolves.toMatchObject({
      checkId: 'check-1',
      delivery: { status: 'pending' },
      errorCode: null,
    });
    expect(deps.enqueue).toHaveBeenCalledWith(
      {
        companyId: 'company-1',
        chatId: 'staff:company-1',
        template: 'SYSTEM_BILLING_ALERT',
        eventKey: 'system-check:telegram:check-1',
        payload: {
          message:
            '✅ СУПА ПРО | Тест системы\n\nРабочий бот принимает и доставляет уведомления.',
        },
        availableAt: new Date('2026-11-21T09:00:00.000Z'),
      },
      expect.objectContaining({
        actor,
        companyId: 'company-1',
        changes: { check: 'telegram', status: 'pending' },
      }),
    );
    expect(deps.createCheckId).toHaveBeenCalledWith({
      companyId: 'company-1',
      bucket: Math.floor(new Date('2026-11-21T09:00:00.000Z').getTime() / 30_000),
    });
  });

  it('uses the same bucket id so concurrent database transactions cannot duplicate delivery', async () => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue([
      { companyId: 'company-1', telegramChatId: '-1001' },
    ]);
    deps.enqueue.mockResolvedValue({ id: 'job-1', created: false });
    const service = createTelegramSystemCheckService(deps);

    await expect(service.start(actor)).resolves.toMatchObject({
      checkId: 'check-1',
      delivery: { status: 'pending' },
    });
    expect(deps.enqueue).toHaveBeenCalledTimes(1);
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
    expect(deps.enqueue).not.toHaveBeenCalled();
  });

  it('returns not found for an unknown check', async () => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue([
      { companyId: 'company-1', telegramChatId: '-1001' },
    ]);
    deps.findJob.mockResolvedValue(null);
    const service = createTelegramSystemCheckService(deps);

    await expect(service.get('check-1', actor)).resolves.toBeNull();
  });

  it('returns not found for a check from another company', async () => {
    const deps = dependencies();
    deps.findBindings.mockResolvedValue([
      { companyId: 'company-1', telegramChatId: '-1001' },
    ]);
    deps.findJob.mockResolvedValue({ companyId: 'company-2', status: 'SENT' });
    const service = createTelegramSystemCheckService(deps);

    await expect(service.get('check-1', actor)).resolves.toBeNull();
  });
});
