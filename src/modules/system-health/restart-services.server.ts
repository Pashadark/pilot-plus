import 'server-only';

import { randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { writeAuditLog } from '@/modules/admin/audit/write-audit-log';

const confirmationPhrase = 'ПЕРЕЗАПУСТИТЬ';
const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const states = new Set(['accepted', 'restarting', 'waiting', 'healthy', 'failed']);
const cooldownMs = 60_000;
const staleStatusMs = 5 * 60_000;

type Actor = { id: string; email: string };
export type ServiceRestartState =
  | 'accepted'
  | 'restarting'
  | 'waiting'
  | 'healthy'
  | 'failed';

export interface ServiceRestartStatus {
  requestId: string;
  state: ServiceRestartState;
  requestedAt: string;
  updatedAt: string;
  errorCode: string | null;
}

interface RestartControllerDependencies {
  root: string;
  now(): Date;
  createRequestId(): string;
  writeFile: typeof writeFile;
  rename: typeof rename;
  readFile: typeof readFile;
  audit: typeof writeAuditLog;
}

function validRoot(root: string) {
  if (!root || !path.isAbsolute(root)) throw new Error('RESTART_CONTROL_DIR_INVALID');
  return path.resolve(root);
}

function paths(root: string, requestId: string) {
  const safeRoot = validRoot(root);
  return {
    request: path.join(safeRoot, 'requests', `${requestId}.request.json`),
    temporary: path.join(safeRoot, 'staging', `${requestId}.request.json.tmp`),
    status: path.join(safeRoot, 'status', `${requestId}.status.json`),
  };
}

function isMissing(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}

function parseObject(raw: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function createServiceRestartController(dependencies: RestartControllerDependencies) {
  let cooldownUntil = 0;

  return {
    async request(input: { confirmation: string; actor: Actor }): Promise<ServiceRestartStatus> {
      if (input.confirmation !== confirmationPhrase) {
        throw new Error('RESTART_CONFIRMATION_INVALID');
      }

      const now = dependencies.now();
      if (now.getTime() < cooldownUntil) throw new Error('RESTART_COOLDOWN');

      const requestId = dependencies.createRequestId();
      if (!requestIdPattern.test(requestId)) throw new Error('RESTART_REQUEST_ID_INVALID');
      cooldownUntil = now.getTime() + cooldownMs;
      const filePaths = paths(dependencies.root, requestId);
      const temporary = filePaths.temporary;
      const requestedAt = now.toISOString();
      const body = JSON.stringify({ requestId, requestedAt, actorUserId: input.actor.id });

      await dependencies.audit({
        actor: input.actor,
        action: 'UPDATE',
        entityType: 'SYSTEM',
        entityId: requestId,
        entityLabel: 'Supa Pro services restart',
        changes: { operation: 'restart-supapro-services', status: 'accepted' },
      });
      await dependencies.writeFile(temporary, body, {
        encoding: 'utf8',
        mode: 0o600,
        flag: 'wx',
      });
      await dependencies.rename(temporary, filePaths.request);

      return {
        requestId,
        state: 'accepted',
        requestedAt,
        updatedAt: requestedAt,
        errorCode: null,
      };
    },

    async read(requestId: string): Promise<ServiceRestartStatus | null> {
      if (!requestIdPattern.test(requestId)) return null;
      const filePaths = paths(dependencies.root, requestId);
      let statusRaw: string | null = null;
      try {
        statusRaw = await dependencies.readFile(filePaths.status, 'utf8');
      } catch (error) {
        if (!isMissing(error)) {
          return {
            requestId,
            state: 'failed',
            requestedAt: dependencies.now().toISOString(),
            updatedAt: dependencies.now().toISOString(),
            errorCode: 'RESTART_STATUS_UNAVAILABLE',
          };
        }
      }
      if (statusRaw === null) {
        let requestRaw: string;
        try {
          requestRaw = await dependencies.readFile(filePaths.request, 'utf8');
        } catch {
          return null;
        }
        const request = parseObject(requestRaw);
        if (
          !request ||
          request.requestId !== requestId ||
          typeof request.requestedAt !== 'string' ||
          !Number.isFinite(Date.parse(request.requestedAt))
        ) {
          return null;
        }
        return {
          requestId,
          state: 'accepted',
          requestedAt: request.requestedAt,
          updatedAt: request.requestedAt,
          errorCode: null,
        };
      }

      const status = parseObject(statusRaw);
      if (
        !status ||
        typeof status.state !== 'string' ||
        !states.has(status.state) ||
        typeof status.requestedAt !== 'string' ||
        !Number.isFinite(Date.parse(status.requestedAt)) ||
        typeof status.updatedAt !== 'string' ||
        !Number.isFinite(Date.parse(status.updatedAt))
      ) {
        return {
          requestId,
          state: 'failed',
          requestedAt: dependencies.now().toISOString(),
          updatedAt: dependencies.now().toISOString(),
          errorCode: 'RESTART_STATUS_INVALID',
        };
      }

      if (dependencies.now().getTime() - Date.parse(status.updatedAt) > staleStatusMs) {
        return {
          requestId,
          state: 'failed',
          requestedAt: status.requestedAt,
          updatedAt: status.updatedAt,
          errorCode: 'RESTART_STATUS_STALE',
        };
      }

      const safeErrorCode =
        status.state === 'failed' &&
        typeof status.errorCode === 'string' &&
        /^[A-Z][A-Z0-9_]{2,63}$/u.test(status.errorCode)
          ? status.errorCode
          : status.state === 'failed'
            ? 'RESTART_FAILED'
            : null;
      return {
        requestId,
        state: status.state as ServiceRestartState,
        requestedAt: status.requestedAt,
        updatedAt: status.updatedAt,
        errorCode: safeErrorCode,
      };
    },
  };
}

const restartController = createServiceRestartController({
  root: process.env.SUPAPRO_CONTROL_DIR ?? '',
  now: () => new Date(),
  createRequestId: randomUUID,
  writeFile,
  rename,
  readFile,
  audit: writeAuditLog,
});

export const requestServiceRestart = restartController.request;
export const readServiceRestartStatus = restartController.read;
