'use client';

import { useState } from 'react';
import { FiInfo, FiSettings } from 'react-icons/fi';

import { Badge, Button } from '@/shared/ui';

import type { CompanyModuleCardData, ModuleRatingData } from '../types';
import { CompanyModuleIconView } from './CompanyModuleIcon';
import { ModuleRating } from './ModuleRating';

const statusPresentation = {
  ENABLED: { label: 'Включено', tone: 'success' as const },
  DISABLED: { label: 'Выключено', tone: 'neutral' as const },
  ERROR: { label: 'Ошибка', tone: 'danger' as const },
};

export function CompanyModuleCard({
  item,
  pending,
  error,
  onToggle,
  onOpenInfo,
  onOpenSettings,
  onRatingSaved,
}: {
  item: CompanyModuleCardData;
  pending: boolean;
  error?: string;
  onToggle: (item: CompanyModuleCardData) => void;
  onOpenInfo: (item: CompanyModuleCardData) => void;
  onOpenSettings?: (item: CompanyModuleCardData) => void;
  onRatingSaved: (item: CompanyModuleCardData, rating: ModuleRatingData) => void;
}) {
  const status = statusPresentation[item.status];
  const [updateNotice, setUpdateNotice] = useState(false);

  const moduleControl = (
    <button
      type="button"
      role="switch"
      aria-label={item.title}
      aria-checked={item.enabled}
      disabled={pending || !item.canToggle}
      onClick={() => onToggle(item)}
      className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-55 ${item.enabled ? 'border-[var(--color-primary)] bg-[var(--color-primary)]' : 'border-[var(--color-border-strong)] bg-[var(--color-elevated)]'}`}
    >
      <span
        className={`block size-5 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none ${item.enabled ? 'translate-x-5' : 'translate-x-0'}`}
      />
    </button>
  );

  return (
    <article className="group relative flex min-h-72 min-w-0 flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 hover:border-[var(--color-border-strong)] hover:shadow-[0_12px_28px_rgb(0_0_0/0.08)] sm:p-5">
      <header className="flex min-w-0 items-start gap-3">
        <CompanyModuleIconView moduleKey={item.key} icon={item.icon} title={item.title} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h3 className="text-[15px] leading-5 font-bold text-[var(--color-text)]">
                {item.title}
              </h3>
              <Badge
                tone={status.tone}
                className="min-h-[18px] px-1.5! py-0! text-[10px] leading-none"
              >
                {status.label}
              </Badge>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label={`Информация: ${item.title}`}
                onClick={() => onOpenInfo(item)}
                className="grid size-8 place-items-center rounded-lg border border-[var(--color-border)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-strong)] hover:bg-[var(--color-elevated)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
              >
                <FiInfo aria-hidden="true" className="size-4" />
              </button>
              {item.settingsKind && (
                <button
                  type="button"
                  aria-label={`Настройки: ${item.title}`}
                  disabled={!item.canConfigure}
                  onClick={() => onOpenSettings?.(item)}
                  className="grid size-8 place-items-center rounded-lg border border-[var(--color-border)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-strong)] hover:bg-[var(--color-elevated)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FiSettings aria-hidden="true" className="size-4" />
                </button>
              )}
              {moduleControl}
            </div>
          </div>
          <p className="mt-2 text-[13px] leading-5 text-[var(--color-text-secondary)]">
            {item.description}
          </p>
          {pending && (
            <p className="mt-1 text-xs font-medium text-[var(--color-text-secondary)]">
              Сохраняем…
            </p>
          )}
        </div>
      </header>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-elevated)]/55 p-3">
          <p className="text-[11px] font-semibold text-[var(--color-text)]">
            Что нового · {item.version}
          </p>
          <ul className="mt-2 grid gap-1.5 text-[11px] leading-4 text-[var(--color-text-secondary)]">
            {item.changelog.slice(0, 2).map((change) => (
              <li key={change} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1 shrink-0 rounded-full bg-[var(--color-primary)]"
                />
                <span>{change}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-elevated)]/55 p-3">
          <ModuleRating
            moduleKey={item.key}
            title={item.title}
            initialRating={item.rating}
            onSaved={(rating) => onRatingSaved(item, rating)}
          />
        </section>
      </div>

      <div
        data-testid={`module-card-divider-${item.key}`}
        className="mt-4 border-t border-[var(--color-border)]"
      />

      <footer className="mt-auto pt-3">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] leading-4 text-[var(--color-text-secondary)]">
            <span>Версия {item.version}</span>
            {item.availableVersion ? (
              <>
                <span className="font-medium text-[var(--color-primary)]">
                  Доступна {item.availableVersion}
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="soft"
                  aria-label={`Обновить ${item.title} до версии ${item.availableVersion}`}
                  onClick={() => setUpdateNotice(true)}
                >
                  Обновить
                </Button>
              </>
            ) : (
              <span className="font-medium">Актуальная версия</span>
            )}
          </div>
          <p className="text-[11px] leading-4 text-[var(--color-text-secondary)]">
            <span>Разработчик:</span>{' '}
            <strong className="font-semibold text-[var(--color-text)]">{item.author}</strong>
          </p>
        </div>
        {updateNotice && (
          <p role="status" className="mt-2 text-xs leading-4 text-[var(--color-primary)]">
            Тестовый режим — обновление ещё не устанавливается.
          </p>
        )}
        {(error || item.error) && (
          <p role="alert" className="mt-2 text-xs leading-4 font-medium text-[var(--color-danger)]">
            {error ?? 'Модуль сообщил об ошибке. Проверьте подключение.'}
          </p>
        )}
      </footer>
    </article>
  );
}
