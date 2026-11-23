# Map Vehicle Hover Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a fast compact vehicle-and-renter card when a desktop user hovers or focuses a vehicle marker, while preserving the existing click behavior.

**Architecture:** Add a presentational `VehicleMapHoverCard` and marker hover/focus callbacks. `OnlineFleetMap` owns one reusable MapLibre popup and one React root, updates them from the already loaded `OnlineMapVehicle`, and removes them on leave, selection, or map cleanup.

**Tech Stack:** Next.js 16.2.10, React 19, TypeScript, MapLibre GL, Tailwind CSS, Vitest, Testing Library.

## Global Constraints

- Use **Supa Pro** as the only product name.
- Reuse the existing `OnlineMapVehicle`; add no API or database requests.
- Keep click selection, fly-to behavior, the full selected-vehicle popup, mobile behavior, and map marker rotation unchanged.
- Use one shared hover popup for the whole map and clean up every MapLibre and React resource.
- Display `В аренде — <имя клиента>`, `В аренде`, or `Свободна` exactly as defined in the approved design.

---

### Task 1: Compact card and marker interaction contract

**Files:**
- Create: `src/modules/online-map/components/VehicleMapHoverCard.tsx`
- Modify: `src/modules/online-map/components/VehicleMapMarker.tsx`
- Modify: `src/modules/online-map/components/VehicleMapMarker.test.tsx`

**Interfaces:**
- Consumes: `OnlineMapVehicle` from `src/modules/online-map/types.ts`.
- Produces: `VehicleMapHoverCard({ vehicle }: { vehicle: OnlineMapVehicle })`.
- Produces optional `onPreview(vehicle)` and `onPreviewEnd(vehicle)` callbacks on `VehicleMapMarkerProps`.

- [ ] **Step 1: Write failing compact-card and interaction tests**

Add tests that render a rented vehicle and a free vehicle, then assert the exact status copy. Add pointer and focus interaction assertions without changing the existing Enter/click assertion:

```tsx
it('показывает в краткой карточке арендатора или статус «Свободна»', () => {
  const rented = onlineMapVehicles[0];
  render(<VehicleMapHoverCard vehicle={rented} />);
  expect(screen.getByText(rented.name)).toBeTruthy();
  expect(screen.getByText(rented.plate)).toBeTruthy();
  expect(screen.getByText(`В аренде — ${rented.currentRental?.clientName}`)).toBeTruthy();

  cleanup();
  render(<VehicleMapHoverCard vehicle={{ ...rented, currentRental: null }} />);
  expect(screen.getByText('Свободна')).toBeTruthy();
});

it('сообщает карте о наведении и фокусе, не меняя выбор по клику', () => {
  const onSelect = vi.fn();
  const onPreview = vi.fn();
  const onPreviewEnd = vi.fn();
  render(
    <VehicleMapMarker
      vehicle={onlineMapVehicles[0]}
      selected={false}
      onSelect={onSelect}
      onPreview={onPreview}
      onPreviewEnd={onPreviewEnd}
    />,
  );
  const marker = screen.getByRole('button');
  fireEvent.pointerEnter(marker);
  expect(onPreview).toHaveBeenCalledWith(onlineMapVehicles[0]);
  fireEvent.pointerLeave(marker);
  expect(onPreviewEnd).toHaveBeenCalledWith(onlineMapVehicles[0]);
  fireEvent.focus(marker);
  fireEvent.blur(marker);
  fireEvent.click(marker);
  expect(onSelect).toHaveBeenCalledWith(onlineMapVehicles[0]);
});
```

- [ ] **Step 2: Run tests and verify the missing component/callback failure**

Run: `npx vitest run src/modules/online-map/components/VehicleMapMarker.test.tsx`

Expected: FAIL because `VehicleMapHoverCard` and preview callback props do not exist.

- [ ] **Step 3: Implement the compact card and marker callbacks**

Create the presentational component with no state or data fetching:

```tsx
import type { OnlineMapVehicle } from '../types';

export function VehicleMapHoverCard({ vehicle }: { vehicle: OnlineMapVehicle }) {
  const clientName = vehicle.currentRental?.clientName.trim();
  const rentalLabel = vehicle.currentRental
    ? clientName
      ? `В аренде — ${clientName}`
      : 'В аренде'
    : 'Свободна';

  return (
    <article aria-label={`Кратко об автомобиле ${vehicle.plate}`} className="grid min-w-52 gap-1 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-elevated)] px-3 py-2 text-xs text-[var(--color-text)] shadow-[var(--shadow-floating)]">
      <strong className="truncate text-[13px]">{vehicle.name}</strong>
      <span className="font-semibold tabular-nums">{vehicle.plate}</span>
      <span className={vehicle.currentRental ? 'text-[var(--color-primary)]' : 'text-[var(--color-success)]'}>{rentalLabel}</span>
    </article>
  );
}
```

Extend `VehicleMapMarkerProps` with optional callbacks and wire them to `onPointerEnter`, `onPointerLeave`, `onFocus`, and `onBlur`. Keep `onClick={() => onSelect(vehicle)}` unchanged.

- [ ] **Step 4: Run the focused tests**

Run: `npx vitest run src/modules/online-map/components/VehicleMapMarker.test.tsx`

Expected: all tests PASS.

- [ ] **Step 5: Commit the interaction unit**

Run:

```bash
git add src/modules/online-map/components/VehicleMapHoverCard.tsx src/modules/online-map/components/VehicleMapMarker.tsx src/modules/online-map/components/VehicleMapMarker.test.tsx
git commit -m "feat(map): add vehicle hover card"
```

### Task 2: Shared MapLibre hover-popup lifecycle

**Files:**
- Modify: `src/modules/online-map/components/OnlineFleetMap.tsx`
- Modify: `src/modules/online-map/components/OnlineFleetMap.module.css`
- Modify: `src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts`

**Interfaces:**
- Consumes: `VehicleMapHoverCard` and `VehicleMapMarker` preview callbacks from Task 1.
- Produces: one `VehiclePopupResource`-shaped hover resource owned by `OnlineFleetMap`.

- [ ] **Step 1: Write failing popup lifecycle tests**

Extend the MapLibre mock to retain popup instances and their `setLngLat`, `setDOMContent`, `addTo`, and `remove` spies. Render the map, trigger pointer enter/leave on a marker button, and assert:

```tsx
fireEvent.pointerEnter(screen.getByRole('button', { name: /А 123 МР 77/ }));
expect(mapMocks.popupOptions).toContainEqual(
  expect.objectContaining({ className: 'maplibregl-popup-vehicle-hover', closeButton: false }),
);
expect(screen.getByText(/В аренде —/)).toBeTruthy();

fireEvent.pointerLeave(screen.getByRole('button', { name: /А 123 МР 77/ }));
expect(mapMocks.popupRemove).toHaveBeenCalled();
```

Add a cleanup assertion that unmounting the map removes the hover popup and unmounts its React root. Add an assertion that hovering the selected vehicle does not create the compact duplicate.

- [ ] **Step 2: Run the cleanup suite and verify failure**

Run: `npx vitest run src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts`

Expected: FAIL because no hover popup exists.

- [ ] **Step 3: Implement one reusable hover popup**

In `OnlineFleetMap.tsx`:

```tsx
const vehicleHoverPopupRef = useRef<VehiclePopupResource | null>(null);

const closeVehicleHover = () => {
  const resource = vehicleHoverPopupRef.current;
  if (!resource) return;
  resource.popup.remove();
  vehicleHoverPopupRef.current = null;
  queueMicrotask(() => resource.root.unmount());
};
```

Create a preview callback inside marker creation/update that returns immediately for `selectedVehicleIdRef.current === vehicle.id`, closes the previous hover resource, creates a `maplibregl.Popup` with class `maplibregl-popup-vehicle-hover`, renders `VehicleMapHoverCard`, positions it at the vehicle coordinates, and adds it to the current map. Pass the callbacks to every `VehicleMapMarker` render. Call `closeVehicleHover()` when selecting a vehicle and from the map effect cleanup.

Update the existing selected-id effect so selecting the currently previewed vehicle removes the compact hover card before rendering the full popup.

- [ ] **Step 4: Style the compact popup shell**

Add transparent MapLibre content and correctly colored popup tips alongside the existing vehicle popup rules:

```css
.mapShell :global(.maplibregl-popup-vehicle-hover .maplibregl-popup-content) {
  border-radius: var(--radius-md);
  background: transparent;
  box-shadow: none;
  padding: 0;
  pointer-events: none;
}

.mapShell :global(.maplibregl-popup-vehicle-hover .maplibregl-popup-tip) {
  border-color: transparent;
  filter: drop-shadow(0 1px 0 var(--color-border-strong));
}
```

Add left/right anchor tip colors matching `var(--color-elevated)`.

- [ ] **Step 5: Run map regressions and production checks**

Run:

```bash
npx vitest run src/modules/online-map/components/VehicleMapMarker.test.tsx src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts src/modules/online-map/components/OnlineFleetMapClient.test.tsx src/modules/online-map/components/OnlineMapWorkspace.test.tsx
npm run typecheck
npm run build
git diff --check
```

Expected: all tests PASS, typecheck exits 0, production build completes, and diff check prints nothing.

- [ ] **Step 6: Commit and deploy safely**

Run:

```bash
git add src/modules/online-map/components/OnlineFleetMap.tsx src/modules/online-map/components/OnlineFleetMap.module.css src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts
git commit -m "feat(map): show renter on marker hover"
```

Create an immutable release archive, build the inactive slot, require its `/login` health check to pass, switch Nginx, and verify `/map` plus process memory. Do not edit the active release in place.
