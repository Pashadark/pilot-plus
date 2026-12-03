'use client';

import {
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from 'react';
import { FiSearch } from 'react-icons/fi';

import { updateLeadStatusAction } from '../actions';
import { leadBoardContent } from '../board-content';
import { leadStatusLabels, type LeadItem } from '../types';
import { LeadBoardCard } from './LeadBoardCard';

type Status = LeadItem['status'];
type BoardView = 'active' | 'bots' | 'closed';
type Move = { id: string; from: Status; to: Status };
const activeColumns = [
  { status: 'NEW', label: 'Новые' },
  { status: 'CONTACTED', label: 'Связались' },
  { status: 'QUALIFIED', label: 'Подтверждённые' },
] as const;
const closedColumns = [
  { status: 'BOOKED', label: 'Перешли в аренду' },
  { status: 'LOST', label: 'Неактуальные' },
] as const;
const views = [
  { id: 'active', label: 'В работе' },
  { id: 'bots', label: 'Боты' },
  { id: 'closed', label: 'Завершённые' },
] as const;

function subscribeToHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

export function LeadsBoard({ leads }: { leads: readonly LeadItem[] }) {
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => '',
  );
  const [chosenView, setChosenView] = useState<{ hash: string; view: BoardView }>();
  const linkedLead = hash.startsWith('#lead-')
    ? leads.find((lead) => lead.id === hash.slice(6))
    : undefined;
  const view =
    chosenView?.hash === hash
      ? chosenView.view
      : closedColumns.some((column) => column.status === linkedLead?.status)
        ? 'closed'
        : 'active';
  useEffect(() => {
    if (hash.startsWith('#lead-'))
      document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'nearest' });
  }, [hash, view]);
  const [query, setQuery] = useState('');
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<Status | null>(null);
  const [error, setError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const activeDrag = useRef<Move['id'] | null>(null);
  const saving = useRef(false);
  const [pending, startTransition] = useTransition();
  const [optimistic, showMove] = useOptimistic(leads, (current, move: Move) =>
    current.map((lead) =>
      lead.id === move.id && lead.status === move.from ? { ...lead, status: move.to } : lead,
    ),
  );
  const contents = useMemo(
    () => new Map(leads.map((lead) => [lead.id, leadBoardContent(lead)])),
    [leads],
  );
  const columns =
    view === 'closed'
      ? closedColumns
      : view === 'bots'
        ? [...activeColumns, ...closedColumns]
        : activeColumns;
  const normalized = query.trim().toLocaleLowerCase('ru-RU');
  const matched = optimistic.filter((lead) => {
    const content = contents.get(lead.id);
    if (!content || (view === 'bots' && !content.bot)) return false;
    if (!normalized) return true;
    return [
      content.name,
      lead.phone,
      lead.source,
      lead.comment,
      lead.companyName,
      lead.assignedToName,
    ].some((value) => value?.toLocaleLowerCase('ru-RU').includes(normalized));
  });

  function endDrag() {
    activeDrag.current = null;
    setDragging(null);
    setTarget(null);
  }

  function move(lead: LeadItem, status: Status) {
    endDrag();
    if (saving.current || lead.status === status) return;
    saving.current = true;
    setError('');
    setAnnouncement('');
    startTransition(async () => {
      showMove({ id: lead.id, from: lead.status, to: status });
      const form = new FormData();
      form.set('leadId', lead.id);
      form.set('status', status);
      form.set('expectedStatus', lead.status);
      try {
        await updateLeadStatusAction(form);
        setAnnouncement(`Статус заявки: ${leadStatusLabels[status]}.`);
      } catch {
        setError('Не удалось перенести заявку. Обновите страницу и попробуйте ещё раз.');
      } finally {
        saving.current = false;
      }
    });
  }

  return (
    <section aria-label="Доска заявок" className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-3 border-b border-[var(--color-border)] pb-4">
        <label className="relative min-w-0 flex-[1_1_16rem] sm:max-w-md">
          <FiSearch
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
            aria-hidden
          />
          <input
            type="search"
            aria-label="Поиск по заявкам"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Имя, телефон или сообщение"
            className="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] ps-9 pe-3 text-sm"
          />
        </label>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Фильтр заявок">
          {views.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => {
                endDrag();
                setChosenView({ hash, view: id });
              }}
              className="min-h-11 rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-elevated)] aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:text-[var(--color-text)]"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="sr-only" role="status">
        {pending ? 'Сохраняем статус заявки…' : announcement}
      </p>
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]"
        >
          {error}
        </p>
      ) : null}
      <div
        className={`grid items-stretch gap-3 ${view === 'closed' ? 'md:grid-cols-2' : 'lg:grid-cols-3'}`}
      >
        {columns.map(({ status, label }) => {
          const cards = matched.filter((lead) => lead.status === status);
          return (
            <section
              key={status}
              aria-label={label}
              data-drop-target={target === status}
              className="min-h-40 min-w-0 rounded-[var(--radius-panel)] border border-[var(--color-border-strong)] bg-[var(--color-canvas)] p-3 transition-colors data-[drop-target=true]:border-[var(--color-primary)] data-[drop-target=true]:bg-[var(--color-primary-soft)] lg:min-h-96"
              onDragOver={(event) => {
                if (!activeDrag.current || pending) return;
                const lead = optimistic.find((item) => item.id === activeDrag.current);
                if (!lead || lead.status === status) {
                  setTarget(null);
                  return;
                }
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                setTarget(status);
              }}
              onDragLeave={(event) => {
                if (
                  !(event.relatedTarget instanceof Node) ||
                  !event.currentTarget.contains(event.relatedTarget)
                ) {
                  setTarget((current) => (current === status ? null : current));
                }
              }}
              onDrop={(event) => {
                if (!activeDrag.current) return;
                event.preventDefault();
                const lead = optimistic.find((item) => item.id === activeDrag.current);
                if (lead) move(lead, status);
                else endDrag();
              }}
            >
              <header className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
                <h2 className="text-base font-bold md:text-lg">{label}</h2>
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-elevated)] px-2.5 py-1 text-xs text-[var(--color-text-secondary)] tabular-nums">
                  {cards.length}
                </span>
              </header>
              <div className="grid gap-3">
                {cards.map((lead) => {
                  const content = contents.get(lead.id);
                  if (!content) return null;
                  return (
                    <LeadBoardCard
                      key={lead.id}
                      lead={lead}
                      content={content}
                      dragging={dragging === lead.id}
                      disabled={pending}
                      onDragStart={(event) => {
                        if (saving.current) {
                          event.preventDefault();
                          return;
                        }
                        event.dataTransfer.setData('application/x-supapro-lead', lead.id);
                        event.dataTransfer.effectAllowed = 'move';
                        activeDrag.current = lead.id;
                        setDragging(lead.id);
                      }}
                      onDragEnd={endDrag}
                      onMove={(next) => move(lead, next)}
                    />
                  );
                })}
                {!cards.length ? (
                  <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] p-5 text-center text-sm text-[var(--color-text-secondary)]">
                    {normalized ? 'Ничего не найдено' : 'Нет заявок'}
                  </p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
