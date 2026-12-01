import { z } from 'zod';

import type { CompanyModuleKey, ModuleSettingsValues } from './types';

type GenericCompanyModuleKey = Exclude<CompanyModuleKey, 'DIADOC'>;

const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

const settingsSchemas: Record<GenericCompanyModuleKey, z.ZodType> = {
  AVITO: z
    .object({
      automaticHandling: z.boolean(),
      handoffToManager: z.boolean(),
      workingHoursFrom: time,
      workingHoursTo: time,
    })
    .strict(),
  STAFF_BOT: z
    .object({
      fleetEvents: z.boolean(),
      rentalEvents: z.boolean(),
      fineEvents: z.boolean(),
      quietHoursFrom: time,
      quietHoursTo: time,
      criticalDuringQuietHours: z.boolean(),
    })
    .strict(),
  CLIENT_BOT: z
    .object({
      geofenceAlerts: z.boolean(),
      paymentReminders: z.boolean(),
      fineNotifications: z.boolean(),
      serviceNotifications: z.boolean(),
    })
    .strict(),
  GLONASSSOFT: z
    .object({
      syncIntervalSeconds: z.number().int().min(10).max(3600),
      stalePositionMinutes: z.number().int().min(1).max(1440),
      createTelemetryEvents: z.boolean(),
    })
    .strict(),
  GEOFENCES: z
    .object({
      earlyWarningKm: z.number().min(1).max(100),
      warningKm: z.number().min(1).max(50),
      criticalKm: z.number().min(0.1).max(10),
    })
    .strict(),
  DRIVING_SAFETY: z
    .object({
      speedToleranceKmh: z.number().min(0).max(50),
      harshAccelerationMps2: z.number().min(0.5).max(10),
      harshBrakingMps2: z.number().min(0.5).max(10),
    })
    .strict(),
  SERVICE_AND_IMPOUND: z
    .object({
      minimumParkingMinutes: z.number().int().min(15).max(10080),
      repeatNotificationMinutes: z.number().int().min(15).max(1440),
    })
    .strict(),
  RETURNS_AND_PAYMENTS: z
    .object({
      returnReminderHours: z.number().int().min(1).max(720),
      paymentReminderHours: z.number().int().min(1).max(720),
      repeatReminderHours: z.number().int().min(1).max(168),
    })
    .strict(),
  FINES: z
    .object({
      automaticSync: z.boolean(),
      syncIntervalMinutes: z.number().int().min(15).max(1440),
      notifyOnNewFine: z.boolean(),
    })
    .strict(),
  BACKUPS: z
    .object({
      checkHour: time,
      retentionDays: z.number().int().min(1).max(365),
      notifyOnFailure: z.boolean(),
    })
    .strict(),
  ONE_C: z
    .object({
      exchangeMode: z.enum(['IMPORT', 'EXPORT', 'BIDIRECTIONAL']),
      syncIntervalMinutes: z.number().int().min(15).max(1440),
    })
    .strict(),
};

export function parseCompanyModuleSettings(
  key: CompanyModuleKey,
  input: unknown,
): ModuleSettingsValues {
  if (key === 'DIADOC') throw new Error('DIADOC_SETTINGS_ARE_DEDICATED');
  return settingsSchemas[key].parse(input) as ModuleSettingsValues;
}
