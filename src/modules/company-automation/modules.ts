import type { CompanyModuleIcon, CompanyModuleKey } from './types';

export type CompanyModuleDefinition = {
  key: CompanyModuleKey;
  title: string;
  description: string;
  icon: CompanyModuleIcon;
  version: string;
  author: 'Pashadark';
  availableVersion?: string;
};

export const COMPANY_MODULES: readonly CompanyModuleDefinition[] = [
  {
    key: 'AVITO',
    title: 'Авито',
    description:
      'Принимает новые обращения по аренде, уточняет автомобиль и даты, передаёт менеджеру готовую заявку.',
    icon: 'message',
    version: '1.0.0',
    author: 'Pashadark',
    availableVersion: '1.1.0',
  },
  {
    key: 'STAFF_BOT',
    title: 'Рабочий бот',
    description:
      'Отправляет сотрудникам события автопарка, аренды, штрафы и рабочие напоминания в Telegram.',
    icon: 'users',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'CLIENT_BOT',
    title: 'Клиентский бот',
    description:
      'Предупреждает водителя о геозонах и важных событиях, показывает данные аренды и сроки оплаты.',
    icon: 'user',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'GLONASSSOFT',
    title: 'ГЛОНАСССофт',
    description:
      'Получает координаты, скорость и состояние автомобилей, формирует маршруты и события мониторинга.',
    icon: 'satellite',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'GEOFENCES',
    title: 'Геозоны',
    description:
      'Сравнивает GPS-точки с разрешённой территорией аренды, сообщает о выезде и возвращении.',
    icon: 'map',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'DRIVING_SAFETY',
    title: 'Опасное вождение',
    description:
      'Анализирует телеметрию, фиксирует превышения, резкие разгоны и торможения, создаёт события.',
    icon: 'activity',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'SERVICE_AND_IMPOUND',
    title: 'Сервис и штрафстоянки',
    description:
      'Подтверждает длительную стоянку в сервисе или на штрафстоянке и уведомляет рабочий бот.',
    icon: 'tool',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'RETURNS_AND_PAYMENTS',
    title: 'Возвраты и платежи',
    description:
      'Контролирует возвраты, регулярные платежи и аренды с выкупом, заранее отправляет напоминания.',
    icon: 'calendar',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'FINES',
    title: 'Штрафы',
    description:
      'Синхронизирует штрафы, связывает их с автомобилем и клиентом, сообщает о новых начислениях.',
    icon: 'file',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'BACKUPS',
    title: 'Резервные копии',
    description:
      'Проверяет резервное копирование и показывает время последней подтверждённой копии.',
    icon: 'database',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'ONE_C',
    title: '1С',
    description:
      'Синхронизирует с 1С клиентов, договоры аренды, платежи и штрафы. Обмен данными и настройка подключения появятся в следующей версии.',
    icon: 'refresh',
    version: '0.1.0',
    author: 'Pashadark',
  },
  {
    key: 'DIADOC',
    title: 'Контур.Диадок',
    description:
      'Автоматизирует обмен юридически значимыми электронными документами: отправку, получение и контроль статусов через API Диадока.',
    icon: 'file',
    version: '0.1.0',
    author: 'Pashadark',
  },
] as const;

export const COMPANY_MODULE_BY_KEY = Object.fromEntries(
  COMPANY_MODULES.map((module) => [module.key, module]),
) as Record<CompanyModuleKey, CompanyModuleDefinition>;
