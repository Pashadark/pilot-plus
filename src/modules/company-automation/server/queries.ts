import 'server-only';

import { prisma } from '@/database/prisma/client';
import { readAvitoControl } from '@/modules/leads/avito/control';

import { COMPANY_MODULES } from '../modules';
import type { CompanyModuleCardData, CompanyModuleKey, CompanyModuleStatus } from '../types';
import { getCompanyAutomationAccess } from './access';

type PolicyState = {
  enabled: boolean;
  lastSuccessAt: Date | null;
  lastErrorCode: string | null;
};

function statusFor(enabled: boolean, error?: string | null): CompanyModuleStatus {
  if (error) return 'ERROR';
  return enabled ? 'ENABLED' : 'DISABLED';
}

function timestamp(value?: Date | string | null) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export async function getCompanyModuleCards(): Promise<CompanyModuleCardData[] | null> {
  const access = await getCompanyAutomationAccess();
  if (!access) return null;

  const companyId = access.companyId;
  const [
    settings,
    telematics,
    fines,
    diadoc,
    staffBinding,
    clientBotUsers,
    avitoDialogue,
    avitoControl,
    ratingAggregates,
    userRatings,
  ] = await Promise.all([
    prisma.companyModuleSetting.findMany({
      where: { companyId },
      select: { key: true, enabled: true, lastSuccessAt: true, lastErrorCode: true },
    }),
    prisma.telematicsIntegration.findUnique({
      where: { companyId },
      select: { enabled: true, lastSuccessAt: true, lastErrorCode: true },
    }),
    prisma.fineIntegration.findUnique({
      where: { companyId },
      select: { enabled: true, lastSuccessAt: true, lastErrorCode: true },
    }),
    prisma.diadocIntegration.findUnique({
      where: { companyId },
      select: { enabled: true, lastSuccessAt: true, lastErrorCode: true },
    }),
    prisma.telegramGroupBinding.findUnique({
      where: { companyId },
      select: { id: true },
    }),
    prisma.telegramIdentity.count({
      where: { companyId, kind: 'CLIENT', isActive: true },
    }),
    prisma.avitoDialogue.findFirst({ where: { companyId }, select: { id: true } }),
    readAvitoControl(companyId, prisma),
    prisma.companyModuleRating.groupBy({
      by: ['key'],
      where: { companyId },
      _avg: { score: true },
      _count: { _all: true },
    }),
    prisma.companyModuleRating.findMany({
      where: { companyId, userId: access.userId },
      select: { key: true, score: true },
    }),
  ]);

  const knownKeys = new Set<CompanyModuleKey>(COMPANY_MODULES.map(({ key }) => key));
  const aggregateByKey = new Map<CompanyModuleKey, { average: number | null; count: number }>();
  for (const aggregate of ratingAggregates) {
    if (!knownKeys.has(aggregate.key as CompanyModuleKey)) continue;
    aggregateByKey.set(aggregate.key as CompanyModuleKey, {
      average: aggregate._avg.score,
      count: aggregate._count._all,
    });
  }
  const userRatingByKey = new Map<CompanyModuleKey, number>();
  for (const rating of userRatings) {
    if (!knownKeys.has(rating.key as CompanyModuleKey)) continue;
    userRatingByKey.set(rating.key as CompanyModuleKey, rating.score);
  }

  const ratingFor = (key: CompanyModuleKey) => {
    const aggregate = aggregateByKey.get(key);
    return {
      average: aggregate?.average ?? null,
      count: aggregate?.count ?? 0,
      userScore: userRatingByKey.get(key) ?? null,
    };
  };

  const policy = new Map<CompanyModuleKey, PolicyState>();
  for (const setting of settings) {
    if (!COMPANY_MODULES.some(({ key }) => key === setting.key)) continue;
    policy.set(setting.key as CompanyModuleKey, setting);
  }

  const policyCard = (key: CompanyModuleKey) => {
    const state = policy.get(key);
    const enabled = state?.enabled ?? true;
    return {
      enabled,
      status: statusFor(enabled, state?.lastErrorCode),
      canToggle: access.canManage,
      lastSuccessAt: timestamp(state?.lastSuccessAt),
      error: state?.lastErrorCode ?? null,
    } satisfies Pick<
      CompanyModuleCardData,
      'enabled' | 'status' | 'canToggle' | 'lastSuccessAt' | 'error'
    >;
  };

  return COMPANY_MODULES.map((definition): CompanyModuleCardData => {
    const base = {
      ...definition,
      connectionHref: null,
      rating: ratingFor(definition.key),
      canConfigure: access.canManage,
      settingsKind: definition.key === 'DIADOC' ? ('DIADOC' as const) : ('GENERIC' as const),
    };

    if (definition.key === 'AVITO') {
      const connected = Boolean(avitoDialogue);
      return {
        ...base,
        enabled: connected && avitoControl.enabled,
        status: connected ? statusFor(avitoControl.enabled) : 'DISABLED',
        canToggle: connected && access.canManage,
        lastSuccessAt: avitoControl.updatedAt,
        error: null,
      };
    }

    if (definition.key === 'GLONASSSOFT') {
      return telematics
        ? {
            ...base,
            enabled: telematics.enabled,
            status: statusFor(telematics.enabled, telematics.lastErrorCode),
            canToggle: access.canManage,
            lastSuccessAt: timestamp(telematics.lastSuccessAt),
            error: telematics.lastErrorCode,
          }
        : {
            ...base,
            enabled: false,
            status: 'DISABLED',
            canToggle: false,
            lastSuccessAt: null,
            error: null,
          };
    }

    if (definition.key === 'FINES') {
      return fines
        ? {
            ...base,
            enabled: fines.enabled,
            status: statusFor(fines.enabled, fines.lastErrorCode),
            canToggle: access.canManage,
            lastSuccessAt: timestamp(fines.lastSuccessAt),
            error: fines.lastErrorCode,
          }
        : {
            ...base,
            enabled: false,
            status: 'DISABLED',
            canToggle: false,
            lastSuccessAt: null,
            error: null,
          };
    }

    if (definition.key === 'STAFF_BOT' && !staffBinding) {
      return {
        ...base,
        enabled: false,
        status: 'DISABLED',
        canToggle: false,
        lastSuccessAt: null,
        error: null,
      };
    }

    if (definition.key === 'CLIENT_BOT' && clientBotUsers === 0) {
      return {
        ...base,
        enabled: false,
        status: 'DISABLED',
        canToggle: false,
        lastSuccessAt: null,
        error: null,
      };
    }

    if (definition.key === 'DIADOC') {
      return diadoc
        ? {
            ...base,
            enabled: diadoc.enabled,
            status: statusFor(diadoc.enabled, diadoc.lastErrorCode),
            canToggle: access.canManage,
            canConfigure: access.canManage,
            settingsKind: 'DIADOC',
            lastSuccessAt: timestamp(diadoc.lastSuccessAt),
            error: diadoc.lastErrorCode,
          }
        : {
            ...base,
            enabled: false,
            status: 'DISABLED',
            canToggle: false,
            canConfigure: access.canManage,
            settingsKind: 'DIADOC',
            lastSuccessAt: null,
            error: null,
          };
    }

    if (definition.key === 'ONE_C') {
      return {
        ...base,
        enabled: false,
        status: 'DISABLED',
        canToggle: false,
        lastSuccessAt: null,
        error: null,
      };
    }

    if (definition.key === 'BACKUPS') {
      return {
        ...base,
        enabled: false,
        status: 'DISABLED',
        canToggle: false,
        lastSuccessAt: null,
        error: null,
      };
    }

    return { ...base, ...policyCard(definition.key) };
  });
}
