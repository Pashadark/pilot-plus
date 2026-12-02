'use client';

import { useMemo, useState } from 'react';
import { FiSearch } from 'react-icons/fi';

type Region = { code: string; name: string };

export function TerritoryRegionPicker({
  regions,
  selectedCodes,
  onChange,
}: {
  regions: readonly Region[];
  selectedCodes: readonly string[];
  onChange(codes: string[], names: string[]): void;
}) {
  const [query, setQuery] = useState('');
  const selected = useMemo(
    () => regions.filter((region) => selectedCodes.includes(region.code)),
    [regions, selectedCodes],
  );
  const results = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('ru-RU');
    return regions
      .filter((region) =>
        normalized ? region.name.toLocaleLowerCase('ru-RU').includes(normalized) : true,
      )
      .slice(0, 40);
  }, [query, regions]);

  function toggle(region: Region) {
    const codes = selectedCodes.includes(region.code)
      ? selectedCodes.filter((code) => code !== region.code)
      : [...selectedCodes, region.code];
    onChange(
      [...codes],
      regions.filter((item) => codes.includes(item.code)).map((item) => item.name),
    );
  }

  return (
    <fieldset className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-elevated)] p-4">
      <legend className="px-1 text-sm font-semibold">Территория эксплуатации</legend>
      <p className="text-xs text-[var(--color-text-secondary)]">
        Найдите регион и отметьте его — выбранные территории попадут в договор и геозону.
      </p>
      <label className="relative min-w-0">
        <span className="sr-only">Поиск региона</span>
        <FiSearch
          aria-hidden
          className="absolute top-3.5 left-3 text-[var(--color-text-tertiary)]"
        />
        <input
          aria-label="Поиск региона"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Начните вводить название"
          className="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] pr-3 pl-10 text-sm"
        />
      </label>
      <p className="min-h-5 text-xs font-medium text-[var(--color-text-secondary)]">
        {selected.length
          ? `Выбрано: ${selected.map((region) => region.name).join(', ')}`
          : 'Ничего не выбрано'}
      </p>
      <div className="grid max-h-52 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
        {results.map((region) => (
          <label
            key={region.code}
            className="flex min-h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-sm"
          >
            <input
              type="checkbox"
              checked={selectedCodes.includes(region.code)}
              onChange={() => toggle(region)}
              className="size-4 shrink-0 accent-[var(--color-primary)]"
            />
            <span className="min-w-0 truncate">{region.name}</span>
          </label>
        ))}
        {!results.length ? (
          <p className="rounded-[var(--radius-sm)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-text-secondary)] sm:col-span-2">
            Регион не найден.
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
