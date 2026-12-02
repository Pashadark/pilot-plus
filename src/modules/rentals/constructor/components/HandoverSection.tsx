'use client';

import { FiAlertCircle, FiCheckCircle, FiPlus, FiTrash2 } from 'react-icons/fi';

import { Button, Input, Select, Textarea } from '@/shared/ui';

import type { RentalConstructorState } from '../domain/types';

function integer(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

function PaymentToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] px-3 text-sm font-semibold">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        className="size-4 accent-[var(--color-primary)]"
      />
      {label}
    </label>
  );
}

export function HandoverSection({
  state,
  onChange,
}: {
  state: RentalConstructorState;
  onChange(patch: Partial<RentalConstructorState>): void;
}) {
  const drivers = state.allowedDrivers ?? [];
  const updateDriver = (index: number, patch: Partial<(typeof drivers)[number]>) =>
    onChange({
      allowedDrivers: drivers.map((driver, driverIndex) =>
        driverIndex === index ? { ...driver, ...patch } : driver,
      ),
    });
  return (
    <section className="grid gap-5" aria-labelledby="constructor-handover-title">
      <div>
        <h2 id="constructor-handover-title" className="text-lg font-bold">
          Выдача автомобиля
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Зафиксируйте показатели автомобиля и только фактически полученные платежи.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Одометр при выдаче, км"
          type="number"
          min="0"
          step="1"
          required
          value={state.startMileageKm ?? ''}
          onChange={(event) => onChange({ startMileageKm: integer(event.currentTarget.value) })}
        />
        <Input
          label="Топливо при выдаче, %"
          type="number"
          min="0"
          max="100"
          step="1"
          required
          value={state.startFuelPercent ?? ''}
          onChange={(event) => onChange({ startFuelPercent: integer(event.currentTarget.value) })}
        />
      </div>

      <fieldset className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <legend className="font-semibold">Допущенные водители</legend>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              ФИО, серия из 4 цифр и номер удостоверения из 6 цифр.
            </p>
          </div>
          <Button
            type="button"
            variant="soft"
            size="sm"
            leadingIcon={<FiPlus aria-hidden />}
            onClick={() =>
              onChange({
                allowedDrivers: [
                  ...drivers,
                  { fullName: '', licenseSeries: '', licenseNumber: '' },
                ],
              })
            }
          >
            Добавить водителя
          </Button>
        </div>
        {drivers.length ? (
          <div className="grid gap-3">
            {drivers.map((driver, index) => (
              <article
                key={index}
                data-testid="allowed-driver-card"
                className="min-w-0 rounded-[var(--radius-sm)] bg-[var(--color-elevated)] p-3"
              >
                <header className="mb-3 flex items-center justify-between gap-3">
                  <b className="text-sm">Водитель {index + 1}</b>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Удалить водителя ${index + 1}`}
                    leadingIcon={<FiTrash2 aria-hidden />}
                    onClick={() =>
                      onChange({
                        allowedDrivers: drivers.filter((_, driverIndex) => driverIndex !== index),
                      })
                    }
                  >
                    Удалить
                  </Button>
                </header>
                <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                  <Input
                    label={`ФИО водителя ${index + 1}`}
                    value={driver.fullName}
                    onChange={(event) =>
                      updateDriver(index, { fullName: event.currentTarget.value })
                    }
                    className="sm:col-span-2"
                  />
                  <Input
                    label="Серия прав"
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    value={driver.licenseSeries}
                    onChange={(event) =>
                      updateDriver(index, {
                        licenseSeries: event.currentTarget.value.replace(/\D/gu, '').slice(0, 4),
                      })
                    }
                  />
                  <Input
                    label="Номер прав"
                    inputMode="numeric"
                    maxLength={6}
                    pattern="\d{6}"
                    value={driver.licenseNumber}
                    onChange={(event) =>
                      updateDriver(index, {
                        licenseNumber: event.currentTarget.value.replace(/\D/gu, '').slice(0, 6),
                      })
                    }
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Дополнительные водители не указаны.
          </p>
        )}
      </fieldset>
      <Textarea
        label="Состояние и замечания при выдаче"
        value={state.conditions ?? ''}
        onChange={(event) => onChange({ conditions: event.currentTarget.value })}
      />

      <div className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] p-4">
        <div className="flex items-start gap-2">
          <FiCheckCircle className="mt-0.5 shrink-0 text-[var(--color-success)]" aria-hidden />
          <div>
            <h3 className="font-semibold">Полученные платежи</h3>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Не отмечайте будущую или обещанную оплату — запись сразу попадёт в расчёты договора.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PaymentToggle
            label="Аренда оплачена"
            checked={state.rentReceived ?? false}
            onChange={(rentReceived) => onChange({ rentReceived })}
          />
          <PaymentToggle
            label="Залог получен"
            checked={state.depositReceived ?? false}
            onChange={(depositReceived) => onChange({ depositReceived })}
          />
        </div>
        {(state.rentReceived || state.depositReceived) && (
          <Select
            label="Способ оплаты"
            value={state.paymentMethod ?? 'OTHER'}
            onChange={(event) =>
              onChange({
                paymentMethod: event.currentTarget.value as RentalConstructorState['paymentMethod'],
              })
            }
          >
            <option value="CASH">Наличные</option>
            <option value="CARD">Карта</option>
            <option value="TRANSFER">Перевод</option>
            <option value="OTHER">Другое</option>
          </Select>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-[var(--color-warning-soft)] p-3 text-xs text-[var(--color-warning)]">
        <FiAlertCircle className="mt-0.5 shrink-0" aria-hidden />
        После подтверждения договор займёт автомобиль на выбранный период. Повторное нажатие не
        создаст дубли платежей или документов.
      </p>
    </section>
  );
}
