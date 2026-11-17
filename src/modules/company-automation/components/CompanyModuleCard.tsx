'use client';

import {
  FiActivity,
  FiCalendar,
  FiDatabase,
  FiFileText,
  FiMap,
  FiMessageSquare,
  FiRadio,
  FiTool,
  FiUser,
  FiUsers,
} from 'react-icons/fi';

import { Badge, Button } from '@/shared/ui';

import type { CompanyModuleCardData, CompanyModuleIcon } from '../types';

const icons = {
  message: FiMessageSquare,
  users: FiUsers,
  user: FiUser,
  satellite: FiRadio,
  map: FiMap,
  activity: FiActivity,
  tool: FiTool,
  calendar: FiCalendar,
  file: FiFileText,
  database: FiDatabase,
} satisfies Record<CompanyModuleIcon, typeof FiActivity>;

const statusPresentation = {
  ENABLED: { label: 'Включено', tone: 'success' as const },
  DISABLED: { label: 'Выключено', tone: 'neutral' as const },
  ERROR: { label: 'Ошибка', tone: 'danger' as const },
  NOT_CONNECTED: { label: 'Не подключено', tone: 'warning' as const },
};

export function CompanyModuleCard({
  item,
  pending,
  error,
  onToggle,
}: {
  item: CompanyModuleCardData;
  pending: boolean;
  error?: string;
  onToggle: (item: CompanyModuleCardData) => void;
}) {
  const Icon = icons[item.icon];
  const status = statusPresentation[item.status];

  return (
    <article className="group grid min-h-40 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)] transition-colors hover:border-[var(--color-border-strong)] sm:p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
        <Icon className="size-5" aria-hidden />
      </span>

      <div className="min-w-0">
        <h3 className="text-base font-bold text-[var(--color-text)]">{item.title}</h3>
        <p className="mt-1 max-w-[42rem] text-sm leading-5 text-[var(--color-text-secondary)]">
          {item.description}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone={status.tone}>
            <span className="mr-1.5 size-1.5 rounded-full bg-current" aria-hidden />
            {status.label}
          </Badge>
          {pending && (
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Сохраняем…
            </span>
          )}
        </div>
        {(error || item.error) && (
          <p role="alert" className="mt-2 text-xs font-medium text-[var(--color-danger)]">
            {error ?? 'Модуль сообщил об ошибке. Проверьте подключение.'}
          </p>
        )}
      </div>

      {item.canToggle ? (
        <button
          type="button"
          role="switch"
          aria-label={item.title}
          aria-checked={item.enabled}
          disabled={pending}
          onClick={() => onToggle(item)}
          className={`relative mt-1 h-7 w-12 shrink-0 rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-wait disabled:opacity-65 ${item.enabled ? 'border-[var(--color-primary)] bg-[var(--color-primary)]' : 'border-[var(--color-border-strong)] bg-[var(--color-elevated)]'}`}
        >
          <span
            className={`block size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${item.enabled ? 'translate-x-5' : 'translate-x-0'}`}
          />
        </button>
      ) : (
        <Button
          type="button"
          size="xs"
          variant="soft"
          aria-label={`Подключить ${item.title.toLocaleLowerCase('ru-RU')}`}
          disabled={!item.connectionHref}
          onClick={() => {
            if (item.connectionHref) window.location.assign(item.connectionHref);
          }}
        >
          Подключить
        </Button>
      )}
    </article>
  );
}
