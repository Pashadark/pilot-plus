import { describe, expect, it } from 'vitest';

import { COMPANY_MODULE_KEYS } from './types';
import { MODULE_SETTINGS_DEFINITIONS } from './settings-definition';
import { parseCompanyModuleSettings } from './settings-schema';

describe('company module settings registry', () => {
  it('defines a real settings surface for every company module', () => {
    expect(Object.keys(MODULE_SETTINGS_DEFINITIONS)).toEqual([...COMPANY_MODULE_KEYS]);

    for (const key of COMPANY_MODULE_KEYS) {
      expect(MODULE_SETTINGS_DEFINITIONS[key].fields.length).toBeGreaterThan(0);
    }
  });

  it('uses distinct fields for geofences, fines and Diadoc', () => {
    expect(MODULE_SETTINGS_DEFINITIONS.GEOFENCES.fields.map(({ name }) => name)).toEqual([
      'earlyWarningKm',
      'warningKm',
      'criticalKm',
    ]);
    expect(MODULE_SETTINGS_DEFINITIONS.FINES.fields.map(({ name }) => name)).toEqual([
      'automaticSync',
      'syncIntervalMinutes',
      'notifyOnNewFine',
    ]);
    expect(MODULE_SETTINGS_DEFINITIONS.DIADOC.kind).toBe('DIADOC');
  });

  it('parses valid non-secret settings and removes no known values', () => {
    expect(
      parseCompanyModuleSettings('FINES', {
        automaticSync: true,
        syncIntervalMinutes: 60,
        notifyOnNewFine: true,
      }),
    ).toEqual({ automaticSync: true, syncIntervalMinutes: 60, notifyOnNewFine: true });
  });

  it('rejects unknown and out-of-range values', () => {
    expect(() =>
      parseCompanyModuleSettings('DRIVING_SAFETY', {
        speedToleranceKmh: -1,
        harshAccelerationMps2: 3,
        harshBrakingMps2: 3,
        unknown: true,
      }),
    ).toThrow();
  });

  it('keeps Diadoc credentials outside generic json settings', () => {
    expect(() => parseCompanyModuleSettings('DIADOC', { accessToken: 'secret' })).toThrow(
      'DIADOC_SETTINGS_ARE_DEDICATED',
    );
  });
});
