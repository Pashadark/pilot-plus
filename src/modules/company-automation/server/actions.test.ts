import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const transactionClient = {
    companyModuleSetting: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    telematicsIntegration: { findUnique: vi.fn(), update: vi.fn() },
    fineIntegration: { findUnique: vi.fn(), update: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  return {
    getAccess: vi.fn(),
    setAvitoControl: vi.fn(),
    revalidatePath: vi.fn(),
    transactionClient,
    prisma: {
      $transaction: vi.fn(async (callback: (tx: typeof transactionClient) => unknown) =>
        callback(transactionClient),
      ),
    },
  };
});

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/database/prisma/client', () => ({ prisma: mocks.prisma }));
vi.mock('@/modules/leads/avito/control', () => ({ setAvitoControl: mocks.setAvitoControl }));
vi.mock('./access', () => ({ getCompanyAutomationAccess: mocks.getAccess }));

import * as actions from './actions';

const { setCompanyModuleAction } = actions;

describe('setCompanyModuleAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAccess.mockResolvedValue({
      userId: 'user-1',
      email: 'owner@example.test',
      companyId: 'company-1',
      canManage: true,
    });
    mocks.transactionClient.companyModuleSetting.findUnique.mockResolvedValue(null);
    mocks.transactionClient.companyModuleSetting.upsert.mockResolvedValue({ enabled: false });
  });

  it('exports only async functions from the use-server module', () => {
    for (const [name, value] of Object.entries(actions)) {
      expect(typeof value, `${name} must be a function`).toBe('function');
      expect(value.constructor.name, `${name} must be async`).toBe('AsyncFunction');
    }
  });

  it('denies a non-owner before mutation', async () => {
    mocks.getAccess.mockResolvedValue({
      userId: 'user-2',
      email: 'member@example.test',
      companyId: 'company-1',
      canManage: false,
    });

    await expect(setCompanyModuleAction({ key: 'FINES', enabled: false })).resolves.toEqual({
      ok: false,
      message: 'Управление доступно только владельцу.',
    });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('stores and audits a policy-backed switch', async () => {
    const result = await setCompanyModuleAction({ key: 'DRIVING_SAFETY', enabled: false });

    expect(result).toEqual({ ok: true, enabled: false });
    expect(mocks.transactionClient.companyModuleSetting.upsert).toHaveBeenCalledWith({
      where: {
        companyId_key: { companyId: 'company-1', key: 'DRIVING_SAFETY' },
      },
      create: { companyId: 'company-1', key: 'DRIVING_SAFETY', enabled: false },
      update: { enabled: false },
      select: { enabled: true },
    });
    expect(mocks.transactionClient.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 'company-1',
        entityId: 'company-module:company-1:DRIVING_SAFETY',
        changes: { before: { enabled: true }, after: { enabled: false } },
      }),
      select: { id: true },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/profile');
  });

  it('does not expose a false switch for backups', async () => {
    await expect(setCompanyModuleAction({ key: 'BACKUPS', enabled: true })).resolves.toEqual({
      ok: false,
      message: 'Сначала подключите модуль.',
    });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not allow the 1C placeholder to create settings', async () => {
    await expect(setCompanyModuleAction({ key: 'ONE_C', enabled: true })).resolves.toEqual({
      ok: false,
      message: 'Модуль пока готовится к подключению.',
    });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not allow the Diadoc placeholder to create settings', async () => {
    await expect(setCompanyModuleAction({ key: 'DIADOC', enabled: true })).resolves.toEqual({
      ok: false,
      message: 'Модуль пока готовится к подключению.',
    });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });
});
