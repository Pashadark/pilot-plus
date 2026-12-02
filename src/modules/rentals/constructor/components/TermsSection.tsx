'use client';

import { useMemo } from 'react';

import {
  calculateDiscountMinor,
  calculateRental,
  moscowLocalToUtc,
} from '@/modules/rentals/domain/calculate-rental';
import { resolveRentalMileagePolicy } from '@/modules/rentals/domain/mileage-policy';
import { Input, Select, Textarea } from '@/shared/ui';

import type { RentalConstructorState } from '../domain/types';

function rubles(minor: number) {
  return `${Math.round(minor / 100)
    .toLocaleString('ru-RU')
    .replaceAll('\u00a0', ' ')} ₽`;
}

function rubleInput(minor: number | undefined) {
  return minor === undefined ? '' : String(minor / 100);
}

function minorValue(value: string) {
  const rublesValue = Number(value.replace(',', '.'));
  return Number.isFinite(rublesValue) && rublesValue >= 0
    ? Math.round(rublesValue * 100)
    : undefined;
}

export function TermsSection({
  state,
  regions = [
    { code: '77', name: 'Москва' },
    { code: '50', name: 'Московская область' },
  ],
  onChange,
}: {
  state: RentalConstructorState;
  regions?: readonly { code: string; name: string }[];
  onChange(patch: Partial<RentalConstructorState>): void;
}) {
  const calculation = useMemo(() => {
    if (!state.startsAt || !state.endsAt || state.dailyRateMinor === undefined) return null;
    try {
      const base = calculateRental({
        startsAt: moscowLocalToUtc(state.startsAt),
        endsAt: moscowLocalToUtc(state.endsAt),
        dailyMinor: state.dailyRateMinor,
      });
      return calculateRental({
        startsAt: moscowLocalToUtc(state.startsAt),
        endsAt: moscowLocalToUtc(state.endsAt),
        dailyMinor: state.dailyRateMinor,
        discountMinor: calculateDiscountMinor(
          base.calculatedTotalMinor,
          state.discountPercent ?? 0,
        ),
        serviceMinor: 0,
      });
    } catch {
      return null;
    }
  }, [state.dailyRateMinor, state.discountPercent, state.endsAt, state.startsAt]);
  const mileage = calculation
    ? resolveRentalMileagePolicy({
        agreementType: state.agreementType,
        billableDays: calculation.days,
        includedMileageKm: state.includedMileageKm,
      })
    : null;

  return (
    <section className="grid gap-5" aria-labelledby="constructor-terms-title">
      <div>
        <h2 id="constructor-terms-title" className="text-lg font-bold">
          Условия аренды
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Стоимость и лимит пробега рассчитываются по единым правилам СУПА ПРО.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Тип договора"
          value={state.agreementType}
          onChange={(event) =>
            onChange({
              agreementType: event.currentTarget.value as RentalConstructorState['agreementType'],
            })
          }
        >
          <option value="STANDARD">Обычная аренда</option>
          <option value="LEASE_TO_OWN">Аренда с правом выкупа</option>
        </Select>
        <Input
          label="Суточный тариф, ₽"
          type="number"
          min="0"
          step="1"
          value={rubleInput(state.dailyRateMinor)}
          onChange={(event) => onChange({ dailyRateMinor: minorValue(event.currentTarget.value) })}
        />
        <Input
          label="Начало аренды"
          type="datetime-local"
          value={state.startsAt ?? ''}
          onChange={(event) => onChange({ startsAt: event.currentTarget.value })}
          required
        />
        <Input
          label="Возврат"
          type="datetime-local"
          value={state.endsAt ?? ''}
          onChange={(event) => onChange({ endsAt: event.currentTarget.value })}
          required
        />
        <Input
          label="Скидка, %"
          type="number"
          min="0"
          max="20"
          step="1"
          value={state.discountPercent ?? 0}
          onChange={(event) => {
            const value = Number(event.currentTarget.value);
            onChange({
              discountPercent: Number.isInteger(value) ? Math.min(20, Math.max(0, value)) : 0,
            });
          }}
        />
        <Input
          label="Залог, ₽"
          type="number"
          min="0"
          step="1"
          value={rubleInput(state.depositMinor)}
          onChange={(event) => onChange({ depositMinor: minorValue(event.currentTarget.value) })}
        />
        <Input
          label="Место выдачи"
          value={state.pickupAddress ?? ''}
          onChange={(event) => onChange({ pickupAddress: event.currentTarget.value })}
        />
        <Input
          label="Место возврата"
          value={state.returnAddress ?? ''}
          onChange={(event) => onChange({ returnAddress: event.currentTarget.value })}
        />
      </div>
      <fieldset className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-4">
        <legend className="px-1 text-sm font-semibold">Территория эксплуатации</legend>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Выберите регионы — они попадут в договор и правила контроля геозоны.
        </p>
        <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {regions.map((region) => {
            const checked = (state.territoryRegionCodes ?? []).includes(region.code);
            return (
              <label
                key={region.code}
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const current = state.territoryRegionCodes ?? [];
                    const territoryRegionCodes = checked
                      ? current.filter((code) => code !== region.code)
                      : [...current, region.code];
                    onChange({
                      territoryRegionCodes,
                      territory: regions
                        .filter((item) => territoryRegionCodes.includes(item.code))
                        .map((item) => item.name)
                        .join(', '),
                    });
                  }}
                  className="size-4 accent-[var(--color-primary)]"
                />
                {region.name}
              </label>
            );
          })}
        </div>
      </fieldset>
      <Textarea
        label="Особые условия"
        value={state.conditions ?? ''}
        onChange={(event) => onChange({ conditions: event.currentTarget.value })}
      />

      {calculation && mileage ? (
        <div className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-4 sm:grid-cols-3">
          <div>
            <span className="text-xs text-[var(--color-text-secondary)]">Срок</span>
            <b className="mt-1 block">{calculation.days} суток</b>
          </div>
          <div>
            <span className="text-xs text-[var(--color-text-secondary)]">Итого</span>
            <b className="mt-1 block text-[var(--color-primary)]">
              {rubles(calculation.agreedTotalMinor)}
            </b>
          </div>
          <div>
            <span className="text-xs text-[var(--color-text-secondary)]">Пробег</span>
            <b className="mt-1 block">
              {mileage.totalLimitKm === null
                ? 'Без лимита для аренды с выкупом'
                : `${mileage.totalLimitKm} км на весь договор`}
            </b>
          </div>
        </div>
      ) : (
        <p className="rounded-[var(--radius-md)] bg-[var(--color-warning-soft)] p-3 text-sm text-[var(--color-warning)]">
          Укажите корректные даты и тариф для расчёта.
        </p>
      )}
    </section>
  );
}
