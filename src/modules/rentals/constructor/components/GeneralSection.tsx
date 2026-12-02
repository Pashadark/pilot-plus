'use client';

import { FiBriefcase, FiUser } from 'react-icons/fi';

import type { RentalConstructorState } from '../domain/types';

function TypeCard({
  checked,
  icon,
  title,
  description,
  onClick,
}: {
  checked: boolean;
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onClick}
      className="flex min-h-24 items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-left transition-colors hover:border-[var(--color-border-strong)] aria-checked:border-[var(--color-primary)] aria-checked:bg-[var(--color-primary-soft)]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[var(--color-elevated)] text-[var(--color-primary)]">
        {icon}
      </span>
      <span>
        <b className="block">{title}</b>
        <span className="mt-1 block text-xs text-[var(--color-text-secondary)]">{description}</span>
      </span>
    </button>
  );
}

export function GeneralSection({
  state,
  onChange,
}: {
  state: RentalConstructorState;
  onChange(patch: Partial<RentalConstructorState>): void;
}) {
  return (
    <section className="grid gap-5" aria-labelledby="constructor-general-title">
      <div>
        <h2 id="constructor-general-title" className="text-lg font-bold">
          Сторона договора
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Сначала укажите, на кого оформляется договор. Контактное лицо выбирается следующим шагом.
        </p>
      </div>

      <div role="radiogroup" aria-label="Тип клиента" className="grid gap-3 sm:grid-cols-2">
        <TypeCard
          checked={state.counterpartyType === 'INDIVIDUAL'}
          icon={<FiUser aria-hidden />}
          title="Физическое лицо"
          description="Паспорт, водительское удостоверение и личные данные клиента"
          onClick={() => onChange({ counterpartyType: 'INDIVIDUAL' })}
        />
        <TypeCard
          checked={state.counterpartyType === 'LEGAL_ENTITY'}
          icon={<FiBriefcase aria-hidden />}
          title="Юридическое лицо"
          description="Реквизиты организации и представитель, подписывающий договор"
          onClick={() => onChange({ counterpartyType: 'LEGAL_ENTITY' })}
        />
      </div>
    </section>
  );
}
