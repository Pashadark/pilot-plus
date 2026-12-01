export const COMPANY_MODULE_KEYS = [
  'AVITO',
  'STAFF_BOT',
  'CLIENT_BOT',
  'GLONASSSOFT',
  'GEOFENCES',
  'DRIVING_SAFETY',
  'SERVICE_AND_IMPOUND',
  'RETURNS_AND_PAYMENTS',
  'FINES',
  'BACKUPS',
  'ONE_C',
  'DIADOC',
] as const;

export type CompanyModuleKey = (typeof COMPANY_MODULE_KEYS)[number];

export type CompanyModuleStatus = 'ENABLED' | 'DISABLED' | 'ERROR';

export type DiadocSettingsData = {
  environment: 'TEST' | 'PRODUCTION';
  boxId: string;
  apiKeyConfigured: boolean;
  accessTokenConfigured: boolean;
  enabled: boolean;
  verifiedAt: string | null;
  lastErrorCode: string | null;
};

export type CompanyModuleCardData = {
  key: CompanyModuleKey;
  title: string;
  description: string;
  icon: CompanyModuleIcon;
  version: string;
  author: 'Pashadark';
  availableVersion?: string;
  status: CompanyModuleStatus;
  canToggle: boolean;
  enabled: boolean;
  lastSuccessAt?: string | null;
  error?: string | null;
  connectionHref?: string | null;
  settingsKind?: 'DIADOC';
  canConfigure?: boolean;
};

export type CompanyModuleIcon =
  | 'message'
  | 'users'
  | 'user'
  | 'satellite'
  | 'map'
  | 'activity'
  | 'tool'
  | 'calendar'
  | 'file'
  | 'database'
  | 'refresh';
