'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { prisma } from '@/database/prisma/client';
import { createDiadocClient, type DiadocEnvironment } from '@/modules/diadoc/client';
import { setAvitoControl } from '@/modules/leads/avito/control';
import { decryptField, encryptField } from '@/services/security/field-encryption';

import { COMPANY_MODULE_BY_KEY } from '../modules';
import { MODULE_SETTINGS_DEFINITIONS } from '../settings-definition';
import { parseCompanyModuleSettings } from '../settings-schema';
import {
  COMPANY_MODULE_KEYS,
  type CompanyModuleKey,
  type ModuleSettingValue,
  type ModuleSettingsValues,
} from '../types';
import { getCompanyAutomationAccess } from './access';

const inputSchema = z.object({
  key: z.enum(COMPANY_MODULE_KEYS),
  enabled: z.boolean(),
});

const ratingInputSchema = z.object({
  key: z.enum(COMPANY_MODULE_KEYS),
  score: z.number().int().min(1).max(5),
});

const moduleSettingsInputSchema = z
  .object({
    key: z.enum(COMPANY_MODULE_KEYS),
    values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  })
  .strict();

const diadocSettingsSchema = z.object({
  environment: z.enum(['TEST', 'PRODUCTION']),
  boxId: z.string().trim().min(1).max(191),
  apiKey: z.string().trim().max(4096),
  accessToken: z.string().trim().max(8192),
});

function encryptionKey() {
  const value = process.env.CLIENT_DATA_ENCRYPTION_KEY;
  if (!value) throw new Error('ENCRYPTION_NOT_CONFIGURED');
  return value;
}

function safeSettingsObject(value: unknown): ModuleSettingsValues {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};

  const result: ModuleSettingsValues = {};
  for (const [key, candidate] of Object.entries(value)) {
    if (
      typeof candidate === 'string' ||
      typeof candidate === 'number' ||
      typeof candidate === 'boolean'
    ) {
      result[key] = candidate as ModuleSettingValue;
    }
  }
  return result;
}

function settingsWithDefaults(key: Exclude<CompanyModuleKey, 'DIADOC'>, value: unknown) {
  const defaults = MODULE_SETTINGS_DEFINITIONS[key].defaults;
  try {
    return parseCompanyModuleSettings(key, { ...defaults, ...safeSettingsObject(value) });
  } catch {
    return { ...defaults };
  }
}

export async function getCompanyModuleSettingsAction(key: CompanyModuleKey) {
  const access = await getCompanyAutomationAccess();
  if (!access) return { ok: false as const, message: 'Требуется авторизация.' };
  if (!COMPANY_MODULE_KEYS.includes(key) || key === 'DIADOC') {
    return { ok: false as const, message: 'Для модуля используются отдельные настройки.' };
  }

  const stored = await prisma.companyModuleSetting.findUnique({
    where: { companyId_key: { companyId: access.companyId, key } },
    select: { configuration: true },
  });

  return {
    ok: true as const,
    values: settingsWithDefaults(key, stored?.configuration),
  };
}

export async function saveCompanyModuleSettingsAction(input: {
  key: CompanyModuleKey;
  values: ModuleSettingsValues;
}) {
  const parsedInput = moduleSettingsInputSchema.safeParse(input);
  if (!parsedInput.success || parsedInput.data.key === 'DIADOC') {
    return { ok: false as const, message: 'Проверьте значения настроек.' };
  }
  const key = parsedInput.data.key;

  const access = await getCompanyAutomationAccess();
  if (!access?.canManage) {
    return { ok: false as const, message: 'Управление доступно только владельцу.' };
  }

  let values: ModuleSettingsValues;
  try {
    values = parseCompanyModuleSettings(key, parsedInput.data.values);
  } catch {
    return { ok: false as const, message: 'Проверьте значения настроек.' };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const previous = await tx.companyModuleSetting.findUnique({
        where: {
          companyId_key: { companyId: access.companyId, key },
        },
        select: { configuration: true },
      });
      const before = settingsWithDefaults(key, previous?.configuration);

      await tx.companyModuleSetting.upsert({
        where: {
          companyId_key: { companyId: access.companyId, key },
        },
        create: {
          companyId: access.companyId,
          key,
          enabled: true,
          configuration: values,
        },
        update: { configuration: values },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          companyId: access.companyId,
          actorUserId: access.userId,
          actorEmailSnapshot: access.email,
          action: 'UPDATE',
          entityType: 'SYSTEM',
          entityId: `company-module-settings:${access.companyId}:${key}`,
          entityLabel: COMPANY_MODULE_BY_KEY[key].title,
          changes: { before, after: values },
        },
        select: { id: true },
      });
    });

    revalidatePath('/profile');
    return { ok: true as const, values };
  } catch {
    return { ok: false as const, message: 'Не удалось сохранить настройки. Повторите попытку.' };
  }
}

export async function getDiadocSettingsAction() {
  const access = await getCompanyAutomationAccess();
  if (!access) return { ok: false as const, message: 'Требуется авторизация.' };

  const integration = await prisma.diadocIntegration.findUnique({
    where: { companyId: access.companyId },
    select: {
      environment: true,
      boxId: true,
      apiKeyEncrypted: true,
      accessTokenEncrypted: true,
      enabled: true,
      verifiedAt: true,
      lastErrorCode: true,
    },
  });

  return {
    ok: true as const,
    settings: integration
      ? {
          environment: integration.environment,
          boxId: integration.boxId,
          apiKeyConfigured: Boolean(integration.apiKeyEncrypted),
          accessTokenConfigured: Boolean(integration.accessTokenEncrypted),
          enabled: integration.enabled,
          verifiedAt: integration.verifiedAt?.toISOString() ?? null,
          lastErrorCode: integration.lastErrorCode,
        }
      : {
          environment: 'PRODUCTION' as const,
          boxId: '',
          apiKeyConfigured: false,
          accessTokenConfigured: false,
          enabled: false,
          verifiedAt: null,
          lastErrorCode: null,
        },
  };
}

export async function saveDiadocSettingsAction(input: {
  environment: DiadocEnvironment;
  boxId: string;
  apiKey: string;
  accessToken: string;
}) {
  const parsed = diadocSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, message: 'Проверьте реквизиты подключения.' };
  }

  const access = await getCompanyAutomationAccess();
  if (!access?.canManage) {
    return { ok: false as const, message: 'Управление доступно только владельцу.' };
  }

  try {
    const key = encryptionKey();
    const existing = await prisma.diadocIntegration.findUnique({
      where: { companyId: access.companyId },
      select: { apiKeyEncrypted: true, accessTokenEncrypted: true },
    });
    const apiKey =
      parsed.data.apiKey ||
      (existing?.apiKeyEncrypted ? decryptField(existing.apiKeyEncrypted, key) : '');
    const accessToken =
      parsed.data.accessToken ||
      (existing?.accessTokenEncrypted ? decryptField(existing.accessTokenEncrypted, key) : '');
    if (!apiKey || !accessToken) {
      return { ok: false as const, message: 'Введите API Key и токен доступа.' };
    }

    const client = createDiadocClient({
      environment: parsed.data.environment,
      accessToken,
    });
    await client.getBox(parsed.data.boxId);
    const verifiedAt = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.diadocIntegration.upsert({
        where: { companyId: access.companyId },
        create: {
          companyId: access.companyId,
          environment: parsed.data.environment,
          boxId: parsed.data.boxId,
          apiKeyEncrypted: encryptField(apiKey, key),
          accessTokenEncrypted: encryptField(accessToken, key),
          enabled: true,
          verifiedAt,
          lastSuccessAt: verifiedAt,
          lastErrorCode: null,
        },
        update: {
          environment: parsed.data.environment,
          boxId: parsed.data.boxId,
          apiKeyEncrypted: encryptField(apiKey, key),
          accessTokenEncrypted: encryptField(accessToken, key),
          enabled: true,
          verifiedAt,
          lastSuccessAt: verifiedAt,
          lastErrorCode: null,
        },
      });
      await tx.auditLog.create({
        data: {
          companyId: access.companyId,
          actorUserId: access.userId,
          actorEmailSnapshot: access.email,
          action: 'UPDATE',
          entityType: 'SYSTEM',
          entityId: `diadoc-integration:${access.companyId}`,
          entityLabel: COMPANY_MODULE_BY_KEY.DIADOC.title,
          changes: {
            before: { configured: Boolean(existing) },
            after: {
              configured: true,
              environment: parsed.data.environment,
              boxId: parsed.data.boxId,
            },
          },
        },
        select: { id: true },
      });
    });

    revalidatePath('/profile');
    return { ok: true as const, enabled: true, verified: true };
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    const messages: Record<string, string> = {
      INVALID_TOKEN: 'Диадок отклонил токен доступа.',
      API_SUBSCRIPTION_REQUIRED: 'Для API Диадока нужна активная подписка.',
      ACCESS_DENIED: 'У токена нет доступа к указанному ящику.',
      BOX_NOT_FOUND: 'Ящик Диадока с таким Box ID не найден.',
      RATE_LIMITED: 'Диадок временно ограничил запросы. Повторите позже.',
      SERVICE_UNAVAILABLE: 'Диадок сейчас недоступен. Повторите позже.',
      TIMEOUT: 'Диадок не ответил вовремя. Повторите попытку.',
    };
    return { ok: false as const, message: messages[code] ?? 'Не удалось проверить подключение.' };
  }
}

export async function rateCompanyModuleAction(input: { key: CompanyModuleKey; score: number }) {
  const parsed = ratingInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, message: 'Оценка должна быть от 1 до 5.' };
  }

  const access = await getCompanyAutomationAccess();
  if (!access) return { ok: false as const, message: 'Требуется авторизация.' };

  try {
    const rating = await prisma.$transaction(async (tx) => {
      await tx.companyModuleRating.upsert({
        where: {
          companyId_userId_key: {
            companyId: access.companyId,
            userId: access.userId,
            key: parsed.data.key,
          },
        },
        create: {
          companyId: access.companyId,
          userId: access.userId,
          key: parsed.data.key,
          score: parsed.data.score,
        },
        update: { score: parsed.data.score },
      });

      const aggregate = await tx.companyModuleRating.aggregate({
        where: { companyId: access.companyId, key: parsed.data.key },
        _avg: { score: true },
        _count: { _all: true },
      });

      return {
        average: aggregate._avg.score,
        count: aggregate._count._all,
        userScore: parsed.data.score,
      };
    });

    revalidatePath('/profile');
    return { ok: true as const, rating };
  } catch {
    return { ok: false as const, message: 'Не удалось сохранить оценку. Повторите попытку.' };
  }
}

export async function setCompanyModuleAction(input: { key: CompanyModuleKey; enabled: boolean }) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, message: 'Некорректная настройка модуля.' };
  }

  const access = await getCompanyAutomationAccess();
  if (!access?.canManage) {
    return { ok: false as const, message: 'Управление доступно только владельцу.' };
  }

  const { key, enabled } = parsed.data;
  if (key === 'ONE_C') {
    return { ok: false as const, message: 'Модуль пока готовится к подключению.' };
  }
  if (key === 'DIADOC') {
    const integration = await prisma.diadocIntegration.findUnique({
      where: { companyId: access.companyId },
      select: { enabled: true },
    });
    if (!integration) {
      return { ok: false as const, message: 'Сначала настройте подключение к Диадоку.' };
    }
  }
  if (key === 'BACKUPS') {
    return { ok: false as const, message: 'Сначала подключите модуль.' };
  }

  try {
    if (key === 'AVITO') {
      const state = await setAvitoControl(access.userId, access.companyId, enabled, prisma);
      revalidatePath('/profile');
      return { ok: true as const, enabled: state.enabled };
    }

    const nextEnabled = await prisma.$transaction(async (tx) => {
      let previous = true;
      let saved = enabled;

      if (key === 'GLONASSSOFT') {
        const integration = await tx.telematicsIntegration.findUnique({
          where: { companyId: access.companyId },
          select: { enabled: true },
        });
        if (!integration) throw new Error('NOT_CONNECTED');
        previous = integration.enabled;
        const updated = await tx.telematicsIntegration.update({
          where: { companyId: access.companyId },
          data: { enabled },
          select: { enabled: true },
        });
        saved = updated.enabled;
      } else if (key === 'FINES') {
        const integration = await tx.fineIntegration.findUnique({
          where: { companyId: access.companyId },
          select: { enabled: true },
        });
        if (!integration) throw new Error('NOT_CONNECTED');
        previous = integration.enabled;
        const updated = await tx.fineIntegration.update({
          where: { companyId: access.companyId },
          data: { enabled },
          select: { enabled: true },
        });
        saved = updated.enabled;
      } else if (key === 'DIADOC') {
        const integration = await tx.diadocIntegration.findUnique({
          where: { companyId: access.companyId },
          select: { enabled: true },
        });
        if (!integration) throw new Error('NOT_CONNECTED');
        previous = integration.enabled;
        const updated = await tx.diadocIntegration.update({
          where: { companyId: access.companyId },
          data: { enabled },
          select: { enabled: true },
        });
        saved = updated.enabled;
      } else {
        const current = await tx.companyModuleSetting.findUnique({
          where: { companyId_key: { companyId: access.companyId, key } },
          select: { enabled: true },
        });
        previous = current?.enabled ?? true;
        const updated = await tx.companyModuleSetting.upsert({
          where: { companyId_key: { companyId: access.companyId, key } },
          create: { companyId: access.companyId, key, enabled },
          update: { enabled },
          select: { enabled: true },
        });
        saved = updated.enabled;
      }

      await tx.auditLog.create({
        data: {
          companyId: access.companyId,
          actorUserId: access.userId,
          actorEmailSnapshot: access.email,
          action: 'UPDATE',
          entityType: 'SYSTEM',
          entityId: `company-module:${access.companyId}:${key}`,
          entityLabel: COMPANY_MODULE_BY_KEY[key].title,
          changes: { before: { enabled: previous }, after: { enabled: saved } },
        },
        select: { id: true },
      });

      return saved;
    });

    revalidatePath('/profile');
    return { ok: true as const, enabled: nextEnabled };
  } catch (error) {
    if (error instanceof Error && error.message === 'NOT_CONNECTED') {
      return { ok: false as const, message: 'Сначала подключите модуль.' };
    }
    return { ok: false as const, message: 'Не удалось сохранить настройку. Повторите попытку.' };
  }
}
