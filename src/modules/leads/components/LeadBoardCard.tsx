'use client';

import type { DragEventHandler } from 'react';
import { FiCalendar, FiGrid, FiPhone } from 'react-icons/fi';

import type { leadBoardContent } from '../board-content';
import { leadStatusLabels, leadStatuses, type LeadItem } from '../types';

const dateTime = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Moscow',
});

export function LeadBoardCard({
  lead,
  content,
  dragging,
  disabled,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  lead: LeadItem;
  content: ReturnType<typeof leadBoardContent>;
  dragging: boolean;
  disabled: boolean;
  onDragStart: DragEventHandler<HTMLElement>;
  onDragEnd: () => void;
  onMove: (status: LeadItem['status']) => void;
}) {
  const { name, bot, preview, latest } = content;
  return (
    <article
      id={`lead-${lead.id}`}
      aria-label={name}
      draggable={!disabled}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`min-w-0 scroll-mt-24 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3 transition-colors target:border-[var(--color-primary)] focus-within:border-[var(--color-primary)] ${disabled ? '' : 'cursor-grab active:cursor-grabbing'} ${dragging ? 'opacity-50' : ''}`}
    >
      <header className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 text-base font-bold break-words">{name}</h3>
        <FiGrid className="mt-1 shrink-0 text-[var(--color-text-secondary)]" aria-hidden />
      </header>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--color-text-secondary)]">
        <span>{lead.source ?? 'Источник не указан'}</span>
        <span aria-hidden>·</span>
        {latest ? (
          <span title={`Заявка создана: ${dateTime.format(new Date(lead.createdAt))} МСК`}>
            {latest.time} МСК
          </span>
        ) : (
          <time dateTime={lead.createdAt} title="Дата создания заявки (МСК)">
            {dateTime.format(new Date(lead.createdAt))} МСК
          </time>
        )}
        {bot ? (
          <span
            title="Во входящем сообщении есть фраза «доброго времени суток»"
            className="rounded-md bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200"
          >
            Бот
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
        Кому: <strong className="font-semibold text-[var(--color-text)]">{lead.companyName}</strong>
      </p>
      {lead.comment ? (
        <details className="mt-1 text-sm">
          <summary
            className="cursor-pointer rounded py-2 leading-5 focus-visible:outline-[var(--color-primary)]"
            title={latest ? 'Входящее сообщение · открыть историю' : 'Открыть полный комментарий'}
          >
            <span className="inline-block max-w-[calc(100%-1rem)] truncate align-bottom">
              {preview}
            </span>
          </summary>
          <div className="max-h-64 overflow-auto break-words whitespace-pre-wrap">
            {lead.comment}
          </div>
        </details>
      ) : (
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{preview}</p>
      )}
      <div className="mt-2 grid gap-2 border-t border-[var(--color-border)] pt-2 text-sm">
        <p className="break-words">
          <span className="text-[var(--color-text-secondary)]">Ответственный: </span>
          <strong className="font-semibold">{lead.assignedToName ?? 'Не назначен'}</strong>
        </p>
        <div className="flex items-start gap-2 text-[var(--color-text-secondary)]">
          <FiCalendar className="mt-0.5 shrink-0" aria-hidden />
          <div className="flex flex-wrap gap-x-1">
            <span>Следующий контакт:</span>
            {lead.nextContactAt ? (
              <time
                className="font-semibold text-[var(--color-text)]"
                dateTime={lead.nextContactAt}
              >
                {dateTime.format(new Date(lead.nextContactAt))} МСК
              </time>
            ) : (
              <span>Время не назначено</span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          {lead.phone ? (
            <a
              href={`tel:${lead.phone}`}
              draggable={false}
              title={lead.phone}
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--color-primary-hover)]"
            >
              <FiPhone aria-hidden /> Позвонить
            </a>
          ) : (
            <span className="text-xs text-[var(--color-text-secondary)]">Телефон не указан</span>
          )}
          <select
            aria-label={`Переместить: ${name}`}
            value=""
            disabled={disabled}
            onChange={(event) => {
              const status = leadStatuses.find((value) => value === event.target.value);
              if (status) onMove(status);
            }}
            className="min-h-11 max-w-full rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-2 text-sm"
          >
            <option value="" disabled>
              Переместить
            </option>
            {leadStatuses
              .filter((status) => status !== lead.status)
              .map((status) => (
                <option key={status} value={status}>
                  {leadStatusLabels[status]}
                </option>
              ))}
          </select>
        </div>
      </div>
    </article>
  );
}
