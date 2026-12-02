'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import {
  calculateDiscountMinor,
  calculateRental,
  moscowLocalToUtc,
} from '@/modules/rentals/domain/calculate-rental';
import { Modal } from '@/shared/ui/Overlays';
import { validateSection } from '../domain/flow';
import { buildContractPreview } from '../domain/preview';
import type { RentalConstructorBootstrap } from '../server/bootstrap';
import {
  emptyRentalLegalEntity,
  type RentalConstructorSectionId,
  type RentalConstructorState,
} from '../domain/types';
import { finalizeRentalConstructorAction, saveConstructorDraftAction } from '../server/actions';
import { ContractPreview } from './ContractPreview';
import { ConstructorFooter } from './ConstructorFooter';
import { ConstructorSections } from './ConstructorSections';
import { ClientSection } from './ClientSection';
import { DocumentsSection } from './DocumentsSection';
import { HandoverSection } from './HandoverSection';
import { GeneralSection } from './GeneralSection';
import { TermsSection } from './TermsSection';
import { VehicleSection, vehicleSelectionStatus } from './VehicleSection';

const recoveryFields = [
  'agreementType',
  'counterpartyType',
  'legalEntity',
  'clientId',
  'vehicleId',
  'startsAt',
  'endsAt',
  'dailyRateMinor',
  'discountPercent',
  'depositMinor',
  'pickupAddress',
  'returnAddress',
  'territory',
  'territoryRegionCodes',
  'paymentTerms',
  'startMileageKm',
  'startFuelPercent',
  'conditions',
  'allowedDrivers',
] as const satisfies readonly (keyof RentalConstructorState)[];

function recoverySnapshot(state: RentalConstructorState) {
  return Object.fromEntries(
    recoveryFields.flatMap((field) => (state[field] === undefined ? [] : [[field, state[field]]])),
  );
}

function hasRequiredDocuments(
  documents: RentalConstructorBootstrap['documentsByClientId'][string] = [],
) {
  const categories = new Set(
    documents
      .filter((document) => document.status === 'CLEAN')
      .map((document) => document.category),
  );
  return categories.has('PASSPORT') && categories.has('DRIVER_LICENSE');
}

function draftFormData(state: RentalConstructorState, templateVersionId: string | null) {
  if (
    !state.companyId ||
    !state.counterpartyType ||
    !state.clientId ||
    !state.vehicleId ||
    !state.startsAt ||
    !state.endsAt ||
    state.dailyRateMinor === undefined ||
    !templateVersionId
  ) {
    return null;
  }
  if (
    validateSection(state, 'general').length > 0 ||
    validateSection(state, 'client').length > 0
  ) {
    return null;
  }
  let startsAt: string;
  let endsAt: string;
  try {
    startsAt = moscowLocalToUtc(state.startsAt).toISOString();
    endsAt = moscowLocalToUtc(state.endsAt).toISOString();
  } catch {
    return null;
  }
  const formData = new FormData();
  const base = calculateRental({
    startsAt: new Date(startsAt),
    endsAt: new Date(endsAt),
    dailyMinor: state.dailyRateMinor ?? 0,
  });
  const discountMinor = calculateDiscountMinor(
    base.calculatedTotalMinor,
    state.discountPercent ?? 0,
  );
  const regionNames = (state.territoryRegionCodes ?? []).map((code) => code).join(', ');
  const values: Record<string, string | number | undefined | null> = {
    companyId: state.companyId,
    clientId: state.clientId,
    vehicleId: state.vehicleId,
    templateVersionId,
    rentalId: state.rentalId,
    expectedUpdatedAt: state.expectedUpdatedAt,
    agreementType: state.agreementType,
    startsAt,
    endsAt,
    dailyMinor: state.dailyRateMinor,
    discountMinor,
    discountPercent: state.discountPercent ?? 0,
    servicesMinor: 0,
    depositMinor: state.depositMinor,
    pickupAddress: state.pickupAddress,
    returnAddress: state.returnAddress,
    startMileageKm: state.startMileageKm,
    startFuelPercent: state.startFuelPercent,
    territory: state.territory || regionNames,
    territoryRegionCodes: JSON.stringify(state.territoryRegionCodes ?? []),
    counterpartyType: state.counterpartyType,
    legalEntity: state.legalEntity ? JSON.stringify(state.legalEntity) : '',
    paymentTerms: state.paymentTerms,
    allowedDrivers: JSON.stringify(state.allowedDrivers ?? []),
    conditions: state.conditions,
  };
  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value === undefined || value === null ? '' : String(value));
  }
  return formData;
}

export function RentalConstructor({ bootstrap }: { bootstrap: RentalConstructorBootstrap }) {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<RentalConstructorSectionId>('general');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const recoveryKey = `supa-pro:rental-constructor:v1:${bootstrap.companyId}:${bootstrap.userId}`;
  const initialState = useMemo<RentalConstructorState>(
    () => ({
      agreementType: 'STANDARD',
      clientMode: 'existing',
      companyId: bootstrap.companyId,
      clientId: bootstrap.preferredClient?.id,
      clientFullName: bootstrap.preferredClient?.fullName,
      clientPhone: bootstrap.preferredClient?.phone,
      clientUpdatedAt: bootstrap.preferredClient?.updatedAt,
      documentsReady: bootstrap.preferredClient
        ? hasRequiredDocuments(bootstrap.documentsByClientId[bootstrap.preferredClient.id])
        : false,
    }),
    [bootstrap],
  );
  const [state, setState] = useState(initialState);
  const previewModel = useMemo(() => {
    const client = bootstrap.clients.find((item) => item.id === state.clientId) ?? null;
    const vehicle = bootstrap.vehicles.find((item) => item.id === state.vehicleId) ?? null;
    return buildContractPreview(state, {
      company: bootstrap.company,
      client: client ? { phone: client.phone } : null,
      vehicle: vehicle
        ? {
            label: vehicle.label,
            registrationNumber: vehicle.registrationNumber,
            vin: vehicle.vin,
          }
        : null,
    });
  }, [bootstrap.clients, bootstrap.company, bootstrap.vehicles, state]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const exactPreviewSource =
    state.rentalId && state.expectedUpdatedAt && saveStatus !== 'saving'
      ? `/rentals/${encodeURIComponent(state.rentalId)}/preview?version=${encodeURIComponent(state.expectedUpdatedAt)}`
      : undefined;
  const [saveError, setSaveError] = useState('');
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState('');
  const savingRef = useRef(false);
  const rerunSaveRef = useRef(false);
  const activePanelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(recoveryKey);
      if (raw) {
        const recovered = JSON.parse(raw) as Partial<RentalConstructorState>;
        setState((current) => {
          const next = { ...current };
          for (const field of recoveryFields) {
            if (recovered[field] !== undefined) {
              Object.assign(next, { [field]: recovered[field] });
            }
          }
          const client = bootstrap.clients.find((item) => item.id === next.clientId);
          if (client) {
            next.clientId = client.id;
            next.clientFullName = client.fullName;
            next.clientPhone = client.phone;
            next.clientUpdatedAt = client.updatedAt;
            next.clientMode = client.status === 'DRAFT' ? 'new' : 'existing';
            next.documentsReady = hasRequiredDocuments(bootstrap.documentsByClientId[client.id]);
          } else if (next.clientId) {
            next.clientId = undefined;
          }
          const vehicle = bootstrap.vehicles.find((item) => item.id === next.vehicleId);
          if (vehicle) {
            next.vehicleAvailable = vehicleSelectionStatus(
              vehicle,
              next.startsAt,
              next.endsAt,
            ).available;
          } else if (next.vehicleId) {
            next.vehicleId = undefined;
          }
          return next;
        });
      }
    } catch {
      window.localStorage.removeItem(recoveryKey);
    } finally {
      setRecoveryReady(true);
    }
  }, [bootstrap, recoveryKey]);
  const selectClient = useCallback(
    (client: RentalConstructorBootstrap['clients'][number]) => {
      setState((current) => ({
        ...current,
        clientId: client.id,
        clientFullName: client.fullName,
        clientPhone: client.phone,
        clientUpdatedAt: client.updatedAt,
        clientMode: client.status === 'DRAFT' ? 'new' : 'existing',
        documentsReady: hasRequiredDocuments(bootstrap.documentsByClientId[client.id]),
      }));
    },
    [bootstrap.documentsByClientId],
  );
  const setDocumentsReady = useCallback((ready: boolean) => {
    setState((current) =>
      current.documentsReady === ready ? current : { ...current, documentsReady: ready },
    );
  }, []);
  const patchState = useCallback(
    (patch: Partial<RentalConstructorState>) => {
      setState((current) => {
        const next = { ...current, ...patch };
        const selectedVehicle = bootstrap.vehicles.find((vehicle) => vehicle.id === next.vehicleId);
        if (selectedVehicle) {
          next.vehicleAvailable = vehicleSelectionStatus(
            selectedVehicle,
            next.startsAt,
            next.endsAt,
          ).available;
        }
        return next;
      });
    },
    [bootstrap.vehicles],
  );
  const autosaveFingerprint = useMemo(
    () =>
      JSON.stringify({
        companyId: state.companyId,
        clientId: state.clientId,
        vehicleId: state.vehicleId,
        agreementType: state.agreementType,
        startsAt: state.startsAt,
        endsAt: state.endsAt,
        dailyRateMinor: state.dailyRateMinor,
        discountPercent: state.discountPercent,
        depositMinor: state.depositMinor,
        pickupAddress: state.pickupAddress,
        returnAddress: state.returnAddress,
        startMileageKm: state.startMileageKm,
        startFuelPercent: state.startFuelPercent,
        territory: state.territory,
        paymentTerms: state.paymentTerms,
        allowedDrivers: state.allowedDrivers,
        conditions: state.conditions,
      }),
    [
      state.agreementType,
      state.allowedDrivers,
      state.clientId,
      state.companyId,
      state.conditions,
      state.dailyRateMinor,
      state.depositMinor,
      state.discountPercent,
      state.endsAt,
      state.paymentTerms,
      state.pickupAddress,
      state.returnAddress,
      state.startFuelPercent,
      state.startMileageKm,
      state.startsAt,
      state.territory,
      state.vehicleId,
    ],
  );
  const performAutosave = useCallback(
    async function performAutosave() {
      if (savingRef.current) {
        rerunSaveRef.current = true;
        return;
      }
      const payload = draftFormData(stateRef.current, bootstrap.templateVersionId);
      if (!payload) return;
      savingRef.current = true;
      setSaveStatus('saving');
      setSaveError('');
      const result = await saveConstructorDraftAction(null, payload);
      if (result.ok) {
        const next = {
          ...stateRef.current,
          rentalId: result.rentalId,
          expectedUpdatedAt: result.updatedAt,
        };
        stateRef.current = next;
        setState(next);
        setSaveStatus('saved');
        window.localStorage.removeItem(recoveryKey);
      } else {
        setSaveStatus('error');
        setSaveError(result.message);
      }
      savingRef.current = false;
      if (rerunSaveRef.current) {
        rerunSaveRef.current = false;
        void performAutosave();
      }
    },
    [bootstrap.templateVersionId, recoveryKey],
  );

  useEffect(() => {
    if (!recoveryReady) return;
    if (!draftFormData(stateRef.current, bootstrap.templateVersionId)) return;
    const timer = window.setTimeout(() => void performAutosave(), 700);
    return () => window.clearTimeout(timer);
  }, [autosaveFingerprint, bootstrap.templateVersionId, performAutosave, recoveryReady]);

  useEffect(() => {
    if (!recoveryReady || state.rentalId) return;
    window.localStorage.setItem(recoveryKey, JSON.stringify(recoverySnapshot(state)));
  }, [autosaveFingerprint, recoveryKey, recoveryReady, state, state.rentalId]);

  useEffect(() => {
    const heading = activePanelRef.current?.querySelector<HTMLElement>('h2');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus();
  }, [activeSection]);

  const reviewErrors = validateSection(state, 'review');
  const finalize = useCallback(async () => {
    const payload = draftFormData(stateRef.current, bootstrap.templateVersionId);
    if (!payload || !stateRef.current.rentalId || reviewErrors.length > 0) {
      setFinalizeError('Заполните обязательные разделы и дождитесь сохранения черновика.');
      return;
    }
    payload.set('rentReceived', String(stateRef.current.rentReceived === true));
    payload.set('depositReceived', String(stateRef.current.depositReceived === true));
    payload.set('paymentMethod', stateRef.current.paymentMethod ?? 'OTHER');
    setFinalizing(true);
    setFinalizeError('');
    const result = await finalizeRentalConstructorAction(null, payload);
    setFinalizing(false);
    if (result.ok || result.confirmedNeedsDocuments) {
      const rentalId = result.rentalId ?? stateRef.current.rentalId;
      router.push(`/rentals/${rentalId}`);
      router.refresh();
      return;
    }
    setFinalizeError(result.message);
  }, [bootstrap.templateVersionId, reviewErrors.length, router]);

  const activeContent = (() => {
    if (activeSection === 'client') {
      return (
        <ClientSection
          companyId={bootstrap.companyId}
          clients={bootstrap.clients}
          selectedId={state.clientId}
          counterpartyType={state.counterpartyType}
          legalEntity={state.legalEntity}
          onLegalEntityChange={(patch) =>
            patchState({
              legalEntity: {
                ...emptyRentalLegalEntity,
                ...state.legalEntity,
                ...patch,
              },
            })
          }
          onSelected={selectClient}
        />
      );
    }
    if (activeSection === 'documents') {
      return (
        <DocumentsSection
          key={state.clientId ?? 'no-client'}
          companyId={bootstrap.companyId}
          clientId={state.clientId}
          clientUpdatedAt={state.clientUpdatedAt}
          clientName={state.clientFullName}
          documents={state.clientId ? (bootstrap.documentsByClientId[state.clientId] ?? []) : []}
          onReadinessChange={setDocumentsReady}
        />
      );
    }
    if (activeSection === 'vehicle') {
      return (
        <VehicleSection
          vehicles={bootstrap.vehicles}
          selectedId={state.vehicleId}
          startsAt={state.startsAt}
          endsAt={state.endsAt}
          onSelected={(vehicle, available) =>
            patchState({
              vehicleId: vehicle.id,
              vehicleAvailable: available,
              dailyRateMinor: vehicle.dailyMinor,
              depositMinor: vehicle.depositMinor,
            })
          }
        />
      );
    }
    if (activeSection === 'general') {
      return <GeneralSection state={state} onChange={patchState} />;
    }
    if (activeSection === 'terms') {
      return (
        <TermsSection
          state={state}
          regions={bootstrap.regions.length ? bootstrap.regions : undefined}
          onChange={patchState}
        />
      );
    }
    if (activeSection === 'handover') {
      return <HandoverSection state={state} onChange={patchState} />;
    }
    if (activeSection === 'review') {
      return (
        <section className="grid gap-5" aria-labelledby="constructor-review-title">
          <div>
            <h2 id="constructor-review-title" className="text-lg font-bold">
              Проверка и создание договора
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Проверьте сведения в предпросмотре перед подтверждением.
            </p>
          </div>
          {reviewErrors.length === 0 ? (
            <div className="rounded-[var(--radius-md)] bg-[var(--color-success-soft)] p-4 text-sm text-[var(--color-success)]">
              Все обязательные разделы заполнены. После создания откроется карточка договора.
            </div>
          ) : (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
            >
              <p className="font-semibold">Нужно исправить:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {reviewErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          {finalizeError && (
            <p role="alert" className="text-sm text-[var(--color-danger)]">
              {finalizeError}
            </p>
          )}
        </section>
      );
    }
    return (
      <>
        <h2 className="text-lg font-bold">Раздел в подготовке</h2>
        {state.clientFullName ? (
          <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-3">
            <b>{state.clientFullName}</b>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              {state.clientPhone ?? 'Телефон не указан'}
            </p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-[var(--color-text-secondary)]">
            Выберите существующего клиента или создайте нового.
          </p>
        )}
      </>
    );
  })();

  return (
    <main className="grid min-w-0 gap-4 p-4 pb-24 sm:p-6 sm:pb-24" data-testid="rental-constructor">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Новый клиент и договор</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Один процесс: клиент, автомобиль, условия и готовый договор
          </p>
        </div>
        <span
          aria-live="polite"
          title={saveError || undefined}
          className={`rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold ${saveStatus === 'error' ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-secondary)]'}`}
        >
          {saveStatus === 'saving'
            ? 'Сохраняем черновик…'
            : saveStatus === 'saved'
              ? 'Черновик сохранён'
              : saveStatus === 'error'
                ? 'Ошибка автосохранения'
                : 'Черновик · автосохранение'}
        </span>
      </header>

      <div className="grid min-h-[68dvh] gap-4 xl:grid-cols-[17rem_minmax(26rem,1fr)_minmax(30rem,1.15fr)]">
        <ConstructorSections active={activeSection} state={state} onSelect={setActiveSection} />
        <section
          ref={activePanelRef}
          className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)]"
        >
          {activeContent}
        </section>
        <aside className="hidden min-w-0 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-4 shadow-[var(--shadow-card)] xl:block">
          <h2 className="text-lg font-bold">Предварительный просмотр договора</h2>
          <div className="mt-4 max-h-[calc(100dvh-12rem)] overflow-y-auto rounded-[var(--radius-md)] p-2">
            <ContractPreview preview={previewModel} exactSource={exactPreviewSource} />
          </div>
        </aside>
      </div>

      <ConstructorFooter
        active={activeSection}
        onSelect={setActiveSection}
        onPreview={() => setPreviewOpen(true)}
        onFinalize={() => void finalize()}
        finalizing={finalizing}
        finalDisabled={reviewErrors.length > 0 || !state.rentalId || saveStatus === 'saving'}
      />

      <Modal
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title="Предварительный просмотр договора"
        className="h-[calc(100dvh-1rem)] max-w-4xl overflow-y-auto p-3 sm:h-[calc(100dvh-2rem)] sm:p-5 xl:hidden"
        backdropClassName="p-2 sm:p-4 xl:hidden"
      >
        {previewOpen ? (
          <ContractPreview preview={previewModel} exactSource={exactPreviewSource} />
        ) : null}
      </Modal>
    </main>
  );
}
