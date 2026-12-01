import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const transactionClient = {
    companyModuleSetting: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    telematicsIntegration: { findUnique: vi.fn(), update: vi.fn() },
    fineIntegration: { findUnique: vi.fn(), update: vi.fn() },
    diadocIntegration: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
    companyModuleRating: { upsert: vi.fn(), aggregate: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  return {
    getAccess: vi.fn(),
    setAvitoControl: vi.fn(),
    getBox: vi.fn(),
    encryptField: vi.fn((value: string) => `encrypted:${value}`),
    decryptField: vi.fn((value: string) => value.replace('encrypted:', '')),
    revalidatePath: vi.fn(),
    transactionClient,
    prisma: {
      companyModuleSetting: { findUnique: vi.fn() },
      diadocIntegration: { findUnique: vi.fn() },
      $transaction: vi.fn(async (callback: (tx: typeof transactionClient) => unknown) =>
        callback(transactionClient),
      ),
    },
  };
});

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/database/prisma/client', () => ({ prisma: mocks.prisma }));
vi.mock('@/modules/leads/avito/control', () => ({ setAvitoControl: mocks.setAvitoControl }));
vi.mock('@/modules/diadoc/client', () => ({
  createDiadocClient: () => ({ getBox: mocks.getBox }),
}));
vi.mock('@/services/security/field-encryption', () => ({
  encryptField: mocks.encryptField,
  decryptField: mocks.decryptField,
}));
vi.mock('./access', () => ({ getCompanyAutomationAccess: mocks.getAccess }));

import * as actions from './actions';

const {
  getCompanyModuleSettingsAction,
  rateCompanyModuleAction,
  saveCompanyModuleSettingsAction,
  setCompanyModuleAction,
} = actions;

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
    mocks.prisma.companyModuleSetting.findUnique.mockResolvedValue(null);
    mocks.transactionClient.diadocIntegration.findUnique.mockResolvedValue(null);
    mocks.prisma.diadocIntegration.findUnique.mockResolvedValue(null);
    mocks.transactionClient.diadocIntegration.upsert.mockResolvedValue({ enabled: true });
    mocks.transactionClient.companyModuleRating.upsert.mockResolvedValue({ score: 5 });
    mocks.transactionClient.companyModuleRating.aggregate.mockResolvedValue({
      _avg: { score: 4.5 },
      _count: { _all: 2 },
    });
    mocks.getBox.mockResolvedValue({ BoxId: 'box-1', Title: 'СУПА ПРО' });
    process.env.CLIENT_DATA_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('base64');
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

  it('reads company-scoped settings merged with validated defaults', async () => {
    mocks.prisma.companyModuleSetting.findUnique.mockResolvedValue({
      configuration: { warningKm: 7 },
    });

    await expect(getCompanyModuleSettingsAction('GEOFENCES')).resolves.toEqual({
      ok: true,
      values: { earlyWarningKm: 10, warningKm: 7, criticalKm: 1 },
    });
    expect(mocks.prisma.companyModuleSetting.findUnique).toHaveBeenCalledWith({
      where: { companyId_key: { companyId: 'company-1', key: 'GEOFENCES' } },
      select: { configuration: true },
    });
  });

  it('validates, saves and audits real module settings', async () => {
    const values = {
      automaticSync: true,
      syncIntervalMinutes: 60,
      notifyOnNewFine: true,
    };

    await expect(saveCompanyModuleSettingsAction({ key: 'FINES', values })).resolves.toEqual({
      ok: true,
      values,
    });
    expect(mocks.transactionClient.companyModuleSetting.upsert).toHaveBeenCalledWith({
      where: { companyId_key: { companyId: 'company-1', key: 'FINES' } },
      create: { companyId: 'company-1', key: 'FINES', enabled: true, configuration: values },
      update: { configuration: values },
      select: { id: true },
    });
    expect(mocks.transactionClient.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 'company-1',
        entityId: 'company-module-settings:company-1:FINES',
        changes: {
          before: { automaticSync: true, syncIntervalMinutes: 60, notifyOnNewFine: true },
          after: values,
        },
      }),
      select: { id: true },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/profile');
  });

  it('rejects unknown settings before mutation', async () => {
    await expect(
      saveCompanyModuleSettingsAction({
        key: 'FINES',
        values: {
          automaticSync: true,
          syncIntervalMinutes: 60,
          notifyOnNewFine: true,
          accessToken: 'must-not-be-saved',
        },
      }),
    ).resolves.toEqual({ ok: false, message: 'Проверьте значения настроек.' });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('denies generic settings changes to a non-owner', async () => {
    mocks.getAccess.mockResolvedValue({
      userId: 'user-2',
      email: 'member@example.test',
      companyId: 'company-1',
      canManage: false,
    });

    await expect(
      saveCompanyModuleSettingsAction({
        key: 'GEOFENCES',
        values: { earlyWarningKm: 10, warningKm: 5, criticalKm: 1 },
      }),
    ).resolves.toEqual({ ok: false, message: 'Управление доступно только владельцу.' });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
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

  it('requires configured Diadoc credentials before enabling the module', async () => {
    await expect(setCompanyModuleAction({ key: 'DIADOC', enabled: true })).resolves.toEqual({
      ok: false,
      message: 'Сначала настройте подключение к Диадоку.',
    });
  });

  it('verifies and stores encrypted Diadoc credentials', async () => {
    const result = await actions.saveDiadocSettingsAction({
      environment: 'TEST',
      boxId: 'box-1',
      apiKey: 'api-key',
      accessToken: 'access-token',
    });

    expect(result).toEqual({ ok: true, enabled: true, verified: true });
    expect(mocks.getBox).toHaveBeenCalledWith('box-1');
    expect(mocks.transactionClient.diadocIntegration.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId: 'company-1' },
        create: expect.objectContaining({
          environment: 'TEST',
          boxId: 'box-1',
          apiKeyEncrypted: 'encrypted:api-key',
          accessTokenEncrypted: 'encrypted:access-token',
          enabled: true,
        }),
      }),
    );
  });

  it('returns only safe Diadoc settings to the browser', async () => {
    mocks.prisma.diadocIntegration.findUnique.mockResolvedValue({
      environment: 'PRODUCTION',
      boxId: 'box-1',
      apiKeyEncrypted: 'encrypted:api-key',
      accessTokenEncrypted: 'encrypted:access-token',
      enabled: true,
      verifiedAt: new Date('2026-12-01T10:00:00Z'),
      lastErrorCode: null,
    });

    const result = await actions.getDiadocSettingsAction();

    expect(result).toEqual({
      ok: true,
      settings: {
        environment: 'PRODUCTION',
        boxId: 'box-1',
        apiKeyConfigured: true,
        accessTokenConfigured: true,
        enabled: true,
        verifiedAt: '2026-12-01T10:00:00.000Z',
        lastErrorCode: null,
      },
    });
    expect(JSON.stringify(result)).not.toContain('encrypted:');
  });

  it('rejects a rating outside the supported range before mutation', async () => {
    await expect(rateCompanyModuleAction({ key: 'DIADOC', score: 6 })).resolves.toEqual({
      ok: false,
      message: 'Оценка должна быть от 1 до 5.',
    });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires an authenticated company membership to rate a module', async () => {
    mocks.getAccess.mockResolvedValue(null);

    await expect(rateCompanyModuleAction({ key: 'DIADOC', score: 5 })).resolves.toEqual({
      ok: false,
      message: 'Требуется авторизация.',
    });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('upserts one tenant-scoped rating and returns only its aggregate', async () => {
    const result = await rateCompanyModuleAction({ key: 'DIADOC', score: 5 });

    expect(mocks.transactionClient.companyModuleRating.upsert).toHaveBeenCalledWith({
      where: {
        companyId_userId_key: {
          companyId: 'company-1',
          userId: 'user-1',
          key: 'DIADOC',
        },
      },
      create: { companyId: 'company-1', userId: 'user-1', key: 'DIADOC', score: 5 },
      update: { score: 5 },
    });
    expect(mocks.transactionClient.companyModuleRating.aggregate).toHaveBeenCalledWith({
      where: { companyId: 'company-1', key: 'DIADOC' },
      _avg: { score: true },
      _count: { _all: true },
    });
    expect(result).toEqual({
      ok: true,
      rating: { average: 4.5, count: 2, userScore: 5 },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/profile');
  });
});
