'use client';

import { FiBriefcase, FiUser } from 'react-icons/fi';

import { Input, Select } from '@/shared/ui';

import type { RentalConstructorState, RentalLegalEntityDetails } from '../domain/types';

const emptyLegalEntity: RentalLegalEntityDetails = {
  fullName: '',
  shortName: '',
  inn: '',
  kpp: '',
  ogrn: '',
  legalAddress: '',
  actualAddress: '',
  directorName: '',
  representativeAuthority: 'CHARTER',
  representativeAuthorityDetails: '',
  phone: '',
  email: '',
};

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
  const legal = state.legalEntity ?? emptyLegalEntity;
  const patchLegal = (patch: Partial<RentalLegalEntityDetails>) =>
    onChange({ legalEntity: { ...legal, ...patch } });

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

      {state.clientFullName ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-3">
          <span className="text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase">
            Контактное лицо
          </span>
          <b className="mt-1 block">{state.clientFullName}</b>
          <span className="mt-1 block text-sm text-[var(--color-text-secondary)]">
            {state.clientPhone ?? 'Телефон не указан'}
          </span>
        </div>
      ) : null}

      {state.counterpartyType === 'LEGAL_ENTITY' ? (
        <div className="grid gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-4 sm:grid-cols-2">
          <Input
            label="Полное наименование"
            required
            value={legal.fullName}
            onChange={(event) => patchLegal({ fullName: event.currentTarget.value })}
            className="sm:col-span-2"
          />
          <Input
            label="Краткое наименование"
            value={legal.shortName ?? ''}
            onChange={(event) => patchLegal({ shortName: event.currentTarget.value })}
          />
          <Input
            label="ИНН"
            required
            inputMode="numeric"
            maxLength={10}
            value={legal.inn}
            onChange={(event) => patchLegal({ inn: event.currentTarget.value.replace(/\D/gu, '') })}
          />
          <Input
            label="КПП"
            required
            inputMode="numeric"
            maxLength={9}
            value={legal.kpp}
            onChange={(event) => patchLegal({ kpp: event.currentTarget.value.replace(/\D/gu, '') })}
          />
          <Input
            label="ОГРН"
            required
            inputMode="numeric"
            maxLength={13}
            value={legal.ogrn}
            onChange={(event) =>
              patchLegal({ ogrn: event.currentTarget.value.replace(/\D/gu, '') })
            }
          />
          <Input
            label="Юридический адрес"
            required
            value={legal.legalAddress}
            onChange={(event) => patchLegal({ legalAddress: event.currentTarget.value })}
            className="sm:col-span-2"
          />
          <Input
            label="Фактический адрес"
            value={legal.actualAddress ?? ''}
            onChange={(event) => patchLegal({ actualAddress: event.currentTarget.value })}
            className="sm:col-span-2"
          />
          <Input
            label="ФИО руководителя"
            required
            value={legal.directorName}
            onChange={(event) => patchLegal({ directorName: event.currentTarget.value })}
          />
          <Select
            label="Действует на основании"
            value={legal.representativeAuthority}
            onChange={(event) =>
              patchLegal({
                representativeAuthority: event.currentTarget
                  .value as RentalLegalEntityDetails['representativeAuthority'],
              })
            }
          >
            <option value="CHARTER">Устава</option>
            <option value="POWER_OF_ATTORNEY">Доверенности</option>
          </Select>
          {legal.representativeAuthority === 'POWER_OF_ATTORNEY' ? (
            <Input
              label="Номер и дата доверенности"
              required
              value={legal.representativeAuthorityDetails ?? ''}
              onChange={(event) =>
                patchLegal({ representativeAuthorityDetails: event.currentTarget.value })
              }
              className="sm:col-span-2"
            />
          ) : null}
          <Input
            label="Телефон организации"
            type="tel"
            value={legal.phone ?? ''}
            onChange={(event) => patchLegal({ phone: event.currentTarget.value })}
          />
          <Input
            label="E-mail организации"
            type="email"
            value={legal.email ?? ''}
            onChange={(event) => patchLegal({ email: event.currentTarget.value })}
          />
        </div>
      ) : null}
    </section>
  );
}
