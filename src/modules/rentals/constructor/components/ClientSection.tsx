'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { FiArrowLeft, FiCamera, FiCheck, FiPlus, FiSearch, FiUser } from 'react-icons/fi';

import { DocumentCameraCapture } from '@/modules/clients/components/DocumentCameraCapture';
import type { ClientOcrFields } from '@/modules/clients/document-ocr';
import { Button, Input, Select } from '@/shared/ui';

import type { RentalConstructorClientOption } from '../server/bootstrap';
import { createConstructorClientAction } from '../server/actions';
import {
  emptyRentalLegalEntity,
  type RentalCounterpartyType,
  type RentalLegalEntityDetails,
} from '../domain/types';

function phoneKey(value: string | null | undefined) {
  const digits = value?.replace(/\D/gu, '') ?? '';
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

const emptyClientFields = [
  'additionalPhone',
  'email',
  'registrationAddress',
  'actualAddress',
  'driverLicense',
  'driverLicenseIssuedAt',
  'driverLicenseExpiresAt',
] as const;

const emptyNewClient: ClientOcrFields & { phone: string } = {
  lastName: '',
  firstName: '',
  middleName: '',
  birthDate: '',
  passportSeries: '',
  passportNumber: '',
  passportIssuedBy: '',
  passportIssuedAt: '',
  passportDivisionCode: '',
  phone: '',
};

export function ClientSection({
  companyId,
  clients,
  selectedId,
  counterpartyType = 'INDIVIDUAL',
  legalEntity,
  onLegalEntityChange = () => undefined,
  onSelected,
}: {
  companyId: string;
  clients: readonly RentalConstructorClientOption[];
  selectedId?: string;
  counterpartyType?: RentalCounterpartyType;
  legalEntity?: RentalLegalEntityDetails;
  onLegalEntityChange?(patch: Partial<RentalLegalEntityDetails>): void;
  onSelected(client: RentalConstructorClientOption): void;
}) {
  const [items, setItems] = useState([...clients]);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [newClient, setNewClient] = useState(emptyNewClient);
  const phone = newClient.phone;
  const [passportScannerOpen, setPassportScannerOpen] = useState(false);
  const [passportScanBusy, setPassportScanBusy] = useState(false);
  const [passportScanMessage, setPassportScanMessage] = useState('');
  const scanElapsedRef = useRef(0);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const duplicate = useMemo(() => {
    const key = phoneKey(phone);
    return key.length === 10 ? items.find((client) => phoneKey(client.phone) === key) : undefined;
  }, [items, phone]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('ru-RU');
    if (!normalized) return items.slice(0, 30);
    return items
      .filter((client) =>
        `${client.fullName} ${client.phone ?? ''}`.toLocaleLowerCase('ru-RU').includes(normalized),
      )
      .slice(0, 30);
  }, [items, query]);
  const legal = legalEntity ?? emptyRentalLegalEntity;

  function submit(formData: FormData) {
    setError('');
    setFieldErrors({});
    startTransition(async () => {
      const result = await createConstructorClientAction(null, formData);
      if (!result.ok) {
        setError(result.message);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      const next: RentalConstructorClientOption = { ...result.client, companyId };
      setItems((current) => [next, ...current]);
      onSelected(next);
      setCreating(false);
    });
  }

  const updateNewClient = (patch: Partial<typeof emptyNewClient>) =>
    setNewClient((current) => ({ ...current, ...patch }));

  async function recognizePassport(file: File) {
    setPassportScanBusy(true);
    setPassportScanMessage('Распознаём паспорт…');
    try {
      const payload = new FormData();
      payload.set('documentKind', 'PASSPORT_MAIN');
      payload.set('file', file);
      const response = await fetch('/clients/document-ocr', { method: 'POST', body: payload });
      const result = (await response.json()) as { fields?: ClientOcrFields; error?: string };
      if (!response.ok || !result.fields) {
        throw new Error(result.error || 'Не удалось распознать паспорт.');
      }
      updateNewClient(result.fields);
      setPassportScanMessage(
        `Паспорт распознан за ${(scanElapsedRef.current / 1000).toLocaleString('ru-RU', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })} с. Проверьте данные.`,
      );
    } catch (reason) {
      setPassportScanMessage(
        reason instanceof Error ? reason.message : 'Не удалось распознать паспорт.',
      );
    } finally {
      setPassportScanBusy(false);
    }
  }

  if (creating) {
    return (
      <section className="grid gap-4" aria-labelledby="constructor-new-client-title">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="constructor-new-client-title" className="text-lg font-bold">
              Новый клиент
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Сохраним черновик клиента и продолжим оформление без перехода на другую страницу.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leadingIcon={<FiArrowLeft aria-hidden />}
            onClick={() => setCreating(false)}
          >
            К списку
          </Button>
        </div>

        <form action={submit} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="companyId" value={companyId} />
          <input
            type="hidden"
            name="passport"
            value={`${newClient.passportSeries ?? ''} ${newClient.passportNumber ?? ''}`.trim()}
          />
          {emptyClientFields.map((name) => (
            <input key={name} type="hidden" name={name} value="" />
          ))}
          <div className="grid gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-3 sm:col-span-2">
            <Button
              type="button"
              variant="soft"
              leadingIcon={<FiCamera aria-hidden />}
              loading={passportScanBusy}
              onClick={() => setPassportScannerOpen(true)}
            >
              {passportScanBusy ? 'Распознаём паспорт…' : 'Сканировать паспорт'}
            </Button>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Покажите камере главный разворот. Распознанные поля останутся редактируемыми.
            </p>
            {passportScanMessage ? (
              <p role="status" className="text-sm font-medium text-[var(--color-success)]">
                {passportScanMessage}
              </p>
            ) : null}
          </div>
          <label className="grid gap-1 text-sm font-semibold">
            Фамилия
            <input
              name="lastName"
              required
              value={newClient.lastName ?? ''}
              onChange={(event) => updateNewClient({ lastName: event.currentTarget.value })}
              aria-invalid={Boolean(fieldErrors.lastName)}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Имя
            <input
              name="firstName"
              required
              value={newClient.firstName ?? ''}
              onChange={(event) => updateNewClient({ firstName: event.currentTarget.value })}
              aria-invalid={Boolean(fieldErrors.firstName)}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Отчество
            <input
              name="middleName"
              value={newClient.middleName ?? ''}
              onChange={(event) => updateNewClient({ middleName: event.currentTarget.value })}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Телефон
            <input
              name="phone"
              type="tel"
              value={phone}
              onChange={(event) => updateNewClient({ phone: event.currentTarget.value })}
              placeholder="+7 999 000-00-00"
              aria-invalid={Boolean(fieldErrors.phone || duplicate)}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">
            Дата рождения
            <input
              name="birthDate"
              type="date"
              value={newClient.birthDate ?? ''}
              onChange={(event) => updateNewClient({ birthDate: event.currentTarget.value })}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Серия паспорта
            <input
              name="passportSeries"
              value={newClient.passportSeries ?? ''}
              onChange={(event) => updateNewClient({ passportSeries: event.currentTarget.value })}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Номер паспорта
            <input
              name="passportNumber"
              value={newClient.passportNumber ?? ''}
              onChange={(event) => updateNewClient({ passportNumber: event.currentTarget.value })}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Дата выдачи
            <input
              name="passportIssuedAt"
              type="date"
              value={newClient.passportIssuedAt ?? ''}
              onChange={(event) => updateNewClient({ passportIssuedAt: event.currentTarget.value })}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Код подразделения
            <input
              name="passportDivisionCode"
              value={newClient.passportDivisionCode ?? ''}
              onChange={(event) =>
                updateNewClient({ passportDivisionCode: event.currentTarget.value })
              }
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold sm:col-span-2">
            Кем выдан
            <input
              name="passportIssuedBy"
              value={newClient.passportIssuedBy ?? ''}
              onChange={(event) => updateNewClient({ passportIssuedBy: event.currentTarget.value })}
              className="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 font-normal"
            />
          </label>
          {duplicate ? (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-warning)] bg-[var(--color-warning-soft)] p-3 text-sm sm:col-span-2">
              <b>Возможный дубликат</b>
              <p className="mt-1 text-[var(--color-text-secondary)]">{duplicate.fullName}</p>
              <button
                type="button"
                className="mt-2 font-semibold text-[var(--color-primary)]"
                onClick={() => onSelected(duplicate)}
              >
                Выбрать этого клиента
              </button>
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-[var(--color-danger)] sm:col-span-2">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            loading={pending}
            disabled={pending || Boolean(duplicate)}
            leadingIcon={<FiPlus aria-hidden />}
            className="sm:col-span-2"
          >
            {pending ? 'Сохраняем…' : 'Создать и выбрать'}
          </Button>
        </form>
        <DocumentCameraCapture
          open={passportScannerOpen}
          documentKind="PASSPORT_MAIN"
          documentLabel="Главный разворот паспорта"
          onOpenChange={setPassportScannerOpen}
          onCapture={(file) => void recognizePassport(file)}
          onScanComplete={(elapsedMs) => {
            scanElapsedRef.current = elapsedMs;
          }}
        />
      </section>
    );
  }

  if (!counterpartyType) {
    return (
      <section className="grid gap-3" aria-labelledby="constructor-client-title">
        <h2 id="constructor-client-title" className="text-lg font-bold">
          Клиент
        </h2>
        <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-4 text-sm text-[var(--color-text-secondary)]">
          Сначала выберите тип стороны договора в первом шаге.
        </p>
      </section>
    );
  }

  return (
    <section className="grid gap-4" aria-labelledby="constructor-client-title">
      <div>
        <h2 id="constructor-client-title" className="text-lg font-bold">
          {counterpartyType === 'LEGAL_ENTITY' ? 'Юридическое лицо и представитель' : 'Клиент'}
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          {counterpartyType === 'LEGAL_ENTITY'
            ? 'Заполните реквизиты организации и выберите человека, который подписывает договор.'
            : 'Найдите существующего клиента или создайте нового прямо в договоре.'}
        </p>
      </div>
      {counterpartyType === 'LEGAL_ENTITY' ? (
        <div className="grid gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-4 sm:grid-cols-2">
          <Input
            label="Полное наименование"
            required
            value={legal.fullName}
            onChange={(event) => onLegalEntityChange({ fullName: event.currentTarget.value })}
            className="sm:col-span-2"
          />
          <Input
            label="Краткое наименование"
            value={legal.shortName ?? ''}
            onChange={(event) => onLegalEntityChange({ shortName: event.currentTarget.value })}
          />
          <Input
            label="ИНН"
            required
            inputMode="numeric"
            maxLength={10}
            value={legal.inn}
            onChange={(event) =>
              onLegalEntityChange({ inn: event.currentTarget.value.replace(/\D/gu, '') })
            }
          />
          <Input
            label="КПП"
            required
            inputMode="numeric"
            maxLength={9}
            value={legal.kpp}
            onChange={(event) =>
              onLegalEntityChange({ kpp: event.currentTarget.value.replace(/\D/gu, '') })
            }
          />
          <Input
            label="ОГРН"
            required
            inputMode="numeric"
            maxLength={13}
            value={legal.ogrn}
            onChange={(event) =>
              onLegalEntityChange({ ogrn: event.currentTarget.value.replace(/\D/gu, '') })
            }
          />
          <Input
            label="Юридический адрес"
            required
            value={legal.legalAddress}
            onChange={(event) => onLegalEntityChange({ legalAddress: event.currentTarget.value })}
            className="sm:col-span-2"
          />
          <Input
            label="Фактический адрес"
            value={legal.actualAddress ?? ''}
            onChange={(event) => onLegalEntityChange({ actualAddress: event.currentTarget.value })}
            className="sm:col-span-2"
          />
          <Input
            label="ФИО руководителя"
            required
            value={legal.directorName}
            onChange={(event) => onLegalEntityChange({ directorName: event.currentTarget.value })}
          />
          <Select
            label="Действует на основании"
            value={legal.representativeAuthority}
            onChange={(event) =>
              onLegalEntityChange({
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
                onLegalEntityChange({ representativeAuthorityDetails: event.currentTarget.value })
              }
              className="sm:col-span-2"
            />
          ) : null}
          <Input
            label="Телефон организации"
            type="tel"
            value={legal.phone ?? ''}
            onChange={(event) => onLegalEntityChange({ phone: event.currentTarget.value })}
          />
          <Input
            label="E-mail организации"
            type="email"
            value={legal.email ?? ''}
            onChange={(event) => onLegalEntityChange({ email: event.currentTarget.value })}
          />
          <p className="text-xs font-semibold tracking-wide text-[var(--color-text-secondary)] uppercase sm:col-span-2">
            Представитель юридического лица
          </p>
        </div>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <label className="relative min-w-0">
          <span className="sr-only">Поиск клиента</span>
          <FiSearch
            aria-hidden
            className="absolute top-3.5 left-3 text-[var(--color-text-tertiary)]"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="Имя или телефон"
            className="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] pr-3 pl-10 text-sm"
          />
        </label>
        <Button
          type="button"
          variant="soft"
          size="sm"
          leadingIcon={<FiPlus aria-hidden />}
          onClick={() => setCreating(true)}
        >
          Создать нового
        </Button>
      </div>
      <div className="grid max-h-[46dvh] gap-2 overflow-y-auto pr-1">
        {filtered.map((client) => (
          <button
            key={client.id}
            type="button"
            aria-pressed={selectedId === client.id}
            onClick={() => onSelected(client)}
            className="flex min-h-[72px] items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-left transition-colors hover:border-[var(--color-border-strong)] aria-pressed:border-[var(--color-primary)] aria-pressed:bg-[var(--color-primary-soft)]"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--color-elevated)] text-[var(--color-primary)]">
              <FiUser aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-sm">{client.fullName}</b>
              <span className="text-xs text-[var(--color-text-secondary)]">
                {client.phone ?? 'Телефон не указан'}
              </span>
            </span>
            {selectedId === client.id ? (
              <span className="grid size-7 place-items-center rounded-full bg-[var(--color-primary)] text-white">
                <FiCheck aria-hidden />
              </span>
            ) : null}
          </button>
        ))}
        {!filtered.length ? (
          <p className="rounded-[var(--radius-md)] bg-[var(--color-elevated)] p-4 text-sm text-[var(--color-text-secondary)]">
            Клиенты не найдены.
          </p>
        ) : null}
      </div>
    </section>
  );
}
