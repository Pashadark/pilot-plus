import type { MonitorState } from './monitor-model';

export const systemCheckKeys = [
  'host',
  'timeweb',
  'bot-host',
  'bot-process',
  'telegram',
  'avito',
  'glonasssoft',
  'rental-documents',
  'return-media',
  'client-documents',
  'api',
  'postgresql',
  'redis',
  'mqtt',
  'clamav',
] as const;

export type SystemCheckKey = (typeof systemCheckKeys)[number];
export type ActiveCheckState = Exclude<MonitorState, 'unknown' | 'disabled'> | 'unconfigured';

export interface ActiveCheckResult {
  key: SystemCheckKey;
  state: ActiveCheckState;
  checkedAt: string;
  latencyMs: number;
  message: string;
  errorCode: string | null;
  checkId?: string;
  delivery?: { status: 'pending' | 'sent' | 'error' };
}

const keySet = new Set<string>(systemCheckKeys);

export function isSystemCheckKey(value: string): value is SystemCheckKey {
  return keySet.has(value);
}
