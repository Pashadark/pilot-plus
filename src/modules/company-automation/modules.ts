import type { CompanyModuleIcon, CompanyModuleKey } from './types';

export type CompanyModuleDefinition = {
  key: CompanyModuleKey;
  title: string;
  description: string;
  capabilities: readonly string[];
  changelog: readonly string[];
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
    capabilities: ['Приём обращений по аренде', 'Уточнение автомобиля и дат', 'Передача заявки менеджеру'],
    changelog: ['Добавлена базовая обработка входящих обращений', 'Подготовлено обновление диалогового сценария'],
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
    capabilities: ['События автопарка в Telegram', 'Уведомления об арендах и штрафах', 'Рабочие напоминания'],
    changelog: ['Объединены уведомления по основным событиям автопарка'],
    icon: 'users',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'CLIENT_BOT',
    title: 'Клиентский бот',
    description:
      'Предупреждает водителя о геозонах и важных событиях, показывает данные аренды и сроки оплаты.',
    capabilities: ['Предупреждения о геозонах', 'Данные действующей аренды', 'Напоминания о сроках оплаты'],
    changelog: ['Добавлены данные аренды и клиентские предупреждения'],
    icon: 'user',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'GLONASSSOFT',
    title: 'ГЛОНАСССофт',
    description:
      'Получает координаты, скорость и состояние автомобилей, формирует маршруты и события мониторинга.',
    capabilities: ['Получение координат и скорости', 'Состояние автомобилей', 'Маршруты и события мониторинга'],
    changelog: ['Подключён приём живой телеметрии ГЛОНАСССофт'],
    icon: 'satellite',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'GEOFENCES',
    title: 'Геозоны',
    description:
      'Сравнивает GPS-точки с разрешённой территорией аренды, сообщает о выезде и возвращении.',
    capabilities: ['Проверка разрешённой территории', 'Фиксация выезда из геозоны', 'Уведомление о возвращении'],
    changelog: ['Добавлена проверка региональных геозон аренды'],
    icon: 'map',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'DRIVING_SAFETY',
    title: 'Опасное вождение',
    description:
      'Анализирует телеметрию, фиксирует превышения, резкие разгоны и торможения, создаёт события.',
    capabilities: ['Контроль превышения скорости', 'Фиксация резких разгонов', 'Фиксация резких торможений'],
    changelog: ['Добавлена базовая классификация опасных событий'],
    icon: 'activity',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'SERVICE_AND_IMPOUND',
    title: 'Сервис и штрафстоянки',
    description:
      'Подтверждает длительную стоянку в сервисе или на штрафстоянке и уведомляет рабочий бот.',
    capabilities: ['Контроль длительной стоянки', 'События сервиса и штрафстоянки', 'Уведомления рабочего бота'],
    changelog: ['Добавлена проверка длительной стоянки автомобиля'],
    icon: 'tool',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'RETURNS_AND_PAYMENTS',
    title: 'Возвраты и платежи',
    description:
      'Контролирует возвраты, регулярные платежи и аренды с выкупом, заранее отправляет напоминания.',
    capabilities: ['Контроль возвратов', 'Регулярные платежи', 'Напоминания по арендам с выкупом'],
    changelog: ['Добавлены напоминания о возвратах и платежах'],
    icon: 'calendar',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'FINES',
    title: 'Штрафы',
    description:
      'Синхронизирует штрафы, связывает их с автомобилем и клиентом, сообщает о новых начислениях.',
    capabilities: ['Синхронизация начислений', 'Привязка к автомобилю и клиенту', 'Уведомления о новых штрафах'],
    changelog: ['Добавлена ручная и фоновая синхронизация штрафов'],
    icon: 'file',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'BACKUPS',
    title: 'Резервные копии',
    description:
      'Проверяет резервное копирование и показывает время последней подтверждённой копии.',
    capabilities: ['Контроль резервных копий', 'Время последней успешной копии', 'Сигнал об ошибке резервирования'],
    changelog: ['Подготовлен контроль состояния резервного копирования'],
    icon: 'database',
    version: '1.0.0',
    author: 'Pashadark',
  },
  {
    key: 'ONE_C',
    title: '1С',
    description:
      'Синхронизирует с 1С клиентов, договоры аренды, платежи и штрафы. Обмен данными и настройка подключения появятся в следующей версии.',
    capabilities: ['Клиенты и договоры аренды', 'Платежи и штрафы', 'Двусторонний обмен с 1С'],
    changelog: ['Добавлена карточка будущего подключения 1С'],
    icon: 'refresh',
    version: '0.1.0',
    author: 'Pashadark',
  },
  {
    key: 'DIADOC',
    title: 'Контур.Диадок',
    description:
      'Автоматизирует обмен юридически значимыми электронными документами: отправку, получение и контроль статусов через API Диадока.',
    capabilities: ['Отправка и получение документов', 'Контроль статусов документов', 'Подключение организации по Box ID'],
    changelog: ['Добавлены настройки организации и Box ID', 'API-ключ и токен сохраняются в защищённом виде', 'Добавлена проверка подключения перед включением'],
    icon: 'file',
    version: '0.1.0',
    author: 'Pashadark',
  },
] as const;

export const COMPANY_MODULE_BY_KEY = Object.fromEntries(
  COMPANY_MODULES.map((module) => [module.key, module]),
) as Record<CompanyModuleKey, CompanyModuleDefinition>;
