import 'server-only';

import { randomUUID } from 'node:crypto';

import { prisma } from '@/database/prisma/client';
import { writeAuditLog } from '@/modules/admin/audit/write-audit-log';

import type { ActiveCheckResult } from './active-check-types';

const testMessage =
  '✅ СУПА ПРО | Тест системы\n\nРабочий бот принимает и доставляет уведомления.';

type Actor = { id: string; email: string };
type Binding = { companyId: string; telegramChatId: string };
type JobStatus = 'PENDING' | 'PROCESSING' | 'SENT' | 'ERROR' | 'CANCELLED';

interface TelegramSystemCheckDependencies {
  now(): Date;
  createCheckId(): string;
  findBindings(): Promise<Binding[]>;
  createJob(input: {
    companyId: string;
    chatId: string;
    template: 'SYSTEM_BILLING_ALERT';
    eventKey: string;
    payload: { message: string };
    availableAt: Date;
  }): Promise<{ id: string }>;
  findJob(eventKey: string): Promise<{
    companyId: string;
    status: JobStatus;
    lastErrorCode?: string | null;
    claimToken?: string | null;
    payload?: unknown;
  } | null>;
  audit(input: Parameters<typeof writeAuditLog>[0]): Promise<void>;
}

function failed(now: Date, errorCode: string, message: string): ActiveCheckResult {
  return {
    key: 'bot-process',
    state: 'unavailable',
    checkedAt: now.toISOString(),
    latencyMs: 0,
    message,
    errorCode,
  };
}

function normalizeDelivery(status: JobStatus) {
  if (status === 'SENT') {
    return { delivery: { status: 'sent' as const }, state: 'healthy' as const, errorCode: null };
  }
  if (status === 'ERROR') {
    return {
      delivery: { status: 'error' as const },
      state: 'unavailable' as const,
      errorCode: 'TELEGRAM_DELIVERY_ERROR',
    };
  }
  if (status === 'CANCELLED') {
    return {
      delivery: { status: 'error' as const },
      state: 'unavailable' as const,
      errorCode: 'TELEGRAM_DELIVERY_CANCELLED',
    };
  }
  return { delivery: { status: 'pending' as const }, state: 'degraded' as const, errorCode: null };
}

export function createTelegramSystemCheckService(
  dependencies: TelegramSystemCheckDependencies,
) {
  const auditedTerminalChecks = new Set<string>();

  async function currentBinding() {
    const bindings = await dependencies.findBindings();
    return bindings.length === 1 ? bindings[0] : null;
  }

  return {
    async start(actor: Actor): Promise<ActiveCheckResult> {
      const now = dependencies.now();
      const bindings = await dependencies.findBindings();
      if (bindings.length === 0) {
        return failed(
          now,
          'STAFF_GROUP_NOT_CONFIGURED',
          'Рабочая группа Telegram не привязана.',
        );
      }
      if (bindings.length !== 1) {
        return failed(
          now,
          'MULTIPLE_STAFF_GROUPS',
          'Нельзя однозначно выбрать рабочую группу Telegram.',
        );
      }

      const binding = bindings[0];
      const checkId = dependencies.createCheckId();
      await dependencies.createJob({
        companyId: binding.companyId,
        chatId: `staff:${binding.companyId}`,
        template: 'SYSTEM_BILLING_ALERT',
        eventKey: `system-check:telegram:${checkId}`,
        payload: { message: testMessage },
        availableAt: now,
      });
      await dependencies.audit({
        actor,
        companyId: binding.companyId,
        action: 'SCAN',
        entityType: 'SYSTEM',
        entityId: checkId,
        entityLabel: 'Telegram staff bot check',
        changes: { check: 'telegram', status: 'pending' },
      });

      return {
        key: 'bot-process',
        state: 'degraded',
        checkedAt: now.toISOString(),
        latencyMs: 0,
        message: 'Тестовое сообщение поставлено в очередь доставки.',
        errorCode: null,
        checkId,
        delivery: { status: 'pending' },
      };
    },

    async get(checkId: string, actor: Actor): Promise<ActiveCheckResult | null> {
      const now = dependencies.now();
      const [binding, job] = await Promise.all([
        currentBinding(),
        dependencies.findJob(`system-check:telegram:${checkId}`),
      ]);
      if (!binding || !job || job.companyId !== binding.companyId) return null;

      const normalized = normalizeDelivery(job.status);
      const result: ActiveCheckResult = {
        key: 'bot-process',
        state: normalized.state,
        checkedAt: now.toISOString(),
        latencyMs: 0,
        message:
          normalized.delivery.status === 'sent'
            ? 'Тестовое сообщение доставлено в рабочую группу.'
            : normalized.delivery.status === 'error'
              ? 'Рабочий бот не доставил тестовое сообщение.'
              : 'Ожидается подтверждение доставки рабочего бота.',
        errorCode: normalized.errorCode,
        checkId,
        delivery: normalized.delivery,
      };

      if (normalized.delivery.status !== 'pending' && !auditedTerminalChecks.has(checkId)) {
        await dependencies.audit({
          actor,
          companyId: binding.companyId,
          action: 'SCAN',
          entityType: 'SYSTEM',
          entityId: checkId,
          entityLabel: 'Telegram staff bot check',
          changes: { check: 'telegram', status: normalized.delivery.status },
        });
        auditedTerminalChecks.add(checkId);
      }
      return result;
    },
  };
}

const telegramSystemCheck = createTelegramSystemCheckService({
  now: () => new Date(),
  createCheckId: randomUUID,
  findBindings: () =>
    prisma.telegramGroupBinding.findMany({
      take: 2,
      orderBy: { createdAt: 'asc' },
      select: { companyId: true, telegramChatId: true },
    }),
  createJob: (input) =>
    prisma.botNotificationJob.create({
      data: input,
      select: { id: true },
    }),
  findJob: (eventKey) =>
    prisma.botNotificationJob.findUnique({
      where: { eventKey },
      select: { companyId: true, status: true },
    }),
  audit: writeAuditLog,
});

export const startStaffTelegramCheck = telegramSystemCheck.start;
export const getStaffTelegramCheck = telegramSystemCheck.get;
