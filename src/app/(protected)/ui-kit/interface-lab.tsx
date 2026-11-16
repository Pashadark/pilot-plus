'use client';

import { useState, type ReactNode } from 'react';
import type { IconType } from 'react-icons';
import {
  FiActivity,
  FiAlertTriangle,
  FiArchive,
  FiBell,
  FiCalendar,
  FiCheck,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiDownload,
  FiEdit3,
  FiEye,
  FiFile,
  FiFileText,
  FiFilter,
  FiLock,
  FiMapPin,
  FiMoreHorizontal,
  FiNavigation,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiSend,
  FiSettings,
  FiShield,
  FiSliders,
  FiTool,
  FiTrash2,
  FiTruck,
  FiUser,
  FiUsers,
  FiWifi,
  FiX,
  FiZap,
} from 'react-icons/fi';

import {
  Alert,
  Badge,
  Button,
  Card,
  FilterChip,
  IconButton,
  SegmentedControl,
  Spinner,
  StatusIndicator,
  Tabs,
  type ButtonVariant,
  type ComponentSize,
  type TabsAppearance,
} from '@/shared/ui';

const catalogGroups = [
  {
    label: 'Лаборатория',
    items: [
      ['lab-overview', 'Обзор'],
      ['lab-actions', 'Кнопки'],
      ['lab-tabs', 'Табы'],
      ['lab-toolbars', 'Панели'],
      ['lab-icons', 'Иконки'],
      ['lab-states', 'Состояния'],
    ],
  },
  {
    label: 'Каталог',
    items: [
      ['foundations', 'Основы'],
      ['forms', 'Формы'],
      ['data-display', 'Данные'],
      ['navigation', 'Навигация'],
      ['feedback', 'Обратная связь'],
      ['overlays', 'Слои'],
      ['fleet', 'Автопарк'],
    ],
  },
] as const;

const actionVariants: readonly { variant: ButtonVariant; label: string; icon: IconType }[] = [
  { variant: 'primary', label: 'Основная', icon: FiZap },
  { variant: 'secondary', label: 'Вторичная', icon: FiSliders },
  { variant: 'soft', label: 'Мягкая', icon: FiEye },
  { variant: 'outline', label: 'Контурная', icon: FiEdit3 },
  { variant: 'ghost', label: 'Тихая', icon: FiMoreHorizontal },
  { variant: 'success', label: 'Подтвердить', icon: FiCheck },
  { variant: 'warning', label: 'Проверить', icon: FiAlertTriangle },
  { variant: 'danger', label: 'Удалить', icon: FiTrash2 },
];

const actionSizes: readonly ComponentSize[] = ['xs', 'sm', 'md', 'lg'];

type LabTab = 'overview' | 'events' | 'service';
type LabSegment = 'day' | 'week' | 'month';

const tabItems = [
  { value: 'overview', label: 'Обзор', icon: <FiActivity /> },
  { value: 'events', label: 'События', badge: 8, icon: <FiBell /> },
  { value: 'service', label: 'Сервис', badge: 2, icon: <FiTool /> },
] as const;

const iconGroups: readonly {
  label: string;
  items: readonly { name: string; label: string; icon: IconType }[];
}[] = [
  {
    label: 'Транспорт',
    items: [
      { name: 'FiTruck', label: 'Автомобиль', icon: FiTruck },
      { name: 'FiNavigation', label: 'Маршрут', icon: FiNavigation },
      { name: 'FiMapPin', label: 'Точка', icon: FiMapPin },
      { name: 'FiTool', label: 'Сервис', icon: FiTool },
    ],
  },
  {
    label: 'Клиенты',
    items: [
      { name: 'FiUser', label: 'Клиент', icon: FiUser },
      { name: 'FiUsers', label: 'Группа', icon: FiUsers },
      { name: 'FiSend', label: 'Сообщение', icon: FiSend },
      { name: 'FiCalendar', label: 'Срок', icon: FiCalendar },
    ],
  },
  {
    label: 'Документы',
    items: [
      { name: 'FiFileText', label: 'Договор', icon: FiFileText },
      { name: 'FiFile', label: 'Файл', icon: FiFile },
      { name: 'FiDownload', label: 'Скачать', icon: FiDownload },
      { name: 'FiArchive', label: 'Архив', icon: FiArchive },
    ],
  },
  {
    label: 'Финансы',
    items: [
      { name: 'FiCreditCard', label: 'Оплата', icon: FiCreditCard },
      { name: 'FiDollarSign', label: 'Сумма', icon: FiDollarSign },
      { name: 'FiClock', label: 'Срок оплаты', icon: FiClock },
      { name: 'FiCheck', label: 'Оплачено', icon: FiCheck },
    ],
  },
  {
    label: 'Телеметрия',
    items: [
      { name: 'FiActivity', label: 'Сигнал', icon: FiActivity },
      { name: 'FiWifi', label: 'Связь', icon: FiWifi },
      { name: 'FiZap', label: 'Событие', icon: FiZap },
      { name: 'FiRefreshCw', label: 'Обновить', icon: FiRefreshCw },
    ],
  },
  {
    label: 'Безопасность',
    items: [
      { name: 'FiShield', label: 'Защита', icon: FiShield },
      { name: 'FiLock', label: 'Доступ', icon: FiLock },
      { name: 'FiAlertTriangle', label: 'Внимание', icon: FiAlertTriangle },
      { name: 'FiBell', label: 'Тревога', icon: FiBell },
    ],
  },
  {
    label: 'Система',
    items: [
      { name: 'FiSettings', label: 'Настройки', icon: FiSettings },
      { name: 'FiSearch', label: 'Поиск', icon: FiSearch },
      { name: 'FiFilter', label: 'Фильтр', icon: FiFilter },
      { name: 'FiMoreHorizontal', label: 'Ещё', icon: FiMoreHorizontal },
    ],
  },
];

const labSectionClass = 'scroll-mt-24 border-t border-[var(--color-border)] py-7';

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="mb-4 max-w-3xl">
      <p className="text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-1 text-xl font-bold tracking-[-0.02em] text-[var(--color-text)]">
        {title}
      </h2>
      <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">{description}</p>
    </header>
  );
}

function SpecimenCard({
  title,
  meta,
  children,
  className = '',
}: {
  title: string;
  meta?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={`min-w-0 overflow-hidden ${className}`}>
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">{title}</h3>
        {meta !== undefined && (
          <span className="text-[10px] font-semibold tracking-wide text-[var(--color-text-muted)] uppercase">
            {meta}
          </span>
        )}
      </div>
      <div className="p-4">{children}</div>
    </Card>
  );
}

export function UiKitCatalogNav() {
  return (
    <aside className="min-w-0 xl:sticky xl:top-20 xl:self-start">
      <nav
        aria-label="Разделы дизайн-системы"
        className="max-w-full overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-card)] xl:max-h-[calc(100vh-6.5rem)] xl:overflow-y-auto xl:p-3"
      >
        <div className="flex w-max gap-2 xl:grid xl:w-auto xl:gap-4">
          {catalogGroups.map((group) => (
            <div key={group.label} className="flex gap-1 xl:grid">
              <p className="hidden px-2 text-[10px] font-bold tracking-[0.12em] text-[var(--color-text-muted)] uppercase xl:block">
                {group.label}
              </p>
              {group.items.map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius-md)] px-3 text-xs font-semibold text-[var(--color-text-secondary)] transition-[background-color,color] duration-[var(--motion-fast)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] xl:w-full"
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </div>
      </nav>
    </aside>
  );
}

export function InterfaceLab() {
  const [activeTab, setActiveTab] = useState<LabTab>('overview');
  const [segment, setSegment] = useState<LabSegment>('day');
  const [activeFilter, setActiveFilter] = useState('all');

  return (
    <div data-testid="ui-kit-interface-lab" className="min-w-0">
      <section id="lab-overview" className="scroll-mt-24 pb-7">
        <div className="overflow-hidden rounded-[var(--radius-panel)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
          <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:p-6">
            <div className="max-w-3xl">
              <div className="mb-4 flex items-center gap-2">
                <Badge tone="primary">Interface Lab</Badge>
                <Badge tone="success">Production ready</Badge>
              </div>
              <h2 className="text-2xl font-bold tracking-[-0.03em] text-balance text-[var(--color-text)] md:text-3xl">
                Рабочие компоненты Supa Pro
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-pretty text-[var(--color-text-secondary)]">
                Единая панель для быстрых действий диспетчера, состояний телематики и плотной
                навигации по данным автопарка.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 tabular-nums">
              {[
                ['8', 'кнопок'],
                ['3', 'вида табов'],
                ['28', 'иконок'],
              ].map(([value, label]) => (
                <div
                  key={label}
                  className="min-w-[78px] rounded-[var(--radius-md)] bg-[var(--color-elevated)] px-3 py-2.5 text-center"
                >
                  <strong className="block text-lg text-[var(--color-text)]">{value}</strong>
                  <span className="text-[10px] text-[var(--color-text-muted)]">{label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="grid border-t border-[var(--color-border)] sm:grid-cols-3">
            {[
              ['Система', 'Семантические токены', FiSliders],
              ['Темы', 'Светлая и тёмная', FiEye],
              ['Доступность', 'Клавиатура и 44 px', FiShield],
            ].map(([label, value, Icon], index) => (
              <div
                key={String(label)}
                className={`flex items-center gap-3 px-4 py-3 ${index > 0 ? 'border-t border-[var(--color-border)] sm:border-t-0 sm:border-l' : ''}`}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-semibold tracking-wide text-[var(--color-text-muted)] uppercase">
                    {String(label)}
                  </span>
                  <strong className="block truncate text-xs text-[var(--color-text)]">
                    {String(value)}
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="lab-actions" className={labSectionClass}>
        <SectionHeading
          eyebrow="Actions"
          title="Кнопки и действия"
          description="Полный набор семантических действий: от основного решения до опасной операции. Старые варианты сохранены, новые состояния добавлены без смены API по умолчанию."
        />
        <div className="grid gap-3 lg:grid-cols-2">
          <SpecimenCard title="Семантические варианты" meta="8 вариантов">
            <div className="flex flex-wrap gap-2">
              {actionVariants.map(({ variant, label, icon: Icon }) => (
                <Button key={variant} variant={variant} leadingIcon={<Icon className="size-4" />}>
                  {label}
                </Button>
              ))}
            </div>
          </SpecimenCard>
          <SpecimenCard title="Размеры и плотность" meta="44 px minimum">
            <div className="flex flex-wrap items-end gap-2">
              {actionSizes.map((size) => (
                <Button key={size} size={size} variant="secondary">
                  {size.toUpperCase()}
                </Button>
              ))}
            </div>
          </SpecimenCard>
          <SpecimenCard title="Состояния операции" meta="Feedback">
            <div className="flex flex-wrap gap-2">
              <Button loading leadingIcon={<Spinner className="size-4" />}>
                Сохраняем
              </Button>
              <Button disabled variant="secondary">
                Недоступно
              </Button>
              <Button variant="success" leadingIcon={<FiCheck className="size-4" />}>
                Выполнено
              </Button>
              <Button variant="danger" leadingIcon={<FiX className="size-4" />}>
                Отменить
              </Button>
            </div>
          </SpecimenCard>
          <SpecimenCard title="Только иконка" meta="Accessible labels">
            <div className="flex flex-wrap gap-2">
              <IconButton label="Добавить" variant="primary">
                <FiPlus className="size-4" />
              </IconButton>
              <IconButton label="Обновить" variant="secondary">
                <FiRefreshCw className="size-4" />
              </IconButton>
              <IconButton label="Настроить фильтры" variant="soft">
                <FiSliders className="size-4" />
              </IconButton>
              <IconButton label="Дополнительные действия" variant="ghost">
                <FiMoreHorizontal className="size-4" />
              </IconButton>
              <IconButton label="Удалить" variant="danger">
                <FiTrash2 className="size-4" />
              </IconButton>
            </div>
          </SpecimenCard>
        </div>
      </section>

      <section id="lab-tabs" className={labSectionClass}>
        <SectionHeading
          eyebrow="Navigation"
          title="Табы и переключатели"
          description="Три плотности навигации для карточки автомобиля, рабочего экрана и компактной панели. Все варианты сохраняют стрелочное управление."
        />
        <div className="grid gap-3">
          {(['underline', 'pills', 'contained'] as const satisfies readonly TabsAppearance[]).map(
            (appearance) => (
              <SpecimenCard key={appearance} title={`Tabs · ${appearance}`} meta="Arrow keys">
                <Tabs
                  appearance={appearance}
                  value={activeTab}
                  onChange={setActiveTab}
                  items={tabItems}
                  aria-label={`Пример вкладок ${appearance}`}
                />
              </SpecimenCard>
            ),
          )}
          <SpecimenCard title="Период данных" meta="Segmented control">
            <SegmentedControl
              aria-label="Период данных"
              value={segment}
              onChange={setSegment}
              options={[
                { value: 'day', label: 'День' },
                { value: 'week', label: 'Неделя' },
                { value: 'month', label: 'Месяц' },
              ]}
            />
          </SpecimenCard>
        </div>
      </section>

      <section id="lab-toolbars" className={labSectionClass}>
        <SectionHeading
          eyebrow="Compositions"
          title="Рабочие панели"
          description="Готовые сочетания действий для реальных сценариев Supa Pro. Иерархия строится весом и поверхностью, а не лишними цветами."
        />
        <div className="grid gap-3 xl:grid-cols-2">
          <SpecimenCard title="Автомобиль · М022АН997" meta="Online">
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <FiTruck className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <strong className="block truncate text-sm">Kia K5</strong>
                    <span className="text-xs text-[var(--color-text-secondary)]">
                      Последний сигнал сейчас
                    </span>
                  </span>
                </div>
                <StatusIndicator tone="success" label="На связи" />
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-3">
                <Button size="sm" leadingIcon={<FiMapPin className="size-4" />}>
                  На карте
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  leadingIcon={<FiActivity className="size-4" />}
                >
                  Маршрут
                </Button>
                <IconButton size="sm" label="Другие действия" variant="ghost">
                  <FiMoreHorizontal className="size-4" />
                </IconButton>
              </div>
            </div>
          </SpecimenCard>

          <SpecimenCard title="Активная аренда" meta="Договор ME-2026-1102-BA">
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success">В аренде</Badge>
                <Badge tone="neutral">Возврат 18 ноября</Badge>
                <Badge tone="warning">Осталось 2 дня</Badge>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-3">
                <Button size="sm" variant="success" leadingIcon={<FiCheck className="size-4" />}>
                  Принять оплату
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  leadingIcon={<FiFileText className="size-4" />}
                >
                  Договор
                </Button>
                <Button size="sm" variant="ghost" leadingIcon={<FiSend className="size-4" />}>
                  Написать
                </Button>
              </div>
            </div>
          </SpecimenCard>

          <SpecimenCard title="Событие телематики" meta="Критический приоритет">
            <div className="grid gap-4">
              <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-[var(--color-danger-soft)] p-3">
                <FiAlertTriangle className="mt-0.5 size-5 shrink-0 text-[var(--color-danger)]" />
                <div>
                  <strong className="block text-sm">Выезд из разрешённой геозоны</strong>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-text-secondary)]">
                    Toyota Camry · Р957АН997 · 14:38 МСК
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="danger" leadingIcon={<FiBell className="size-4" />}>
                  Принять событие
                </Button>
                <Button size="sm" variant="secondary" leadingIcon={<FiMapPin className="size-4" />}>
                  Открыть карту
                </Button>
              </div>
            </div>
          </SpecimenCard>

          <SpecimenCard title="Фильтры автопарка" meta="Single selection">
            <div className="flex flex-wrap gap-2">
              {[
                ['all', 'Все'],
                ['rented', 'В аренде'],
                ['service', 'В сервисе'],
                ['offline', 'Нет связи'],
              ].map(([value, label]) => (
                <FilterChip
                  key={value}
                  selected={activeFilter === value}
                  onClick={() => setActiveFilter(value)}
                >
                  {label}
                </FilterChip>
              ))}
            </div>
          </SpecimenCard>
        </div>
      </section>

      <section id="lab-icons" className={labSectionClass}>
        <SectionHeading
          eyebrow="Iconography"
          title="Каталог иконок"
          description="Смысловые группы из утверждённого пакета React Icons. Имя компонента видно рядом, чтобы решения повторялись по всему продукту."
        />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {iconGroups.map((group) => (
            <SpecimenCard
              key={group.label}
              title={group.label}
              meta={`${group.items.length} glyphs`}
            >
              <ul className="grid gap-1.5">
                {group.items.map(({ name, label, icon: Icon }) => (
                  <li
                    key={name}
                    className="flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] px-2.5 py-2 hover:bg-[var(--color-elevated)]"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <strong className="block text-xs text-[var(--color-text)]">{label}</strong>
                      <span className="block truncate font-mono text-[10px] text-[var(--color-text-muted)]">
                        {name}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </SpecimenCard>
          ))}
        </div>
      </section>

      <section id="lab-states" className={labSectionClass}>
        <SectionHeading
          eyebrow="System feedback"
          title="Состояния интерфейса"
          description="Цвет никогда не работает один: каждое состояние получает подпись, иконку и понятное следующее действие."
        />
        <div className="grid gap-3 lg:grid-cols-2">
          <Alert title="Данные обновлены" description="Телеметрия автомобиля актуальна." />
          <Alert tone="success" title="Оплата принята" description="Операция сохранена в аренде." />
          <Alert
            tone="warning"
            title="Нужна проверка"
            description="Сигнал устройства нестабилен последние 15 минут."
          />
          <Alert
            tone="danger"
            title="Автомобиль вне геозоны"
            description="Свяжитесь с клиентом и проверьте маршрут."
          />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Онлайн', 'Сигнал получен сейчас', 'success', FiWifi],
            ['Ожидает', 'Команда в очереди', 'warning', FiClock],
            ['Офлайн', 'Нет связи 32 минуты', 'danger', FiActivity],
            ['Заблокировано', 'Недостаточно прав', 'neutral', FiLock],
          ].map(([label, description, tone, Icon]) => (
            <Card key={String(label)} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--color-elevated)] text-[var(--color-text-secondary)]">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <Badge tone={tone as 'success' | 'warning' | 'danger' | 'neutral'}>
                  {String(label)}
                </Badge>
              </div>
              <p className="mt-4 text-xs leading-5 text-[var(--color-text-secondary)]">
                {String(description)}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
