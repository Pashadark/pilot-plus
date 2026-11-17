'use client';

import { useState } from 'react';

import type { CompanyModuleCardData, CompanyModuleKey } from '../types';
import { setCompanyModuleAction } from '../server/actions';
import { CompanyModuleCard } from './CompanyModuleCard';

export function CompanyModuleGrid({ initialItems }: { initialItems: CompanyModuleCardData[] }) {
  const [items, setItems] = useState(initialItems);
  const [pendingKey, setPendingKey] = useState<CompanyModuleKey | null>(null);
  const [errors, setErrors] = useState<Partial<Record<CompanyModuleKey, string>>>({});

  async function toggle(item: CompanyModuleCardData) {
    if (pendingKey) return;
    setPendingKey(item.key);
    setErrors((current) => ({ ...current, [item.key]: undefined }));

    const result = await setCompanyModuleAction({ key: item.key, enabled: !item.enabled });
    if (!result.ok) {
      setErrors((current) => ({ ...current, [item.key]: result.message }));
      setPendingKey(null);
      return;
    }

    setItems((current) =>
      current.map((candidate) =>
        candidate.key === item.key
          ? {
              ...candidate,
              enabled: result.enabled,
              status: result.enabled ? 'ENABLED' : 'DISABLED',
              error: null,
            }
          : candidate,
      ),
    );
    setPendingKey(null);
  }

  return (
    <div
      data-testid="company-module-grid"
      className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3"
    >
      {items.map((item) => (
        <CompanyModuleCard
          key={item.key}
          item={item}
          pending={pendingKey === item.key}
          error={errors[item.key]}
          onToggle={toggle}
        />
      ))}
    </div>
  );
}
