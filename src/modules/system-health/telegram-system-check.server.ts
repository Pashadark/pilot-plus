import 'server-only';

import { createHash } from 'node:crypto';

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
  createCheckId(input: { companyId: string; bucket: number }): string;
  findBindings(): Promise<Binding[]>;
  enqueue(
    input: {
      companyId: string;
      chatId: string;
      template: 'SYSTEM_BILLING_ALERT';
      eventKey: string;
      payload: { message: string };
      availableAt: Date;
    },
    audit: Parameters<typeof writeAuditLog>[0],
  ): Promise<{ id: string; created: boolean }>;
  findJob(eventKey: string): Promise<{
    companyId: string;
    status: JobStatus;
    lastErrorCode?: string | null;
    claimToken?: string | null;
    payload?: unknown;
  } | null>;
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
      const checkId = dependencies.createCheckId({
        companyId: binding.companyId,
        bucket: Math.floor(now.getTime() / 30_000),
      });
      const audit = {
        actor,
        companyId: binding.companyId,
        action: 'SCAN',
        entityType: 'SYSTEM',
        entityId: checkId,
        entityLabel: 'Telegram staff bot check',
        changes: { check: 'telegram', status: 'pending' },
      } as const;
      await dependencies.enqueue(
        {
          companyId: binding.companyId,
          chatId: `staff:${binding.companyId}`,
          template: 'SYSTEM_BILLING_ALERT',
          eventKey: `system-check:telegram:${checkId}`,
          payload: { message: testMessage },
          availableAt: now,
        },
        audit,
      );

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
      const [bindings, job] = await Promise.all([
        dependencies.findBindings(),
        dependencies.findJob(`system-check:telegram:${checkId}`),
      ]);
      if (bindings.length !== 1 || !job || job.companyId !== bindings[0].companyId) return null;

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

      void actor;
      return result;
    },
  };
}

const configuredCompanyId =
  process.env.SYSTEM_HEALTH_COMPANY_ID?.trim() || process.env.TIMEWEB_ALERT_COMPANY_ID?.trim();

const telegramSystemCheck = createTelegramSystemCheckService({
  now: () => new Date(),
  createCheckId: ({ companyId, bucket }) => {
    const bytes = createHash('sha256').update(`${companyId}:${bucket}`).digest('hex').slice(0, 32);
    return `${bytes.slice(0, 8)}-${bytes.slice(8, 12)}-4${bytes.slice(13, 16)}-a${bytes.slice(17, 20)}-${bytes.slice(20)}`;
  },
  findBindings: () =>
    prisma.telegramGroupBinding.findMany({
      ...(configuredCompanyId ? { where: { companyId: configuredCompanyId } } : {}),
      take: 2,
      orderBy: { createdAt: 'asc' },
      select: { companyId: true, telegramChatId: true },
    }),
  enqueue: (input, audit) =>
    prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.eventKey}))`;
      const existing = await transaction.botNotificationJob.findUnique({
        where: { eventKey: input.eventKey },
        select: { id: true },
      });
      if (existing) return { ...existing, created: false };
      const job = await transaction.botNotificationJob.create({
        data: input,
        select: { id: true },
      });
      await writeAuditLog(audit, transaction);
      return { ...job, created: true };
    }),
  findJob: (eventKey) =>
    prisma.botNotificationJob.findUnique({
      where: { eventKey },
      select: { companyId: true, status: true },
    }),
});

export const startStaffTelegramCheck = telegramSystemCheck.start;
export const getStaffTelegramCheck = telegramSystemCheck.get;
