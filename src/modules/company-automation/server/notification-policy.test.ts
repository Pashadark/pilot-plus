import { describe, expect, it, vi } from 'vitest';

import {
  isNotificationAllowedByCompanyModules,
  requiredModulesForNotificationJob,
} from './notification-policy';

describe('requiredModulesForNotificationJob', () => {
  it('requires client bot and geofences for a client geofence warning', () => {
    expect(
      requiredModulesForNotificationJob({
        template: 'CLIENT_REGIONAL_GEOFENCE_ALERT',
        payload: { stage: 'OUTSIDE' },
        identity: { kind: 'CLIENT' },
      }),
    ).toEqual(['CLIENT_BOT', 'GEOFENCES']);
  });

  it('requires staff bot and dangerous driving for a harsh braking alert', () => {
    expect(
      requiredModulesForNotificationJob({
        template: 'OPERATIONAL_ALERT',
        payload: { kind: 'HARSH_BRAKING' },
        identity: null,
      }),
    ).toEqual(['STAFF_BOT', 'DRIVING_SAFETY']);
  });

  it('requires return and payment automation for lease reminders', () => {
    expect(
      requiredModulesForNotificationJob({
        template: 'LEASE_TO_OWN_PAYMENT_STAFF',
        payload: {},
        identity: { kind: 'STAFF' },
      }),
    ).toEqual(['STAFF_BOT', 'RETURNS_AND_PAYMENTS']);
  });

  it('blocks delivery when one required company module is disabled', async () => {
    const database = {
      companyModuleSetting: {
        findMany: vi.fn().mockResolvedValue([{ key: 'DRIVING_SAFETY', enabled: false }]),
      },
    };

    await expect(
      isNotificationAllowedByCompanyModules(
        'company-1',
        {
          template: 'OPERATIONAL_ALERT',
          payload: { kind: 'HARSH_ACCELERATION' },
          identity: null,
        },
        database,
      ),
    ).resolves.toBe(false);
  });
});
