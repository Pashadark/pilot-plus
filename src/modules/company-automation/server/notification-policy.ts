import type { CompanyModuleKey } from '../types';

type NotificationPolicyJob = {
  template: string;
  payload: unknown;
  identity: { kind: string } | null;
};

const drivingKinds = new Set(['SPEED_LIMIT', 'SPEEDING', 'HARSH_ACCELERATION', 'HARSH_BRAKING']);
const geofenceKinds = new Set([
  'REGIONAL_GEOFENCE_APPROACHING',
  'REGIONAL_GEOFENCE_OUTSIDE',
  'REGIONAL_GEOFENCE_RETURNED',
]);
const serviceKinds = new Set(['IMPOUND', 'IMPOUND_LOT', 'SERVICE_VISIT']);

function payloadKind(payload: unknown) {
  return payload && typeof payload === 'object' && 'kind' in payload
    ? String((payload as { kind?: unknown }).kind ?? '')
    : '';
}

export function requiredModulesForNotificationJob(job: NotificationPolicyJob): CompanyModuleKey[] {
  const required: CompanyModuleKey[] = [
    job.identity?.kind === 'CLIENT' ? 'CLIENT_BOT' : 'STAFF_BOT',
  ];
  const kind = payloadKind(job.payload);

  if (job.template === 'CLIENT_REGIONAL_GEOFENCE_ALERT' || geofenceKinds.has(kind)) {
    required.push('GEOFENCES');
  } else if (job.template === 'CLIENT_IMPOUND_ALERT' || serviceKinds.has(kind)) {
    required.push('SERVICE_AND_IMPOUND');
  } else if (
    job.template.startsWith('RENTAL_RETURN_') ||
    job.template.startsWith('LEASE_TO_OWN_PAYMENT_') ||
    job.template === 'LEASE_TO_OWN_WEEKLY_INSPECTION'
  ) {
    required.push('RETURNS_AND_PAYMENTS');
  } else if (job.template === 'DAILY_UNPAID_FINES' || kind === 'NEW_FINE') {
    required.push('FINES');
  } else if (job.template === 'CLIENT_GPS_EVENT' || drivingKinds.has(kind)) {
    required.push('DRIVING_SAFETY');
  }

  return [...new Set(required)];
}

type PolicyReader = {
  companyModuleSetting?: {
    findMany(args: {
      where: { companyId: string; key: { in: string[] } };
      select: { key: true; enabled: true };
    }): Promise<Array<{ key: string; enabled: boolean }>>;
  };
  fineIntegration?: {
    findUnique(args: {
      where: { companyId: string };
      select: { enabled: true };
    }): Promise<{ enabled: boolean } | null>;
  };
};

export async function isNotificationAllowedByCompanyModules(
  companyId: string,
  job: NotificationPolicyJob,
  database: PolicyReader,
) {
  const required = requiredModulesForNotificationJob(job);
  const policyKeys = required.filter((key) => key !== 'FINES');
  const rows = database.companyModuleSetting
    ? await database.companyModuleSetting.findMany({
        where: { companyId, key: { in: policyKeys } },
        select: { key: true, enabled: true },
      })
    : [];
  const settings = new Map(rows.map((row) => [row.key, row.enabled]));

  if (policyKeys.some((key) => settings.get(key) === false)) return false;
  if (required.includes('FINES') && database.fineIntegration) {
    const fines = await database.fineIntegration.findUnique({
      where: { companyId },
      select: { enabled: true },
    });
    if (fines?.enabled === false) return false;
  }
  return true;
}
