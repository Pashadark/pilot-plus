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

export type ModuleRatingData = {
  average: number | null;
  count: number;
  userScore: number | null;
};

export type ModuleSettingValue = string | number | boolean;
export type ModuleSettingsValues = Record<string, ModuleSettingValue>;

type ModuleSettingsFieldBase = {
  name: string;
  label: string;
  hint: string;
};

export type ModuleSettingsField =
  | (ModuleSettingsFieldBase & { kind: 'boolean' })
  | (ModuleSettingsFieldBase & {
      kind: 'number';
      min: number;
      max: number;
      step: number;
    })
  | (ModuleSettingsFieldBase & { kind: 'time' })
  | (ModuleSettingsFieldBase & {
      kind: 'select';
      options: readonly { label: string; value: string }[];
    })
  | (ModuleSettingsFieldBase & { kind: 'text' | 'secret' });

export type ModuleSettingsDefinition = {
  kind: 'GENERIC' | 'DIADOC';
  title: string;
  description: string;
  fields: readonly ModuleSettingsField[];
  defaults: ModuleSettingsValues;
};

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
  capabilities: readonly string[];
  changelog: readonly string[];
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
  settingsKind: 'GENERIC' | 'DIADOC';
  canConfigure?: boolean;
  rating: ModuleRatingData;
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
