import 'server-only';

import { prisma } from '@/database/prisma/client';

import type { CompanyModuleKey } from '../types';

type PolicyDatabase = {
  companyModuleSetting: {
    findUnique(args: {
      where: { companyId_key: { companyId: string; key: string } };
      select: { enabled: true };
    }): Promise<{ enabled: boolean } | null>;
    upsert(args: {
      where: { companyId_key: { companyId: string; key: string } };
      create: { companyId: string; key: string; enabled: boolean };
      update: { enabled: boolean };
      select: { enabled: true };
    }): Promise<{ enabled: boolean }>;
  };
};

export async function isCompanyModuleEnabled(
  companyId: string,
  key: CompanyModuleKey,
  database: PolicyDatabase = prisma,
) {
  const setting = await database.companyModuleSetting.findUnique({
    where: { companyId_key: { companyId, key } },
    select: { enabled: true },
  });

  return setting?.enabled ?? true;
}

export async function setCompanyModuleEnabled(
  companyId: string,
  key: CompanyModuleKey,
  enabled: boolean,
  database: PolicyDatabase = prisma,
) {
  const setting = await database.companyModuleSetting.upsert({
    where: { companyId_key: { companyId, key } },
    create: { companyId, key, enabled },
    update: { enabled },
    select: { enabled: true },
  });

  return setting.enabled;
}
