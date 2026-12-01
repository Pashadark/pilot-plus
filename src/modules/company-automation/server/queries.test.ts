import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAccess: vi.fn(),
  readAvitoControl: vi.fn(),
  prisma: {
    companyModuleSetting: { findMany: vi.fn() },
    telematicsIntegration: { findUnique: vi.fn() },
    fineIntegration: { findUnique: vi.fn() },
    diadocIntegration: { findUnique: vi.fn() },
    telegramGroupBinding: { findUnique: vi.fn() },
    telegramIdentity: { count: vi.fn() },
    avitoDialogue: { findFirst: vi.fn() },
    companyModuleRating: { groupBy: vi.fn(), findMany: vi.fn() },
  },
}));

vi.mock('@/database/prisma/client', () => ({ prisma: mocks.prisma }));
vi.mock('@/modules/leads/avito/control', () => ({ readAvitoControl: mocks.readAvitoControl }));
vi.mock('./access', () => ({ getCompanyAutomationAccess: mocks.getAccess }));

import { getCompanyModuleCards } from './queries';

describe('getCompanyModuleCards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAccess.mockResolvedValue({
      userId: 'user-1',
      email: 'owner@example.test',
      companyId: 'company-1',
      canManage: true,
    });
    mocks.prisma.companyModuleSetting.findMany.mockResolvedValue([]);
    mocks.prisma.telematicsIntegration.findUnique.mockResolvedValue({
      enabled: true,
      lastSuccessAt: new Date('2026-11-17T08:00:00Z'),
      lastErrorCode: null,
    });
    mocks.prisma.fineIntegration.findUnique.mockResolvedValue({
      enabled: true,
      lastSuccessAt: null,
      lastErrorCode: null,
    });
    mocks.prisma.diadocIntegration.findUnique.mockResolvedValue({
      enabled: true,
      lastSuccessAt: new Date('2026-12-01T10:00:00Z'),
      lastErrorCode: null,
    });
    mocks.prisma.telegramGroupBinding.findUnique.mockResolvedValue({ id: 'binding-1' });
    mocks.prisma.telegramIdentity.count.mockResolvedValue(3);
    mocks.prisma.avitoDialogue.findFirst.mockResolvedValue({ id: 'dialogue-1' });
    mocks.prisma.companyModuleRating.groupBy.mockResolvedValue([
      { key: 'DIADOC', _avg: { score: 4 }, _count: { _all: 2 } },
    ]);
    mocks.prisma.companyModuleRating.findMany.mockResolvedValue([{ key: 'DIADOC', score: 5 }]);
    mocks.readAvitoControl.mockResolvedValue({
      enabled: true,
      enabledAt: '2026-11-17T08:00:00Z',
      updatedAt: '2026-11-17T08:00:00Z',
    });
  });

  it('returns twelve safe module cards for the current company', async () => {
    const cards = await getCompanyModuleCards();

    expect(cards).toHaveLength(12);
    expect(cards?.find((card) => card.key === 'AVITO')?.status).toBe('ENABLED');
    expect(cards?.find((card) => card.key === 'ONE_C')).toMatchObject({
      status: 'DISABLED',
      enabled: false,
      canToggle: false,
      connectionHref: null,
    });
    expect(cards?.find((card) => card.key === 'DIADOC')).toMatchObject({
      status: 'ENABLED',
      enabled: true,
      canToggle: true,
      settingsKind: 'DIADOC',
      rating: { average: 4, count: 2, userScore: 5 },
    });
    expect(cards?.find((card) => card.key === 'GLONASSSOFT')?.lastSuccessAt).toBe(
      '2026-11-17T08:00:00.000Z',
    );
    expect(cards?.every((card) => card.canConfigure)).toBe(true);
    expect(cards?.find((card) => card.key === 'GEOFENCES')?.settingsKind).toBe('GENERIC');
    expect(JSON.stringify(cards)).not.toMatch(/tokenEncrypted|passwordEncrypted|usernameEncrypted/);
    expect(mocks.prisma.companyModuleSetting.findMany).toHaveBeenCalledWith({
      where: { companyId: 'company-1' },
      select: { key: true, enabled: true, lastSuccessAt: true, lastErrorCode: true },
    });
  });

  it('marks an integration without a connection as switched off', async () => {
    mocks.prisma.telematicsIntegration.findUnique.mockResolvedValue(null);

    const cards = await getCompanyModuleCards();
    const telematics = cards?.find((card) => card.key === 'GLONASSSOFT');

    expect(telematics).toMatchObject({ status: 'DISABLED', canToggle: false });
  });
});
