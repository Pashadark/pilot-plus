import type { CompanyModuleIcon, CompanyModuleKey } from './types';

export type CompanyModuleDefinition = {
  key: CompanyModuleKey;
  title: string;
  description: string;
  icon: CompanyModuleIcon;
};

export const COMPANY_MODULES: readonly CompanyModuleDefinition[] = [
  {
    key: 'AVITO',
    title: 'Авито',
    description: 'Автоматически обрабатывает новые обращения и помогает не терять клиентов.',
    icon: 'message',
  },
  {
    key: 'STAFF_BOT',
    title: 'Рабочий бот',
    description: 'Отправляет сотрудникам события автопарка и рабочие напоминания.',
    icon: 'users',
  },
  {
    key: 'CLIENT_BOT',
    title: 'Клиентский бот',
    description: 'Предупреждает водителя и показывает важную информацию по аренде.',
    icon: 'user',
  },
  {
    key: 'GLONASSSOFT',
    title: 'ГЛОНАСССофт',
    description: 'Получает координаты, маршруты и телематические данные автомобилей.',
    icon: 'satellite',
  },
  {
    key: 'GEOFENCES',
    title: 'Геозоны',
    description: 'Контролирует разрешённые территории и предупреждает о выезде.',
    icon: 'map',
  },
  {
    key: 'DRIVING_SAFETY',
    title: 'Опасное вождение',
    description: 'Фиксирует превышения, резкие разгоны и торможения.',
    icon: 'activity',
  },
  {
    key: 'SERVICE_AND_IMPOUND',
    title: 'Сервис и штрафстоянки',
    description: 'Следит за длительными остановками в сервисе и на штрафстоянках.',
    icon: 'tool',
  },
  {
    key: 'RETURNS_AND_PAYMENTS',
    title: 'Возвраты и платежи',
    description: 'Напоминает о возвратах автомобилей и регулярных платежах.',
    icon: 'calendar',
  },
  {
    key: 'FINES',
    title: 'Штрафы',
    description: 'Обновляет штрафы и отправляет уведомления ответственным.',
    icon: 'file',
  },
  {
    key: 'BACKUPS',
    title: 'Резервные копии',
    description: 'Показывает состояние автоматического резервного копирования.',
    icon: 'database',
  },
] as const;

export const COMPANY_MODULE_BY_KEY = Object.fromEntries(
  COMPANY_MODULES.map((module) => [module.key, module]),
) as Record<CompanyModuleKey, CompanyModuleDefinition>;
