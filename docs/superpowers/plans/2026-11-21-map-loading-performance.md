# Map Loading Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Supa Pro online map start faster and replace its mismatched multi-stage skeleton with one stable loading layout.

**Architecture:** Keep the existing Next.js route, MapLibre component, map providers, tracks, and telemetry pipeline. Improve delivery at Nginx, add route-scoped connection hints, shorten the existing style fallback state machine, and make both loading stages share the final workspace geometry.

**Tech Stack:** Next.js 16, React 19 resource hints, TypeScript, Tailwind CSS, MapLibre GL JS, Vitest, Nginx.

## Global Constraints

- Preserve the existing GPS pipeline, tracks, markers, route events, regional geofences, and state transitions.
- Do not introduce a second map or tile service.
- Use the existing Supa Pro design system and approved brand copy.
- Preserve unrelated working-tree changes and stage only files in this plan.
- Implement each behavior test-first.

---

### Task 1: Compress production map assets

**Files:**
- Modify: `src/deployment-config.test.ts`
- Modify: `deploy/supapro-nginx-site.conf`

**Interfaces:**
- Consumes: the existing reverse-proxy server block and release-specific asset URLs.
- Produces: gzip-compressed JavaScript, CSS, JSON, GeoJSON, and SVG responses with `Vary: Accept-Encoding`.

- [ ] **Step 1: Write the failing deployment test**

Add assertions that the Nginx source contains `gzip_vary on`, `gzip_proxied any`, a minimum response length, and the required MIME types including `application/javascript` and `text/css`.

- [ ] **Step 2: Run the deployment test and verify it fails**

Run: `npx vitest run src/deployment-config.test.ts`

Expected: FAIL because the compression directives are absent.

- [ ] **Step 3: Add scoped gzip configuration**

Add the directives to the HTTPS `server` block without changing proxy routing, sub-filtering, or blue-green includes.

- [ ] **Step 4: Run the deployment test and verify it passes**

Run: `npx vitest run src/deployment-config.test.ts`

Expected: PASS.

### Task 2: Replace the incorrect route skeleton

**Files:**
- Modify: `src/app/(protected)/map/route-states.test.tsx`
- Modify: `src/app/(protected)/map/loading.tsx`

**Interfaces:**
- Consumes: `OnlineFleetMap.module.css` loading pattern and the existing `Skeleton` primitive.
- Produces: a stable initial workspace skeleton with a desktop fleet rail and a compact mobile fleet control.

- [ ] **Step 1: Update the route-state test to describe the real initial layout**

Assert that the loading main region uses `mapLoadingPattern`, exposes `Загрузка списка автомобилей`, preserves the `22.5rem` desktop rail width, and does not render a selected-vehicle loading panel or playback placeholder.

- [ ] **Step 2: Run the route-state test and verify it fails**

Run: `npx vitest run 'src/app/(protected)/map/route-states.test.tsx'`

Expected: FAIL against the old invented right-panel skeleton.

- [ ] **Step 3: Implement the fleet-rail skeleton**

Reuse the map backdrop class, render realistic header/search/filter/card placeholders inside the desktop rail, render a mobile fleet-button placeholder, and remove all unselected detail/playback placeholders.

- [ ] **Step 4: Run route and dynamic-loading tests**

Run: `npx vitest run 'src/app/(protected)/map/route-states.test.tsx' 'src/modules/online-map/components/OnlineFleetMapClient.test.tsx'`

Expected: PASS.

### Task 3: Warm map hosts and bound provider stalls

**Files:**
- Create: `src/modules/online-map/components/MapResourceHints.tsx`
- Create: `src/modules/online-map/components/MapResourceHints.test.tsx`
- Modify: `src/app/(protected)/map/page.tsx`
- Modify: `src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts`
- Modify: `src/modules/online-map/components/OnlineFleetMap.tsx`

**Interfaces:**
- Consumes: React DOM `preconnect` and `prefetchDNS`, OpenFreeMap primary host, OpenStreetMap fallback host, and the current `map.setStyle(getFleetMapFallbackStyle())` path.
- Produces: `MapResourceHints(): null`, `PRIMARY_MAP_LOAD_TIMEOUT_MS = 4_000`, and `FALLBACK_MAP_LOAD_TIMEOUT_MS = 6_000` behavior.

- [ ] **Step 1: Write failing tests for hints and timeout budgets**

Mock `react-dom` resource-hint functions and assert that both hosts are warmed. Add a source regression assertion that the old single ten-second timer is replaced by distinct four- and six-second budgets.

- [ ] **Step 2: Run the focused tests and verify they fail**

Run: `npx vitest run 'src/modules/online-map/components/MapResourceHints.test.tsx' 'src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts'`

Expected: FAIL because the hint component and bounded constants do not exist.

- [ ] **Step 3: Implement resource hints and bounded timers**

Call `prefetchDNS` and `preconnect` for both map hosts from the route-scoped client component. Replace the single timeout with a four-second primary timer and six-second fallback timer; clear all timers on success and cleanup.

- [ ] **Step 4: Run the focused map tests**

Run: `npx vitest run 'src/modules/online-map/components/MapResourceHints.test.tsx' 'src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts'`

Expected: PASS.

### Task 4: Regression verification and production release

**Files:**
- Verify all files from Tasks 1-3.
- Deploy using: `deploy/supapro-zero-downtime-deploy.sh`

**Interfaces:**
- Consumes: the tested application release and Nginx source configuration.
- Produces: a healthy production slot and compressed static asset responses.

- [ ] **Step 1: Run focused tests, typecheck, and build**

Run: `npx vitest run src/deployment-config.test.ts 'src/app/(protected)/map/route-states.test.tsx' 'src/modules/online-map/components/OnlineFleetMapClient.test.tsx' 'src/modules/online-map/components/MapResourceHints.test.tsx' 'src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts'`

Run: `npm run typecheck`

Run: `npm run build`

Expected: all focused tests pass, typecheck exits 0, and the production build completes.

- [ ] **Step 2: Review the scoped diff**

Run: `git diff --check`

Run: `git diff -- deploy/supapro-nginx-site.conf src/deployment-config.test.ts 'src/app/(protected)/map/loading.tsx' 'src/app/(protected)/map/route-states.test.tsx' 'src/app/(protected)/map/page.tsx' src/modules/online-map/components/MapResourceHints.tsx src/modules/online-map/components/MapResourceHints.test.tsx src/modules/online-map/components/OnlineFleetMap.tsx src/modules/online-map/components/OnlineFleetMap.cleanup.test.ts`

Expected: no whitespace errors and no unrelated files.

- [ ] **Step 3: Build and switch the inactive production slot**

Deploy the scoped commit through the existing zero-downtime release workflow. Do not overwrite unrelated local working-tree files.

- [ ] **Step 4: Install and validate the Nginx source configuration**

Back up the active site configuration, install the tested file, run `nginx -t`, and reload Nginx only after syntax validation succeeds.

- [ ] **Step 5: Verify production behavior**

Check `https://supapro.ru/api/health`, the map page response, GPS health endpoints, and a release-specific MapLibre chunk with `Accept-Encoding: gzip`. Expect healthy responses and `Content-Encoding: gzip` or `br` for the JavaScript asset.

