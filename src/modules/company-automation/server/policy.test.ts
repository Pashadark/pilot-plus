import { describe, expect, it, vi } from 'vitest';

import { isCompanyModuleEnabled, setCompanyModuleEnabled } from './policy';

function databaseMock() {
  return {
    companyModuleSetting: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  };
}

describe('company automation policy', () => {
  it('keeps existing behavior when no override exists', async () => {
    const database = databaseMock();
    database.companyModuleSetting.findUnique.mockResolvedValue(null);

    await expect(isCompanyModuleEnabled('company-1', 'DRIVING_SAFETY', database)).resolves.toBe(
      true,
    );
  });

  it('reads the compound company and key identity', async () => {
    const database = databaseMock();
    database.companyModuleSetting.findUnique.mockResolvedValue({ enabled: false });

    await expect(isCompanyModuleEnabled('company-1', 'FINES', database)).resolves.toBe(false);
    expect(database.companyModuleSetting.findUnique).toHaveBeenCalledWith({
      where: { companyId_key: { companyId: 'company-1', key: 'FINES' } },
      select: { enabled: true },
    });
  });

  it('upserts one setting for a company and module', async () => {
    const database = databaseMock();
    database.companyModuleSetting.upsert.mockResolvedValue({ enabled: false });

    await expect(setCompanyModuleEnabled('company-1', 'GEOFENCES', false, database)).resolves.toBe(
      false,
    );
    expect(database.companyModuleSetting.upsert).toHaveBeenCalledWith({
      where: { companyId_key: { companyId: 'company-1', key: 'GEOFENCES' } },
      create: { companyId: 'company-1', key: 'GEOFENCES', enabled: false },
      update: { enabled: false },
      select: { enabled: true },
    });
  });
});
