'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { prisma } from '@/database/prisma/client';
import { setAvitoControl } from '@/modules/leads/avito/control';

import { COMPANY_MODULE_BY_KEY } from '../modules';
import { COMPANY_MODULE_KEYS, type CompanyModuleKey } from '../types';
import { getCompanyAutomationAccess } from './access';

const inputSchema = z.object({
  key: z.enum(COMPANY_MODULE_KEYS),
  enabled: z.boolean(),
});

const integrationKeys = new Set<CompanyModuleKey>(['GLONASSSOFT', 'FINES']);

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

export const COMPANY_INTEGRATION_MODULE_KEYS = integrationKeys;
