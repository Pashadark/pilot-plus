const ASSET_BASE = 'https://supapro.ru/bot-events/v1';

export const GROUP_EVENT_VISUAL_KEYS = [
  'gps-signal-lost',
  'return-soon',
  'return-overdue',
  'geofence-approach',
  'geofence-exit',
  'geofence-return',
  'speeding',
  'harsh-acceleration',
  'harsh-braking',
  'new-fine',
  'low-fuel',
  'border-approach',
  'fuel-station',
  'impound',
  'service-center',
  'rental-started',
  'rental-finished',
  'rental-extended',
  'deposit-returned',
  'lease-payment',
  'weekly-inspection',
  'lead-created',
  'lead-status-changed',
  'bot-rental-request',
  'avito-ready',
  'avito-waiting',
  'client-support-question',
  'digest-critical',
  'digest-trackers',
  'digest-totals',
  'unpaid-fines',
] as const;

export const SITE_STATUS_VISUAL_KEYS = [
  'site-updating',
  'site-down',
  'site-restored',
] as const;

export const EVENT_VISUAL_KEYS = [
  ...GROUP_EVENT_VISUAL_KEYS,
  ...SITE_STATUS_VISUAL_KEYS,
] as const;

export type GroupEventVisualKey = (typeof GROUP_EVENT_VISUAL_KEYS)[number];

type OperationalKind =
  | 'RENTED_GPS_WARNING'
  | 'RENTED_GPS_CRITICAL'
  | 'RENTED_GPS_THEFT_RISK'
  | 'FREE_GPS_TRACKER_PROBLEM'
  | 'RETURN_SOON'
  | 'RETURN_OVERDUE'
  | 'GEOFENCE_EXIT'
  | 'REGIONAL_GEOFENCE_APPROACH'
  | 'REGIONAL_GEOFENCE_EXIT'
  | 'REGIONAL_GEOFENCE_RETURN'
  | 'SPEEDING'
  | 'NEW_FINE'
  | 'LOW_FUEL'
  | 'BORDER_APPROACH'
  | 'FUEL_STATION_VISIT'
  | 'IMPOUND_LOT_ENTRY'
  | 'SERVICE_CENTER_ARRIVAL'
  | 'HARSH_ACCELERATION'
  | 'HARSH_BRAKING';

type RentalLifecycleKind = 'HANDOVER' | 'RETURN' | 'EXTENSION';
type DigestPart = 'critical' | 'trackers' | 'totals';

export type GroupEventVisualInput = Readonly<{
  template: string;
  kind?: string | null;
  part?: string | null;
}>;

const OPERATIONAL_VISUALS = {
  RENTED_GPS_WARNING: 'gps-signal-lost',
  RENTED_GPS_CRITICAL: 'gps-signal-lost',
  RENTED_GPS_THEFT_RISK: 'gps-signal-lost',
  FREE_GPS_TRACKER_PROBLEM: 'gps-signal-lost',
  RETURN_SOON: 'return-soon',
  RETURN_OVERDUE: 'return-overdue',
  GEOFENCE_EXIT: 'geofence-exit',
  REGIONAL_GEOFENCE_APPROACH: 'geofence-approach',
  REGIONAL_GEOFENCE_EXIT: 'geofence-exit',
  REGIONAL_GEOFENCE_RETURN: 'geofence-return',
  SPEEDING: 'speeding',
  NEW_FINE: 'new-fine',
  LOW_FUEL: 'low-fuel',
  BORDER_APPROACH: 'border-approach',
  FUEL_STATION_VISIT: 'fuel-station',
  IMPOUND_LOT_ENTRY: 'impound',
  SERVICE_CENTER_ARRIVAL: 'service-center',
  HARSH_ACCELERATION: 'harsh-acceleration',
  HARSH_BRAKING: 'harsh-braking',
} as const satisfies Readonly<Record<OperationalKind, GroupEventVisualKey>>;

const LIFECYCLE_VISUALS = {
  HANDOVER: 'rental-started',
  RETURN: 'rental-finished',
  EXTENSION: 'rental-extended',
} as const satisfies Readonly<Record<RentalLifecycleKind, GroupEventVisualKey>>;

const DIGEST_VISUALS = {
  critical: 'digest-critical',
  trackers: 'digest-trackers',
  totals: 'digest-totals',
} as const satisfies Readonly<Record<DigestPart, GroupEventVisualKey>>;

const TEMPLATE_VISUALS = {
  RENTAL_RETURN_STAFF: 'return-soon',
  DEPOSIT_RETURNED: 'deposit-returned',
  LEASE_TO_OWN_PAYMENT_STAFF: 'lease-payment',
  LEASE_TO_OWN_WEEKLY_INSPECTION: 'weekly-inspection',
  LEAD_CREATED: 'lead-created',
  LEAD_STATUS_CHANGED: 'lead-status-changed',
  BOT_RENTAL_REQUEST_CREATED: 'bot-rental-request',
  AVITO_READY: 'avito-ready',
  AVITO_WAITING: 'avito-waiting',
  CLIENT_SUPPORT_REQUEST: 'client-support-question',
  DAILY_UNPAID_FINES: 'unpaid-fines',
} as const satisfies Readonly<Record<string, GroupEventVisualKey>>;

function valueFromRecord<T extends string>(
  record: Readonly<Record<T, GroupEventVisualKey>>,
  value: string | null | undefined,
) {
  return value && Object.hasOwn(record, value) ? record[value as T] : null;
}

export function resolveGroupEventVisualKey(
  input: GroupEventVisualInput,
): GroupEventVisualKey | null {
  if (input.template === 'OPERATIONAL_ALERT') {
    return valueFromRecord(OPERATIONAL_VISUALS, input.kind);
  }
  if (input.template === 'RENTAL_LIFECYCLE') {
    return valueFromRecord(LIFECYCLE_VISUALS, input.kind);
  }
  if (input.template === 'DAILY_OPERATIONS_DIGEST') {
    return valueFromRecord(DIGEST_VISUALS, input.part);
  }
  return valueFromRecord(TEMPLATE_VISUALS, input.template);
}

export function groupEventVisualUrl(input: GroupEventVisualInput): string | null {
  const key = resolveGroupEventVisualKey(input);
  return key ? `${ASSET_BASE}/${key}.png` : null;
}
