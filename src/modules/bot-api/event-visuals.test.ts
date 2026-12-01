import { describe, expect, it } from 'vitest';

import {
  EVENT_VISUAL_KEYS,
  GROUP_EVENT_VISUAL_KEYS,
  SITE_STATUS_VISUAL_KEYS,
  groupEventVisualUrl,
} from './event-visuals';

const BASE = 'https://supapro.ru/bot-events/v1';

describe('group event visuals', () => {
  it.each([
    ['RENTED_GPS_WARNING', 'gps-signal-lost'],
    ['RENTED_GPS_CRITICAL', 'gps-signal-lost'],
    ['RENTED_GPS_THEFT_RISK', 'gps-signal-lost'],
    ['FREE_GPS_TRACKER_PROBLEM', 'gps-signal-lost'],
    ['RETURN_SOON', 'return-soon'],
    ['RETURN_OVERDUE', 'return-overdue'],
    ['GEOFENCE_EXIT', 'geofence-exit'],
    ['REGIONAL_GEOFENCE_APPROACH', 'geofence-approach'],
    ['REGIONAL_GEOFENCE_EXIT', 'geofence-exit'],
    ['REGIONAL_GEOFENCE_RETURN', 'geofence-return'],
    ['SPEEDING', 'speeding'],
    ['NEW_FINE', 'new-fine'],
    ['LOW_FUEL', 'low-fuel'],
    ['BORDER_APPROACH', 'border-approach'],
    ['FUEL_STATION_VISIT', 'fuel-station'],
    ['IMPOUND_LOT_ENTRY', 'impound'],
    ['SERVICE_CENTER_ARRIVAL', 'service-center'],
    ['HARSH_ACCELERATION', 'harsh-acceleration'],
    ['HARSH_BRAKING', 'harsh-braking'],
  ] as const)('maps operational event %s', (kind, key) => {
    expect(groupEventVisualUrl({ template: 'OPERATIONAL_ALERT', kind })).toBe(
      `${BASE}/${key}.png`,
    );
  });

  it.each([
    ['HANDOVER', 'rental-started'],
    ['RETURN', 'rental-finished'],
    ['EXTENSION', 'rental-extended'],
  ] as const)('maps rental lifecycle event %s', (kind, key) => {
    expect(groupEventVisualUrl({ template: 'RENTAL_LIFECYCLE', kind })).toBe(
      `${BASE}/${key}.png`,
    );
  });

  it.each([
    ['critical', 'digest-critical'],
    ['trackers', 'digest-trackers'],
    ['totals', 'digest-totals'],
  ] as const)('maps digest part %s', (part, key) => {
    expect(groupEventVisualUrl({ template: 'DAILY_OPERATIONS_DIGEST', part })).toBe(
      `${BASE}/${key}.png`,
    );
  });

  it.each([
    ['RENTAL_RETURN_STAFF', 'return-soon'],
    ['DEPOSIT_RETURNED', 'deposit-returned'],
    ['LEASE_TO_OWN_PAYMENT_STAFF', 'lease-payment'],
    ['LEASE_TO_OWN_WEEKLY_INSPECTION', 'weekly-inspection'],
    ['LEAD_CREATED', 'lead-created'],
    ['LEAD_STATUS_CHANGED', 'lead-status-changed'],
    ['BOT_RENTAL_REQUEST_CREATED', 'bot-rental-request'],
    ['AVITO_READY', 'avito-ready'],
    ['AVITO_WAITING', 'avito-waiting'],
    ['CLIENT_SUPPORT_REQUEST', 'client-support-question'],
    ['DAILY_UNPAID_FINES', 'unpaid-fines'],
  ] as const)('maps standalone template %s', (template, key) => {
    expect(groupEventVisualUrl({ template })).toBe(`${BASE}/${key}.png`);
  });

  it('keeps the manifest complete and rejects unknown events', () => {
    expect(GROUP_EVENT_VISUAL_KEYS).toHaveLength(31);
    expect(new Set(GROUP_EVENT_VISUAL_KEYS).size).toBe(31);
    expect(SITE_STATUS_VISUAL_KEYS).toEqual(['site-updating', 'site-down', 'site-restored']);
    expect(EVENT_VISUAL_KEYS).toHaveLength(34);
    expect(new Set(EVENT_VISUAL_KEYS).size).toBe(34);
    expect(groupEventVisualUrl({ template: 'UNKNOWN' })).toBeNull();
    expect(groupEventVisualUrl({ template: 'OPERATIONAL_ALERT', kind: 'UNKNOWN' })).toBeNull();
    expect(groupEventVisualUrl({ template: 'RENTAL_LIFECYCLE' })).toBeNull();
  });
});
