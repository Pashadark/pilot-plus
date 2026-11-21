import styles from '@/modules/online-map/components/OnlineFleetMap.module.css';
import { AppShell } from '@/shared/components/app-shell/AppShell';
import { Skeleton } from '@/shared/ui';

const FILTER_WIDTHS = ['w-14', 'w-24', 'w-16', 'w-20'] as const;

export default function OnlineMapLoading() {
  return (
    <AppShell breadcrumbs={[{ label: 'СУПА ПРО', href: '/' }, { label: 'Онлайн-карта' }]}>
      <main
        className={`${styles.mapLoadingPattern} @container relative -m-4 h-[calc(100dvh-var(--header-height))] min-h-0 overflow-hidden lg:-m-5`}
        aria-label="Загрузка онлайн-карты"
      >
        <Skeleton className="absolute bottom-3 left-3 z-20 h-11 w-32 rounded-full shadow-[var(--shadow-floating)] @min-[48rem]:hidden" />

        <aside
          aria-label="Загрузка списка автомобилей"
          className="absolute top-4 bottom-4 left-4 z-30 hidden min-h-0 flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-floating)] @min-[48rem]:flex @min-[48rem]:w-[22.5rem]"
        >
          <header className="border-b border-[var(--color-border)] p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="grid gap-2">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="size-11 rounded-[var(--radius-md)]" />
            </div>

            <Skeleton className="h-11 w-full rounded-[var(--radius-md)]" />
            <div className="mt-3 flex gap-2 overflow-hidden">
              {FILTER_WIDTHS.map((width) => (
                <Skeleton key={width} className={`h-9 shrink-0 rounded-full ${width}`} />
              ))}
            </div>
          </header>

          <div className="grid min-h-0 flex-1 content-start gap-2 overflow-hidden p-2">
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3 w-44" />
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-20 rounded-md" />
                  <Skeleton className="h-6 w-24 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </AppShell>
  );
}
