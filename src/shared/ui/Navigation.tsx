'use client';

import Link from 'next/link';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}
export interface TabItem<T extends string> {
  value: T;
  label: string;
  badge?: number;
  icon?: ReactNode;
}

export type TabsAppearance = 'underline' | 'pills' | 'contained';

const tablistStyles: Record<TabsAppearance, string> = {
  underline: 'gap-2 border-b border-[var(--color-border)]',
  pills: 'gap-1.5',
  contained: 'gap-1 rounded-[var(--radius-md)] bg-[var(--color-elevated)] p-1',
};

const tabStyles: Record<TabsAppearance, string> = {
  underline:
    'border-b-2 border-transparent px-3 aria-selected:border-[var(--color-primary)] aria-selected:bg-[var(--color-primary-soft)] aria-selected:text-[var(--color-primary)]',
  pills:
    'rounded-[var(--radius-md)] border border-transparent px-3 aria-selected:border-[var(--color-border-strong)] aria-selected:bg-[var(--color-primary-soft)] aria-selected:text-[var(--color-primary)]',
  contained:
    'rounded-[var(--radius-sm)] border border-transparent px-3 aria-selected:border-[var(--color-border)] aria-selected:bg-[var(--color-surface)] aria-selected:text-[var(--color-text)] aria-selected:shadow-sm',
};

export function Breadcrumbs({
  items,
  'aria-label': ariaLabel = 'Хлебные крошки',
}: {
  items: readonly BreadcrumbItem[];
  'aria-label'?: string;
}) {
  return (
    <nav aria-label={ariaLabel}>
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2">
              {index > 0 && <span aria-hidden="true">/</span>}
              {item.href && !current ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center text-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={current ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  appearance = 'underline',
  'aria-label': ariaLabel = 'Вкладки',
}: {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  appearance?: TabsAppearance;
  'aria-label'?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (index: number) => {
    const item = items[index];
    if (!item) return;
    onChange(item.value);
    refs.current[index]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    select(next);
  };
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-tabs-appearance={appearance}
      className={`flex max-w-full overflow-x-auto ${tablistStyles[appearance]}`}
    >
      {items.map((item, index) => (
        <button
          key={item.value}
          ref={(node) => {
            refs.current[index] = node;
          }}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          tabIndex={item.value === value ? 0 : -1}
          onClick={() => select(index)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 text-sm font-semibold text-[var(--color-text-secondary)] transition-[background-color,border-color,color,box-shadow] duration-[var(--motion-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] ${tabStyles[appearance]}`}
        >
          {item.icon !== undefined && (
            <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
              {item.icon}
            </span>
          )}
          <span>{item.label}</span>
          {item.badge !== undefined && (
            <span
              aria-label={`${item.badge}`}
              className="inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--color-elevated)] px-1.5 py-0.5 text-[10px] leading-none font-bold text-[var(--color-text-secondary)] tabular-nums"
            >
              {item.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Постраничная навигация" className="flex items-center gap-2">
      <button
        type="button"
        className="min-h-11 min-w-11 rounded-[var(--radius-md)] px-3 text-[var(--color-text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-55"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Назад
      </button>
      <span aria-live="polite">
        {page} из {totalPages}
      </span>
      <button
        type="button"
        className="min-h-11 min-w-11 rounded-[var(--radius-md)] px-3 text-[var(--color-text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:opacity-55"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Вперёд
      </button>
    </nav>
  );
}

export function FilterChip({
  selected,
  className = '',
  ...props
}: { selected: boolean } & Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'type' | 'aria-pressed'
>) {
  return (
    <button
      {...props}
      type="button"
      aria-pressed={selected}
      className={`min-h-11 rounded-full border px-4 text-[var(--color-text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:text-[var(--color-primary)] ${className}`}
    />
  );
}
