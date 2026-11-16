'use client';

import { useState, type ReactNode } from 'react';
import type { IconType } from 'react-icons';
import { FiAlertCircle, FiFileText, FiGrid, FiMessageSquare, FiTruck } from 'react-icons/fi';

type Tab = 'overview' | 'rentals' | 'fines' | 'documents' | 'comments';

export function ClientWorkspaceTabs({
  rentalCount,
  fineCount,
  commentCount,
  overview,
  rentals,
  fines,
  documents,
  comments,
}: {
  rentalCount: number;
  fineCount: number;
  commentCount: number;
  overview: ReactNode;
  rentals: ReactNode;
  fines: ReactNode;
  documents: ReactNode;
  comments: ReactNode;
}) {
  const [active, setActive] = useState<Tab>('overview');
  const tabs: Array<{
    id: Tab;
    label: string;
    count?: number;
    icon: IconType;
    content: ReactNode;
  }> = [
    { id: 'overview', label: 'Обзор', icon: FiGrid, content: overview },
    { id: 'rentals', label: 'Аренды', count: rentalCount, icon: FiTruck, content: rentals },
    { id: 'fines', label: 'Штрафы', count: fineCount, icon: FiAlertCircle, content: fines },
    { id: 'documents', label: 'Документы', icon: FiFileText, content: documents },
    {
      id: 'comments',
      label: 'Комментарии',
      count: commentCount,
      icon: FiMessageSquare,
      content: comments,
    },
  ];
  return (
    <section className="min-w-0">
      <div
        role="tablist"
        aria-label="Разделы карточки клиента"
        className="scrollbar-hidden overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-1.5 shadow-[var(--shadow-card)]"
      >
        <div className="grid min-w-[48rem] grid-cols-5 gap-1 lg:min-w-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const selected = active === tab.id;
            return (
              <button
                key={tab.id}
                id={`client-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-label={`${tab.label}${tab.count !== undefined ? ` ${tab.count}` : ''}`}
                aria-controls={`client-tabpanel-${tab.id}`}
                aria-selected={selected}
                onClick={() => setActive(tab.id)}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] px-3 text-sm font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-[var(--motion-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] ${selected ? 'bg-[var(--color-primary)] text-[var(--color-text-inverse)] shadow-[var(--shadow-card)]' : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'}`}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.count !== undefined ? (
                  <span
                    data-testid={`client-tab-count-${tab.id}`}
                    className={`inline-grid min-w-5.5 place-items-center rounded-full px-1.5 py-0.5 text-[10px] leading-4 font-bold tabular-nums ${selected ? 'bg-white/20 text-white' : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)]'}`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`client-tabpanel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`client-tab-${tab.id}`}
          hidden={active !== tab.id}
          className="pt-5"
        >
          {tab.content}
        </div>
      ))}
    </section>
  );
}
