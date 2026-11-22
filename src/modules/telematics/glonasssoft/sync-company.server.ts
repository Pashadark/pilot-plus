import 'server-only';

import { prisma as defaultPrisma } from '@/database/prisma/client';
import { decryptField } from '@/services/security/field-encryption';
import { findRussiaBorderProximity } from '@/modules/geography/russia-border';
import { detectConfirmedImpoundStay } from '@/modules/geography/impound-lots';
import { processFuelStationPosition } from '@/modules/fuel-stations/server/visit-service';
import { processVehicleServicePosition } from '@/modules/vehicles/server/service-visit-service';
import {
  queueClientRegionalGeofenceNotifications,
  type ClientRegionalGeofenceNotificationRepository,
} from '@/modules/bot-api/client-regional-geofence-notifications';
import {
  evaluateRegionalGeofencePosition,
  type RegionalGeofenceDatabase,
} from '@/modules/regional-geofences/server/evaluate-position';

import { GlonassSoftClient } from './client.server';
import { glonassSoftPositionExternalId } from './position-external-id';
import {
  detectAndPersistHarshAcceleration,
  type HarshAccelerationRepository,
} from './harsh-acceleration-events.server';
import {
  detectAndPersistHarshBraking,
  type HarshBrakingRepository,
} from './harsh-braking-events.server';

export class TelematicsSyncError extends Error {
  constructor(public readonly code: 'NOT_CONFIGURED') {
    super('Интеграция GLONASSSoft не настроена.');
    this.name = 'TelematicsSyncError';
  }
}

type LastData = Awaited<ReturnType<GlonassSoftClient['getLastData']>>[number];
type TerminalMessage = Awaited<ReturnType<GlonassSoftClient['getTerminalMessages']>>[number];

const SPEEDING_ALERT_THRESHOLD_KPH = 145;
const MAX_MOTION_HISTORY_LOOKBACK_MS = 10 * 60_000;
const MAX_MOTION_EVENT_POINTS = 1_200;

interface SyncDatabase {
  telematicsIntegration: {
    findUnique(args: unknown): Promise<{
      companyId: string;
      baseUrl: string;
      usernameEncrypted: string;
      passwordEncrypted: string;
      enabled: boolean;
    } | null>;
    updateMany(args: unknown): Promise<{ count: number }>;
  };
  telematicsVehicleLink: {
    findMany(args: unknown): Promise<
      Array<{
        vehicleId: string;
        externalId: string;
        registrationNumberNormalized: string;
      }>
    >;
  };
  vehiclePosition?: {
    createMany?(args: unknown): Promise<{ count: number }>;
    groupBy?(
      args: unknown,
    ): Promise<Array<{ vehicleId: string; _max: { recordedAt: Date | null } }>>;
    findMany?(args: unknown): Promise<Array<{ vehicleId: string; recordedAt: Date }>>;
  };
  $transaction<T>(callback: (database: SyncTransaction) => Promise<T>): Promise<T>;
}

interface SyncTransaction {
  $queryRaw?<T>(query: unknown): Promise<T>;
  $executeRaw?(query: unknown): Promise<number>;
  vehiclePosition: {
    createMany(args: unknown): Promise<{ count: number }>;
    findFirst?: (args: unknown) => Promise<{
      id?: string;
      latitude: unknown;
      longitude: unknown;
      speedKph: number | null;
      recordedAt: Date;
    } | null>;
    findMany?: (args: unknown) => Promise<
      Array<{
        id?: string;
        latitude: unknown;
        longitude: unknown;
        speedKph: number | null;
        recordedAt: Date;
      }>
    >;
  };
  vehicleEvent?: {
    createMany(args: unknown): Promise<{ count: number }>;
    upsert?(args: unknown): Promise<{ id: string }>;
  };
  companyGpsSettings?: { findUnique(args: unknown): Promise<unknown> };
  vehicleGpsSettingsOverride?: { findUnique(args: unknown): Promise<unknown> };
  vehicle: {
    updateMany(args: unknown): Promise<{ count: number }>;
    findFirst?: (args: unknown) => Promise<{
      engineHours: unknown | null;
      make?: string | null;
      modelName?: string | null;
      model?: string | null;
      registrationNumber?: string | null;
    } | null>;
  };
  rental?: {
    findFirst(args: unknown): Promise<{
      id?: string;
      clientId?: string;
      contractNumber: string | null;
      client: { firstName: string; middleName: string | null; lastName: string };
    } | null>;
  };
  telegramGroupBinding?: {
    findUnique(args: unknown): Promise<{ telegramChatId: string } | null>;
  };
  telegramIdentity?: {
    findUnique(args: unknown): Promise<{ id: string; isActive: boolean } | null>;
  };
  botNotificationJob?: { createMany(args: unknown): Promise<{ count: number }> };
  fuelStation?: { findMany(args: unknown): Promise<unknown[]> };
  fuelStationVisit?: {
    findFirst(args: unknown): Promise<unknown>;
    create(args: unknown): Promise<unknown>;
    update(args: unknown): Promise<unknown>;
  };
  vehicleServiceVisit?: {
    findFirst(args: unknown): Promise<unknown>;
    create(args: unknown): Promise<{ id: string }>;
    update(args: unknown): Promise<unknown>;
  };
}

interface SyncClient {
  getLastData(externalIds: readonly string[]): Promise<readonly LastData[]>;
  getTerminalMessages?(input: {
    externalId: string;
    from: Date;
    to: Date;
  }): Promise<readonly TerminalMessage[]>;
}

interface MotionHistoryWindow {
  from: Date;
  to: Date;
  points: TerminalMessage[];
}

interface SyncDependencies {
  prisma: SyncDatabase;
  createClient(input: { baseUrl: string; username: string; password: string }): SyncClient;
  decrypt(value: string): string;
  now(): Date;
}

export async function syncCompanyLatestPositions(
  companyId: string,
  dependencies?: Partial<SyncDependencies>,
) {
  const deps = {
    prisma: dependencies?.prisma ?? (defaultPrisma as unknown as SyncDatabase),
    createClient: dependencies?.createClient ?? ((input) => new GlonassSoftClient(input)),
    decrypt:
      dependencies?.decrypt ??
      ((value: string) => {
        const encryptionKey = process.env.CLIENT_DATA_ENCRYPTION_KEY;
        if (!encryptionKey) throw new TelematicsSyncError('NOT_CONFIGURED');
        return decryptField(value, encryptionKey);
      }),
    now: dependencies?.now ?? (() => new Date()),
  };
  const integration = await deps.prisma.telematicsIntegration.findUnique({
    where: { companyId, enabled: true },
  });
  if (!integration?.enabled) throw new TelematicsSyncError('NOT_CONFIGURED');

  const links = await deps.prisma.telematicsVehicleLink.findMany({
    where: { companyId, provider: 'GLONASSSOFT', vehicle: { archivedAt: null } },
    orderBy: { externalId: 'asc' },
    select: {
      vehicleId: true,
      externalId: true,
      registrationNumberNormalized: true,
    },
  });
  const attemptedAt = deps.now();
  await deps.prisma.telematicsIntegration.updateMany({
    where: { companyId, enabled: true },
    data: { lastAttemptAt: attemptedAt },
  });
  if (links.length === 0) {
    await deps.prisma.telematicsIntegration.updateMany({
      where: { companyId, enabled: true },
      data: { lastSuccessAt: attemptedAt, lastErrorCode: null },
    });
    return { requested: 0, saved: 0, skipped: 0, changedVehicleIds: [] as string[] };
  }

  try {
    const client = deps.createClient({
      baseUrl: integration.baseUrl,
      username: deps.decrypt(integration.usernameEncrypted),
      password: deps.decrypt(integration.passwordEncrypted),
    });
    const data = await client.getLastData(links.map((link) => link.externalId));
    const linkByExternalId = new Map(links.map((link) => [link.externalId, link]));
    const motionHistoryByVehicle = await loadMotionHistoryWindows({
      companyId,
      client,
      data,
      links,
      prisma: deps.prisma,
    });
    let saved = 0;
    let skipped = 0;
    const changedVehicleIds: string[] = [];
    await deps.prisma.$transaction(async (database) => {
      for (const point of data) {
        const link = linkByExternalId.get(point.externalId);
        if (!link) {
          skipped += 1;
          continue;
        }
        const motionHistory = motionHistoryByVehicle.get(link.vehicleId);
        const changed = await savePoint(database, companyId, link.vehicleId, point, {
          deferMotionDetection: motionHistory !== undefined,
        });
        if (changed) {
          if (motionHistory) {
            await saveMotionHistoryPoints(
              database,
              link.vehicleId,
              link.externalId,
              motionHistory.points,
              deps.now(),
            );
            await persistMotionEventsForWindow(database, companyId, link.vehicleId, motionHistory);
          }
          saved += 1;
          changedVehicleIds.push(link.vehicleId);
        }
      }
    });
    const successfulAt = deps.now();
    await deps.prisma.telematicsIntegration.updateMany({
      where: { companyId, enabled: true },
      data: { lastSuccessAt: successfulAt, lastErrorCode: null },
    });
    return {
      requested: links.length,
      saved,
      skipped,
      changedVehicleIds: [...new Set(changedVehicleIds)].sort(),
    };
  } catch (error) {
    await deps.prisma.telematicsIntegration.updateMany({
      where: { companyId, enabled: true },
      data: { lastErrorCode: safeErrorCode(error) },
    });
    throw error;
  }
}

async function loadMotionHistoryWindows(input: {
  companyId: string;
  client: SyncClient;
  data: readonly LastData[];
  links: readonly { vehicleId: string; externalId: string }[];
  prisma: SyncDatabase;
}): Promise<Map<string, MotionHistoryWindow>> {
  const result = new Map<string, MotionHistoryWindow>();
  const positionRepository = input.prisma.vehiclePosition;
  if (!input.client.getTerminalMessages || !positionRepository?.findMany) return result;

  const vehicleIds = input.links.map((link) => link.vehicleId);
  const previousAtByVehicle = new Map<string, Date>();
  if (positionRepository.groupBy) {
    const previousRows = await positionRepository.groupBy({
      by: ['vehicleId'],
      where: { vehicleId: { in: vehicleIds }, provider: 'GLONASSSOFT' },
      _max: { recordedAt: true },
    });
    for (const row of previousRows) {
      if (row._max.recordedAt) previousAtByVehicle.set(row.vehicleId, row._max.recordedAt);
    }
  } else {
    // The fallback is intentionally bounded to one row per vehicle. Prisma's client-side
    // `distinct` implementation can otherwise materialize the full position history.
    for (const vehicleId of vehicleIds) {
      const [previous] = await positionRepository.findMany({
        where: { vehicleId, provider: 'GLONASSSOFT' },
        select: { vehicleId: true, recordedAt: true },
        orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
        take: 1,
      });
      if (previous) previousAtByVehicle.set(previous.vehicleId, previous.recordedAt);
    }
  }
  const linkByExternalId = new Map(input.links.map((link) => [link.externalId, link] as const));

  for (const latest of input.data) {
    const link = linkByExternalId.get(latest.externalId);
    if (!link) continue;
    const latestAt = new Date(latest.recordedAt);
    const previousAt = previousAtByVehicle.get(link.vehicleId);
    if (previousAt && previousAt.getTime() >= latestAt.getTime()) continue;

    const earliestAllowed = latestAt.getTime() - MAX_MOTION_HISTORY_LOOKBACK_MS;
    const from = new Date(Math.max(previousAt?.getTime() ?? earliestAllowed, earliestAllowed));
    const to = new Date(latestAt.getTime() + 1);
    try {
      const messages = await input.client.getTerminalMessages({
        externalId: link.externalId,
        from,
        to,
      });
      const pointsByExternalId = new Map<string, TerminalMessage>();
      for (const message of messages) {
        const recordedAt = new Date(message.recordedAt);
        if (recordedAt < from || recordedAt >= latestAt) continue;
        pointsByExternalId.set(message.externalId, message);
      }
      const points = [...pointsByExternalId.values()]
        .sort(
          (left, right) =>
            new Date(left.recordedAt).getTime() - new Date(right.recordedAt).getTime(),
        )
        .slice(-MAX_MOTION_EVENT_POINTS);
      result.set(link.vehicleId, {
        from: points[0] ? new Date(points[0].recordedAt) : from,
        to: latestAt,
        points,
      });
    } catch (error) {
      console.error('glonasssoft-motion-history-sync-failed', {
        companyId: input.companyId,
        vehicleId: link.vehicleId,
        code: safeErrorCode(error),
      });
    }
  }

  return result;
}

async function saveMotionHistoryPoints(
  database: SyncTransaction,
  vehicleId: string,
  externalVehicleId: string,
  points: readonly TerminalMessage[],
  receivedAt: Date,
): Promise<void> {
  if (points.length === 0) return;
  await database.vehiclePosition.createMany({
    data: points.map((point) => {
      const recordedAt = new Date(point.recordedAt);
      return {
        vehicleId,
        latitude: point.latitude,
        longitude: point.longitude,
        speedKph: Math.round(point.speedKph),
        odometerKm: point.odometerKm,
        recordedAt,
        provider: 'GLONASSSOFT',
        externalId: glonassSoftPositionExternalId(externalVehicleId, recordedAt),
        providerRecordedAt: recordedAt,
        receivedAt,
      };
    }),
    skipDuplicates: true,
  });
}

async function persistMotionEventsForWindow(
  database: SyncTransaction,
  companyId: string,
  vehicleId: string,
  window: MotionHistoryWindow,
): Promise<void> {
  if (!database.vehiclePosition.findMany) return;
  const positions = await database.vehiclePosition.findMany({
    where: {
      vehicleId,
      provider: 'GLONASSSOFT',
      recordedAt: { gte: window.from, lte: window.to },
    },
    select: { id: true },
    orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
    take: MAX_MOTION_EVENT_POINTS,
  });
  const endPositionIds = positions.flatMap((position) =>
    typeof position.id === 'string' ? [position.id] : [],
  );
  if (endPositionIds.length === 0) return;
  await persistHarshAccelerationEvent(database, companyId, vehicleId, null, endPositionIds);
  await persistHarshBrakingEvent(database, companyId, vehicleId, null, endPositionIds);
}

async function savePoint(
  database: SyncTransaction,
  companyId: string,
  vehicleId: string,
  point: LastData,
  options: { deferMotionDetection?: boolean } = {},
): Promise<boolean> {
  const recordedAt = new Date(point.recordedAt);
  const providerReceivedAt = new Date(point.receivedAt);
  const externalId = glonassSoftPositionExternalId(point.externalId, recordedAt);
  const previous = database.vehiclePosition.findFirst
    ? await database.vehiclePosition.findFirst({
        where: { vehicleId, provider: 'GLONASSSOFT', recordedAt: { lt: recordedAt } },
        select: { latitude: true, longitude: true, speedKph: true, recordedAt: true },
        orderBy: [{ recordedAt: 'desc' }, { id: 'desc' }],
      })
    : null;
  const currentVehicle = database.vehicle.findFirst
    ? await database.vehicle.findFirst({
        where: { id: vehicleId, companyId },
        select: {
          engineHours: true,
          make: true,
          modelName: true,
          model: true,
          registrationNumber: true,
        },
      })
    : null;
  const heading = previous
    ? bearingDegrees(
        Number(previous.longitude),
        Number(previous.latitude),
        point.longitude,
        point.latitude,
      )
    : null;
  const elapsedMs = previous ? recordedAt.getTime() - previous.recordedAt.getTime() : 0;
  const engineHours =
    currentVehicle &&
    Number.isFinite(Number(currentVehicle.engineHours)) &&
    elapsedMs > 0 &&
    elapsedMs <= 15 * 60_000 &&
    (point.speedKph > 0 || (previous?.speedKph ?? 0) > 0)
      ? Math.round((Number(currentVehicle.engineHours) + elapsedMs / 3_600_000) * 10) / 10
      : null;
  const inserted = await database.vehiclePosition.createMany({
    data: [
      {
        vehicleId,
        latitude: point.latitude,
        longitude: point.longitude,
        speedKph: Math.round(point.speedKph),
        heading,
        odometerKm: point.odometerKm,
        fuelLevelPercent: point.fuelPercent,
        address: point.address,
        recordedAt,
        provider: 'GLONASSSOFT',
        externalId,
        providerRecordedAt: recordedAt,
        receivedAt: providerReceivedAt,
      },
    ],
    skipDuplicates: true,
  });
  if (inserted.count === 0) return false;
  await database.vehicle.updateMany({
    where: { id: vehicleId, companyId, archivedAt: null },
    data: {
      ...(point.odometerKm === null ? {} : { odometerKm: point.odometerKm }),
      ...(engineHours === null ? {} : { engineHours }),
      status: stateToStatus(point.state),
    },
  });
  if (!options.deferMotionDetection) {
    await persistHarshAccelerationEvent(database, companyId, vehicleId, externalId);
    await persistHarshBrakingEvent(database, companyId, vehicleId, externalId);
  }
  const previousSpeedKph = previous?.speedKph ?? null;
  const crossedSpeedingThreshold =
    point.speedKph >= SPEEDING_ALERT_THRESHOLD_KPH &&
    (previousSpeedKph === null || previousSpeedKph < SPEEDING_ALERT_THRESHOLD_KPH);
  if (crossedSpeedingThreshold) {
    await database.vehicleEvent?.createMany({
      data: [
        {
          vehicleId,
          type: 'SPEEDING',
          severity: 'DANGER',
          title: `Скорость ${Math.round(point.speedKph)} км/ч`,
          description: `Зафиксирована скорость ${SPEEDING_ALERT_THRESHOLD_KPH} км/ч или выше.`,
          location: point.address,
          recordedAt,
          provider: 'GLONASSSOFT',
          externalId: `${externalId}:speeding-${SPEEDING_ALERT_THRESHOLD_KPH}`,
        },
      ],
      skipDuplicates: true,
    });
  }
  await enqueueBorderAlert(database, companyId, vehicleId, recordedAt, point, currentVehicle);
  if (database.$queryRaw && database.$executeRaw && database.vehicleEvent?.upsert) {
    const regionalGeofenceResult = await evaluateRegionalGeofencePosition(
      database as unknown as RegionalGeofenceDatabase,
      {
        companyId,
        vehicleId,
        position: {
          latitude: point.latitude,
          longitude: point.longitude,
          speedKph: point.speedKph,
          recordedAt,
          receivedAt: providerReceivedAt,
        },
        previous: previous
          ? {
              latitude: Number(previous.latitude),
              longitude: Number(previous.longitude),
              recordedAt: previous.recordedAt,
            }
          : null,
      },
    ).catch((error: unknown) => {
      console.error('regional-geofence-evaluation-failed', {
        companyId,
        vehicleId,
        recordedAt: recordedAt.toISOString(),
        error: error instanceof Error ? error.message : 'unknown',
      });
      return null;
    });
    if (
      regionalGeofenceResult?.eventType === 'OUTSIDE' &&
      regionalGeofenceResult.eventId &&
      database.telegramIdentity?.findUnique &&
      database.botNotificationJob?.createMany
    ) {
      await queueClientRegionalGeofenceNotifications({
        companyId,
        vehicleId,
        rentalId: regionalGeofenceResult.rentalId,
        clientId: regionalGeofenceResult.clientId,
        eventId: regionalGeofenceResult.eventId,
        geofenceVersion: regionalGeofenceResult.geofenceVersion,
        recordedAt,
        prisma: database as ClientRegionalGeofenceNotificationRepository,
      }).catch((error: unknown) => {
        console.error('client-regional-geofence-notification-failed', {
          companyId,
          vehicleId,
          eventId: regionalGeofenceResult.eventId,
          error: error instanceof Error ? error.message : 'unknown',
        });
      });
    }
  }
  await enqueueImpoundAlert(database, companyId, vehicleId, recordedAt);
  if (database.vehicleServiceVisit) {
    await processVehicleServicePosition(database as never, {
      companyId,
      vehicleId,
      latitude: point.latitude,
      longitude: point.longitude,
      recordedAt,
      receivedAt: providerReceivedAt,
    });
  }
  if (database.fuelStation && database.fuelStationVisit) {
    await processFuelStationPosition(database as never, {
      companyId,
      vehicleId,
      latitude: point.latitude,
      longitude: point.longitude,
      recordedAt,
    }).catch(() => undefined);
  }
  return true;
}

async function persistHarshAccelerationEvent(
  database: SyncTransaction,
  companyId: string,
  vehicleId: string,
  positionExternalId: string | null,
  endPositionIds?: readonly string[],
) {
  if (
    !database.companyGpsSettings?.findUnique ||
    !database.vehicleGpsSettingsOverride?.findUnique ||
    !database.vehiclePosition.findMany ||
    !database.vehiclePosition.findFirst ||
    !database.rental?.findFirst ||
    !database.vehicleEvent?.upsert
  ) {
    return;
  }

  const latestPosition = endPositionIds
    ? null
    : await database.vehiclePosition.findFirst({
        where: { vehicleId, provider: 'GLONASSSOFT', externalId: positionExternalId },
        select: {
          id: true,
          latitude: true,
          longitude: true,
          speedKph: true,
          recordedAt: true,
        },
      });
  if (!endPositionIds && !latestPosition?.id) return;

  await detectAndPersistHarshAcceleration({
    companyId,
    vehicleId,
    ...(endPositionIds ? { endPositionIds } : { latestPositionId: latestPosition?.id as string }),
    prisma: database as unknown as HarshAccelerationRepository,
  }).catch((error: unknown) => {
    console.error('harsh-acceleration-detection-failed', {
      companyId,
      vehicleId,
      code: safeErrorCode(error),
    });
  });
}

async function persistHarshBrakingEvent(
  database: SyncTransaction,
  companyId: string,
  vehicleId: string,
  positionExternalId: string | null,
  endPositionIds?: readonly string[],
) {
  if (
    !database.companyGpsSettings?.findUnique ||
    !database.vehicleGpsSettingsOverride?.findUnique ||
    !database.vehiclePosition.findMany ||
    !database.vehiclePosition.findFirst ||
    !database.rental?.findFirst ||
    !database.vehicleEvent?.upsert
  ) {
    return;
  }

  const latestPosition = endPositionIds
    ? null
    : await database.vehiclePosition.findFirst({
        where: { vehicleId, provider: 'GLONASSSOFT', externalId: positionExternalId },
        select: {
          id: true,
          latitude: true,
          longitude: true,
          speedKph: true,
          recordedAt: true,
        },
      });
  if (!endPositionIds && !latestPosition?.id) return;

  await detectAndPersistHarshBraking({
    companyId,
    vehicleId,
    ...(endPositionIds ? { endPositionIds } : { latestPositionId: latestPosition?.id as string }),
    prisma: database as unknown as HarshBrakingRepository,
  }).catch((error: unknown) => {
    console.error('harsh-braking-detection-failed', {
      companyId,
      vehicleId,
      code: safeErrorCode(error),
    });
  });
}

async function enqueueImpoundAlert(
  database: SyncTransaction,
  companyId: string,
  vehicleId: string,
  recordedAt: Date,
) {
  if (
    !database.vehiclePosition.findMany ||
    !database.telegramGroupBinding?.findUnique ||
    !database.botNotificationJob?.createMany
  ) {
    return;
  }
  const recentPositions = await database.vehiclePosition.findMany({
    where: {
      vehicleId,
      provider: 'GLONASSSOFT',
      recordedAt: {
        gte: new Date(recordedAt.getTime() - 45 * 60_000),
        lte: recordedAt,
      },
    },
    select: { latitude: true, longitude: true, speedKph: true, recordedAt: true },
    orderBy: [{ recordedAt: 'asc' }, { id: 'asc' }],
    take: 100,
  });
  const stay = detectConfirmedImpoundStay(
    recentPositions.map((position) => ({
      latitude: Number(position.latitude),
      longitude: Number(position.longitude),
      speedKph: position.speedKph,
      recordedAt: position.recordedAt,
    })),
  );
  if (!stay) return;
  const { lot, enteredAt } = stay;
  const binding = await database.telegramGroupBinding.findUnique({
    where: { companyId },
    select: { telegramChatId: true },
  });
  if (!binding) return;
  const rental = database.rental
    ? await database.rental.findFirst({
        where: {
          companyId,
          vehicleId,
          status: { in: ['CONFIRMED', 'ACTIVE'] },
          startsAt: { lte: recordedAt },
          endsAt: { gte: recordedAt },
        },
        orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          contractNumber: true,
          client: { select: { firstName: true, middleName: true, lastName: true } },
        },
      })
    : null;
  await database.botNotificationJob.createMany({
    data: [
      {
        companyId,
        chatId: binding.telegramChatId,
        template: 'OPERATIONAL_ALERT',
        eventKey: `impound-entry:${companyId}:${vehicleId}:${lot.id}:${moscowDateKey(enteredAt)}`,
        payload: {
          kind: 'IMPOUND_LOT_ENTRY',
          vehicleId,
          ...(rental?.id ? { rentalId: rental.id } : {}),
          impoundLotId: lot.id,
          recordedAt: recordedAt.toISOString(),
        },
        availableAt: recordedAt,
      },
    ],
    skipDuplicates: true,
  });
}

function moscowDateKey(value: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Moscow',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(value)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

async function enqueueBorderAlert(
  database: SyncTransaction,
  companyId: string,
  vehicleId: string,
  recordedAt: Date,
  point: LastData,
  vehicle: {
    make?: string | null;
    modelName?: string | null;
    model?: string | null;
    registrationNumber?: string | null;
  } | null,
) {
  if (!database.telegramGroupBinding?.findUnique || !database.botNotificationJob?.createMany) {
    return;
  }
  const proximity = findRussiaBorderProximity(point.latitude, point.longitude, 100);
  if (!proximity) return;
  const binding = await database.telegramGroupBinding.findUnique({
    where: { companyId },
    select: { telegramChatId: true },
  });
  if (!binding) return;
  const rental = database.rental
    ? await database.rental.findFirst({
        where: {
          companyId,
          vehicleId,
          status: { in: ['CONFIRMED', 'ACTIVE'] },
          startsAt: { lte: recordedAt },
          endsAt: { gte: recordedAt },
        },
        orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
        select: {
          contractNumber: true,
          client: { select: { firstName: true, middleName: true, lastName: true } },
        },
      })
    : null;
  const vehicleName = [
    vehicle?.make,
    vehicle?.modelName ?? vehicle?.model,
    vehicle?.registrationNumber,
  ]
    .filter(Boolean)
    .join(' ');
  const driverName = rental
    ? [rental.client.lastName, rental.client.firstName, rental.client.middleName]
        .filter(Boolean)
        .join(' ')
    : null;
  const message = [
    '⚠️ Машина приближается к границе России',
    vehicleName || `Автомобиль ${vehicleId}`,
    `Граница: ${proximity.country}`,
    `Расстояние: ${proximity.distanceKm.toFixed(1)} км`,
    driverName ? `Водитель: ${driverName}` : 'Водитель: не определён',
    rental?.contractNumber ? `Договор: ${rental.contractNumber}` : null,
    `Время: ${new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(recordedAt)}`,
  ]
    .filter(Boolean)
    .join('\n');
  const dayKey = recordedAt.toISOString().slice(0, 10);
  await database.botNotificationJob.createMany({
    data: [
      {
        companyId,
        chatId: binding.telegramChatId,
        template: 'OPERATIONAL_ALERT',
        eventKey: `border-approach:${companyId}:${vehicleId}:${proximity.countryCode}:${dayKey}:group`,
        payload: {
          kind: 'BORDER_APPROACH',
          vehicleId,
          borderCountry: proximity.country,
          borderDistanceKm: proximity.distanceKm,
          recordedAt: recordedAt.toISOString(),
          message,
        },
        availableAt: recordedAt,
      },
    ],
    skipDuplicates: true,
  });
}

function bearingDegrees(
  fromLongitude: number,
  fromLatitude: number,
  toLongitude: number,
  toLatitude: number,
) {
  const fromLat = (fromLatitude * Math.PI) / 180;
  const toLat = (toLatitude * Math.PI) / 180;
  const deltaLongitude = ((toLongitude - fromLongitude) * Math.PI) / 180;
  const bearing = Math.atan2(
    Math.sin(deltaLongitude) * Math.cos(toLat),
    Math.cos(fromLat) * Math.sin(toLat) -
      Math.sin(fromLat) * Math.cos(toLat) * Math.cos(deltaLongitude),
  );
  return Math.round(((((bearing * 180) / Math.PI + 360) % 360) + 360) % 360);
}

function stateToStatus(state: number) {
  if (state === 4) return 'MOVING';
  if (state === 2 || state === 3) return 'IDLE';
  return 'OFFLINE';
}

function safeErrorCode(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    /^(INVALID_REQUEST|AUTH_REJECTED|FORBIDDEN|RATE_LIMITED|TIMEOUT|UNAVAILABLE|INVALID_RESPONSE)$/u.test(
      error.code,
    )
  ) {
    return error.code;
  }
  return 'UNAVAILABLE';
}
