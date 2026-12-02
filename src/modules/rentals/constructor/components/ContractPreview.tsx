import type { ContractPreviewViewModel } from '../domain/preview';

type ContractPreviewProps = {
  preview: ContractPreviewViewModel;
  exactSource?: string;
};

function money(value: number | null) {
  return value === null
    ? 'Не заполнено'
    : `${Math.round(value / 100)
        .toLocaleString('ru-RU')
        .replaceAll('\u00a0', ' ')} ₽`;
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(8rem,0.8fr)_minmax(0,1.2fr)] gap-4 border-b border-black/15 py-2 last:border-b-0">
      <dt className="text-black/60">{label}</dt>
      <dd className="min-w-0 font-medium break-words text-black">{value}</dd>
    </div>
  );
}

export function ContractPreview({ preview, exactSource }: ContractPreviewProps) {
  return (
    <article aria-label="Документ договора" className="grid gap-3">
      <section
        data-contract-page
        className="mx-auto min-h-[52rem] w-full max-w-[46rem] bg-white px-6 py-8 text-[13px] leading-relaxed text-black shadow-[0_12px_35px_rgba(0,0,0,.18)] sm:px-10 sm:py-12"
      >
        <header className="border-b-2 border-black pb-5 text-center">
          <p className="text-xs tracking-[0.16em] uppercase">{preview.companyName}</p>
          <h2 className="mt-3 font-serif text-xl font-bold uppercase">
            Договор проката автомобиля
          </h2>
          <div className="mt-4 flex justify-between gap-4 text-left">
            <span>г. {preview.city}</span>
            <span>{preview.date}</span>
          </div>
        </header>

        <div className="mt-6 grid gap-6">
          <section>
            <h3 className="font-serif text-base font-bold">1. Стороны договора</h3>
            <dl className="mt-2">
              <Row label="Тип стороны" value={preview.counterparty.type} />
              <Row label="Организация" value={preview.counterparty.organizationName} />
              <Row label="ИНН" value={preview.counterparty.inn} />
              <Row label="Клиент / представитель" value={preview.client.fullName} />
              <Row label="Телефон" value={preview.client.phone} />
            </dl>
          </section>

          <section>
            <h3 className="font-serif text-base font-bold">2. Автомобиль</h3>
            <dl className="mt-2">
              <Row label="Марка и модель" value={preview.vehicle.label} />
              <Row label="Госномер" value={preview.vehicle.registrationNumber} />
              <Row label="VIN" value={preview.vehicle.vin} />
            </dl>
          </section>

          <section>
            <h3 className="font-serif text-base font-bold">3. Условия аренды</h3>
            <dl className="mt-2">
              <Row label="Тип договора" value={preview.rental.agreementType} />
              <Row label="Начало" value={preview.rental.startsAt} />
              <Row label="Возврат" value={preview.rental.endsAt} />
              <Row label="Суточный тариф" value={money(preview.rental.dailyRateMinor)} />
              <Row label="Скидка" value={`${preview.rental.discountPercent}%`} />
              <Row label="Итого" value={money(preview.rental.totalMinor)} />
              <Row label="Залог" value={money(preview.rental.depositMinor)} />
              <Row label="Место выдачи" value={preview.rental.pickupAddress} />
              <Row label="Место возврата" value={preview.rental.returnAddress} />
              <Row label="Территория" value={preview.rental.territory} />
              <Row label="Особые условия" value={preview.rental.conditions} />
            </dl>
          </section>

          <section>
            <h3 className="font-serif text-base font-bold">4. Выдача и водители</h3>
            <dl className="mt-2">
              <Row
                label="Одометр"
                value={
                  preview.handover.startMileageKm === null
                    ? 'Не заполнено'
                    : `${preview.handover.startMileageKm.toLocaleString('ru-RU')} км`
                }
              />
              <Row
                label="Топливо"
                value={
                  preview.handover.startFuelPercent === null
                    ? 'Не заполнено'
                    : `${preview.handover.startFuelPercent}%`
                }
              />
              <Row
                label="Допущенные водители"
                value={
                  preview.handover.allowedDrivers.length
                    ? preview.handover.allowedDrivers.map((driver) => (
                        <span key={`${driver.fullName}-${driver.license}`} className="block">
                          {driver.fullName} · права {driver.license}
                        </span>
                      ))
                    : 'Не указаны'
                }
              />
            </dl>
          </section>
        </div>
      </section>

      {exactSource ? (
        <a
          href={exactSource}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] px-4 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface)]"
        >
          Открыть точный документ для печати
        </a>
      ) : (
        <p className="text-center text-xs text-[var(--color-text-secondary)]">
          Это живой предпросмотр. Точный файл для печати появится после сохранения договора.
        </p>
      )}
    </article>
  );
}
