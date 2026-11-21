import 'server-only';

import { prisma } from '@/database/prisma/client';

import { checkTcpService } from './check-service';
import type { ServiceHealth, ServiceHealthStatus } from './types';

const SERVICE_TIMEOUT_MS = 1_000;

interface HealthEnvironment {
  NODE_ENV?: string;
  DATABASE_URL?: string;
  REDIS_HOST?: string;
  REDIS_PORT?: string;
  MQTT_HOST?: string;
  MQTT_PORT?: string;
  CLAMAV_HOST?: string;
  CLAMAV_PORT?: string;
}

interface SystemHealthDependencies {
  checkApplication: () => Promise<ServiceHealthStatus>;
  checkDatabase: () => Promise<ServiceHealthStatus>;
  checkTcp: typeof checkTcpService;
  environment: HealthEnvironment;
}

function parsePort(value: string | undefined) {
  if (!value) return undefined;
  const port = Number(value);
  return Number.isInteger(port) && port > 0 && port <= 65_535 ? port : undefined;
}

const tcpServiceConfig = {
  redis: { hostKey: 'REDIS_HOST', portKey: 'REDIS_PORT', defaultPort: 6379 },
  mqtt: { hostKey: 'MQTT_HOST', portKey: 'MQTT_PORT', defaultPort: 1883 },
  clamav: { hostKey: 'CLAMAV_HOST', portKey: 'CLAMAV_PORT', defaultPort: 3310 },
} as const;

function serviceConfig(
  environment: HealthEnvironment,
  service: 'redis' | 'mqtt' | 'clamav',
): { host?: string; port?: number; timeoutMs: number } {
  const isDevelopment = environment.NODE_ENV === 'development';
  const config = tcpServiceConfig[service];

  return {
    host: environment[config.hostKey] || (isDevelopment ? '127.0.0.1' : undefined),
    port:
      parsePort(environment[config.portKey]) ?? (isDevelopment ? config.defaultPort : undefined),
    timeoutMs: SERVICE_TIMEOUT_MS,
  };
}

const messages: Record<ServiceHealthStatus['status'], string> = {
  healthy: 'Сервис доступен.',
  unavailable: 'Сервис временно недоступен.',
  unconfigured: 'Сервис не настроен.',
};

function present(
  key: ServiceHealth['key'],
  label: string,
  status: ServiceHealthStatus,
): ServiceHealth {
  return {
    key,
    label,
    status: status.status,
    message: messages[status.status],
    latencyMs: status.latencyMs,
    checkedAt: status.checkedAt,
  };
}

function fallbackStatus(
  status: ServiceHealthStatus['status'],
  startedAt: number,
): ServiceHealthStatus {
  return {
    status,
    latencyMs: status === 'unconfigured' ? 0 : Math.min(SERVICE_TIMEOUT_MS, Date.now() - startedAt),
    checkedAt: new Date().toISOString(),
  };
}

async function checkPostgresql(): Promise<ServiceHealthStatus> {
  const startedAt = Date.now();
  if (!process.env.DATABASE_URL) {
    return {
      status: 'unconfigured',
      latencyMs: 0,
      checkedAt: new Date().toISOString(),
    };
  }

  try {
    await prisma.$queryRaw<Array<{ '?column?': number }>>`SELECT 1`;
    return {
      status: 'healthy',
      latencyMs: Math.max(0, Date.now() - startedAt),
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return {
      status: 'unavailable',
      latencyMs: Math.max(0, Date.now() - startedAt),
      checkedAt: new Date().toISOString(),
    };
  }
}

async function checkApplication(): Promise<ServiceHealthStatus> {
  const startedAt = Date.now();

  try {
    const response = Response.json({ status: 'ok' });
    if (!response.ok) throw new Error('Не удалось сформировать ответ API.');
    return {
      status: 'healthy',
      latencyMs: Math.max(0, Date.now() - startedAt),
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return {
      status: 'unavailable',
      latencyMs: Math.max(0, Date.now() - startedAt),
      checkedAt: new Date().toISOString(),
    };
  }
}

export function createSystemHealthChecker({
  checkApplication,
  checkDatabase,
  checkTcp,
  environment,
}: SystemHealthDependencies) {
  return async function getSystemHealth(): Promise<ServiceHealth[]> {
    const startedAt = Date.now();
    let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<void>((resolve) => {
      deadlineTimer = setTimeout(resolve, SERVICE_TIMEOUT_MS);
    });
    const redisConfig = serviceConfig(environment, 'redis');
    const mqttConfig = serviceConfig(environment, 'mqtt');
    const clamavConfig = serviceConfig(environment, 'clamav');

    const settleProbe = (
      probe: () => Promise<ServiceHealthStatus>,
      timeoutStatus: ServiceHealthStatus['status'],
    ) => {
      let probePromise: Promise<ServiceHealthStatus>;
      try {
        probePromise = probe();
      } catch {
        probePromise = Promise.resolve(fallbackStatus(timeoutStatus, startedAt));
      }

      return Promise.race([
        probePromise.catch(() => fallbackStatus(timeoutStatus, startedAt)),
        deadline.then(() => fallbackStatus(timeoutStatus, startedAt)),
      ]);
    };

    try {
      const [api, postgresql, redis, mqtt, clamav] = await Promise.all([
        settleProbe(checkApplication, 'unavailable'),
        settleProbe(checkDatabase, environment.DATABASE_URL ? 'unavailable' : 'unconfigured'),
        settleProbe(
          () => checkTcp(redisConfig),
          redisConfig.host && redisConfig.port ? 'unavailable' : 'unconfigured',
        ),
        settleProbe(
          () => checkTcp(mqttConfig),
          mqttConfig.host && mqttConfig.port ? 'unavailable' : 'unconfigured',
        ),
        settleProbe(
          () => checkTcp(clamavConfig),
          clamavConfig.host && clamavConfig.port ? 'unavailable' : 'unconfigured',
        ),
      ]);

      return [
        present('api', 'API СУПА ПРО', api),
        present('postgresql', 'PostgreSQL', postgresql),
        present('redis', 'Redis', redis),
        present('mqtt', 'MQTT', mqtt),
        present('clamav', 'ClamAV', clamav),
      ];
    } finally {
      clearTimeout(deadlineTimer);
    }
  };
}

export const getSystemHealth = createSystemHealthChecker({
  checkApplication,
  checkDatabase: checkPostgresql,
  checkTcp: checkTcpService,
  environment: process.env,
});

const serviceLabels: Record<ServiceHealth['key'], string> = {
  api: 'API СУПА ПРО',
  postgresql: 'PostgreSQL',
  redis: 'Redis',
  mqtt: 'MQTT',
  clamav: 'ClamAV',
};

export async function getSystemHealthService(key: ServiceHealth['key']): Promise<ServiceHealth> {
  const startedAt = Date.now();
  const runProbe = async (): Promise<ServiceHealthStatus> => {
    if (key === 'api') return checkApplication();
    if (key === 'postgresql') return checkPostgresql();
    const config = serviceConfig(process.env, key);
    if (!config.host || !config.port) return fallbackStatus('unconfigured', startedAt);
    return checkTcpService(config);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutStatus =
      key === 'postgresql' && !process.env.DATABASE_URL
        ? 'unconfigured'
        : ['redis', 'mqtt', 'clamav'].includes(key) &&
            !serviceConfig(process.env, key as 'redis' | 'mqtt' | 'clamav').host
          ? 'unconfigured'
          : 'unavailable';
    const status = await Promise.race([
      runProbe().catch(() => fallbackStatus(timeoutStatus, startedAt)),
      new Promise<ServiceHealthStatus>((resolve) => {
        timer = setTimeout(
          () => resolve(fallbackStatus(timeoutStatus, startedAt)),
          SERVICE_TIMEOUT_MS,
        );
      }),
    ]);
    return present(key, serviceLabels[key], status);
  } finally {
    clearTimeout(timer);
  }
}
