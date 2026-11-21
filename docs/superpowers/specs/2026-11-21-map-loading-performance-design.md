# Map Loading Performance Design

## Problem

The online map currently has two visible loading stages that do not match the final layout. The route skeleton renders controls, a selected-vehicle panel, and a playback dock before a vehicle is selected; after hydration it is replaced by a different dotted backdrop while the MapLibre chunk loads. In production, the MapLibre JavaScript chunk is about 1 MB and Nginx sends it without compression. A cold connection to the external map style host can also take about ten seconds, matching the current primary-style timeout and extending the wait to as much as twenty seconds after fallback.

## Scope

- Compress JavaScript, CSS, JSON, GeoJSON, and SVG responses at the Supa Pro Nginx edge.
- Make the route loading state match the actual initial online-map workspace: map backdrop plus the fleet rail, without a selected-vehicle panel or playback controls.
- Warm the external map hosts before MapLibre starts loading.
- Bound primary-style and fallback waits separately so a failed external style cannot hold the interface for twenty seconds.
- Preserve the current map provider, vehicle markers, tracks, event layers, regional geofences, live updates, and vehicle-selection behavior.

## Design

### Edge delivery

The existing `deploy/supapro-nginx-site.conf` remains the deployment source of truth. The HTTPS server enables gzip for the text-based asset MIME types served through the reverse proxy. Existing asset rewriting, release-version query injection, and upstream switching remain unchanged.

### Stable loading UI

The route-level loading component reuses the same `mapLoadingPattern` CSS class as the dynamically imported map canvas. On desktop it shows a left fleet-rail skeleton with the same placement and width as the real rail. On mobile it shows only the compact fleet button placeholder. It must not invent a selected vehicle, right details panel, or playback dock.

### External map startup

The map route emits React resource hints for the primary OpenFreeMap host and the OpenStreetMap fallback host. MapLibre still owns style and tile loading. The primary style receives a four-second startup budget; if it is still unavailable, the existing fallback style is applied and receives a separate six-second budget. Successful loads cancel both timers.

## Safety and rollback

- No database, telematics, track, event, or geofence code changes.
- Nginx configuration is syntax-checked before reload.
- The application release is built and health-checked before traffic is switched.
- The previous application slot and previous Nginx configuration remain available for rollback.

## Verification

- Focused Vitest coverage for deployment compression, route skeleton geometry, resource hints, and bounded map timeouts.
- TypeScript typecheck and production build.
- Production health checks for the site and GPS APIs.
- Production response-header check confirming `Content-Encoding` for the MapLibre chunk.

