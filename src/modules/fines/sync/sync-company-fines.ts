const MAX_PAGES = 200;

interface ProviderPage<T> {
  current: number;
  last: number;
  items: readonly T[];
}

interface SyncDependencies<Car, NormalizedCar, Fine, NormalizedFine> {
  listCars(page: number): Promise<ProviderPage<Car>>;
  listFines(page: number): Promise<ProviderPage<Fine>>;
  listPaidFines(page: number): Promise<ProviderPage<Fine>>;
  normalizeCar(car: Car): NormalizedCar & { externalId: string };
  normalizeFine(fine: Fine): NormalizedFine & {
    externalId: string;
    providerVehicleId: string | null;
    offenseAt: Date;
  };
  upsertLink(
    companyId: string,
    car: NormalizedCar & { externalId: string },
  ): Promise<{ vehicleId: string | null }>;
  upsertFine(
    companyId: string,
    fine: NormalizedFine & {
      externalId: string;
      providerVehicleId: string | null;
      offenseAt: Date;
    },
    vehicleId: string | null,
  ): Promise<{ created: boolean }>;
  reconcileMissing(companyId: string, seenExternalIds: readonly string[]): Promise<void>;
}

async function forEachPage<T>(
  load: (page: number) => Promise<ProviderPage<T>>,
  visit: (item: T) => Promise<void>,
): Promise<void> {
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await load(page);
    for (const item of result.items) await visit(item);
    if (result.items.length === 0 || page >= result.last) return;
  }
  throw new Error('Driver Helper превысил безопасный лимит страниц.');
}

export async function syncCompanyFinesWithDependencies<Car, NormalizedCar, Fine, NormalizedFine>(
  companyId: string,
  dependencies: SyncDependencies<Car, NormalizedCar, Fine, NormalizedFine>,
) {
  const vehicleByExternalId = new Map<string, string | null>();
  await forEachPage(dependencies.listCars, async (providerCar) => {
    const car = dependencies.normalizeCar(providerCar);
    const link = await dependencies.upsertLink(companyId, car);
    vehicleByExternalId.set(car.externalId, link.vehicleId);
  });

  let created = 0;
  let updated = 0;
  let unmatched = 0;
  let skipped = 0;
  const seenExternalIds = new Set<string>();
  const persistedExternalIds = new Set<string>();
  const unpaidExternalIds: string[] = [];
  const paidExternalIds: string[] = [];
  const unpaidOrder = new Set<string>();
  const paidOrder = new Set<string>();

  async function persistFine(fine: ReturnType<typeof dependencies.normalizeFine>) {
    if (persistedExternalIds.has(fine.externalId)) return;
    persistedExternalIds.add(fine.externalId);
    if (!(fine.offenseAt instanceof Date) || !Number.isFinite(fine.offenseAt.getTime())) {
      skipped += 1;
      return;
    }
    const vehicleId = fine.providerVehicleId
      ? (vehicleByExternalId.get(fine.providerVehicleId) ?? null)
      : null;
    if (!vehicleId) unmatched += 1;
    const result = await dependencies.upsertFine(companyId, fine, vehicleId);
    if (result.created) created += 1;
    else updated += 1;
  }

  // Paid records override unpaid records with the same provider id. Read them first so
  // only one normalized record is retained at a time instead of buffering every page.
  await forEachPage(dependencies.listPaidFines, async (providerFine) => {
    const fine = dependencies.normalizeFine(providerFine);
    seenExternalIds.add(fine.externalId);
    if (!paidOrder.has(fine.externalId)) {
      paidOrder.add(fine.externalId);
      paidExternalIds.push(fine.externalId);
    }
    await persistFine(fine);
  });
  await forEachPage(dependencies.listFines, async (providerFine) => {
    const fine = dependencies.normalizeFine(providerFine);
    seenExternalIds.add(fine.externalId);
    if (!unpaidOrder.has(fine.externalId)) {
      unpaidOrder.add(fine.externalId);
      unpaidExternalIds.push(fine.externalId);
    }
    await persistFine(fine);
  });

  if (skipped === 0) {
    await dependencies.reconcileMissing(companyId, [
      ...unpaidExternalIds,
      ...paidExternalIds.filter((externalId) => !unpaidOrder.has(externalId)),
    ]);
  }

  return {
    ok: true as const,
    received: seenExternalIds.size,
    created,
    updated,
    unmatched,
    ...(skipped ? { skipped } : {}),
  };
}
