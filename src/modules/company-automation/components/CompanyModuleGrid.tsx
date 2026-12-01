'use client';

import { useState } from 'react';

import type { CompanyModuleCardData, CompanyModuleKey, ModuleRatingData } from '../types';
import { setCompanyModuleAction } from '../server/actions';
import { CompanyModuleCard } from './CompanyModuleCard';
import { DiadocSettingsDrawer } from './DiadocSettingsDrawer';
import { ModuleInfoDrawer } from './ModuleInfoDrawer';
import { ModuleSettingsDrawer } from './ModuleSettingsDrawer';

export function CompanyModuleGrid({ initialItems }: { initialItems: CompanyModuleCardData[] }) {
  const [items, setItems] = useState(initialItems);
  const [pendingKey, setPendingKey] = useState<CompanyModuleKey | null>(null);
  const [errors, setErrors] = useState<Partial<Record<CompanyModuleKey, string>>>({});
  const [settingsModuleKey, setSettingsModuleKey] = useState<CompanyModuleKey | null>(null);
  const [infoModuleKey, setInfoModuleKey] = useState<CompanyModuleKey | null>(null);

  const infoModule = items.find((item) => item.key === infoModuleKey) ?? null;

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
    <>
      <div
        data-testid="company-module-grid"
        className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-2"
      >
        {items.map((item) => (
          <CompanyModuleCard
            key={item.key}
            item={item}
            pending={pendingKey === item.key}
            error={errors[item.key]}
            onToggle={toggle}
            onOpenInfo={(candidate) => setInfoModuleKey(candidate.key)}
            onOpenSettings={(candidate) => setSettingsModuleKey(candidate.key)}
            onRatingSaved={(candidate, rating: ModuleRatingData) => {
              setItems((current) =>
                current.map((moduleItem) =>
                  moduleItem.key === candidate.key ? { ...moduleItem, rating } : moduleItem,
                ),
              );
            }}
          />
        ))}
      </div>
      <ModuleInfoDrawer
        item={infoModule}
        open={infoModule !== null}
        onOpenChange={(open) => {
          if (!open) setInfoModuleKey(null);
        }}
      />
      <DiadocSettingsDrawer
        open={settingsModuleKey === 'DIADOC'}
        onOpenChange={(open) => {
          if (!open) setSettingsModuleKey(null);
        }}
        onSaved={() => {
          setItems((current) =>
            current.map((item) =>
              item.key === 'DIADOC'
                ? { ...item, enabled: true, status: 'ENABLED', canToggle: true, error: null }
                : item,
            ),
          );
        }}
      />
      <ModuleSettingsDrawer
        key={settingsModuleKey ?? 'closed'}
        moduleKey={settingsModuleKey === 'DIADOC' ? null : settingsModuleKey}
        open={settingsModuleKey !== null && settingsModuleKey !== 'DIADOC'}
        onOpenChange={(open) => {
          if (!open) setSettingsModuleKey(null);
        }}
      />
    </>
  );
}
