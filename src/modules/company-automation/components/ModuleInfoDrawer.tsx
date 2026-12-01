'use client';

import { Drawer } from '@/shared/ui';

import type { CompanyModuleCardData } from '../types';

export function ModuleInfoDrawer({
  item,
  open,
  onOpenChange,
}: {
  item: CompanyModuleCardData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!item) return null;

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={`О модуле ${item.title}`}
      description={item.description}
      className="overflow-y-auto"
    >
      <div className="grid gap-5">
        <section aria-labelledby={`module-capabilities-${item.key}`}>
          <h3 id={`module-capabilities-${item.key}`} className="text-sm font-semibold">
            Возможности
          </h3>
          <ul className="mt-2 grid gap-2 text-sm text-[var(--color-text-secondary)]">
            {item.capabilities.map((capability) => (
              <li key={capability} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--color-primary)]" />
                <span>{capability}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby={`module-changelog-${item.key}`}>
          <h3 id={`module-changelog-${item.key}`} className="text-sm font-semibold">
            Что нового · {item.version}
          </h3>
          <ul className="mt-2 grid gap-2 text-sm text-[var(--color-text-secondary)]">
            {item.changelog.map((change) => (
              <li key={change} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--color-primary)]" />
                <span>{change}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-text-secondary)]">
          <p>Версия {item.version}</p>
          <p className="mt-1">
            Разработчик: <strong className="text-[var(--color-text)]">{item.author}</strong>
          </p>
        </div>
      </div>
    </Drawer>
  );
}
