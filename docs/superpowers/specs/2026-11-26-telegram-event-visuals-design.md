# Telegram event visuals — design

Date: 2026-11-26  
Status: proposed after owner selected visual direction 6  
Product: Supa Pro — система управления парком автомобилей

## Goal

Add a large event-specific illustration to every notification that the staff bot sends to the bound Telegram work group. Preserve the current message text, HTML formatting, action buttons, routing, idempotency, and notification fallback behavior.

The selected visual direction is **graphite tactile isometric miniatures**: compact physical scenes on a matte platform, warm ivory vehicles and objects, soft studio shadows, and one restrained semantic accent.

## Asset rules

- Exact canvas: `1280 × 427 px` (approximately 3:1).
- Raster format: optimized sRGB PNG.
- No embedded text, numbers, product names, watermarks, or fabricated logos.
- No recognizable vehicle-manufacturer styling.
- No Supa Pro mark unless the approved production asset is deliberately added unchanged in a later revision.
- Main subject stays inside a central safe zone so Telegram crops do not remove the event meaning.
- Background is matte graphite; the platform and lighting remain consistent across the set.
- Semantic accents:
  - red/coral — danger or breach;
  - amber — warning or pending action;
  - mint/green — success or return to normal;
  - cool blue — informational or braking/technical state;
  - warm ivory — neutral vehicle and physical objects.

## Visual catalogue

The catalogue intentionally reuses an illustration only when the underlying event is the same and only its severity or audience changes.

| Visual key | Event represented | Current group notification sources |
| --- | --- | --- |
| `gps-signal-lost` | Vehicle and detached GPS signal module | `RENTED_GPS_WARNING`, `RENTED_GPS_CRITICAL`, `RENTED_GPS_THEFT_RISK`, `FREE_GPS_TRACKER_PROBLEM` |
| `return-soon` | Car approaching a clock/check-in gate | `RETURN_SOON`, `RENTAL_RETURN_STAFF` |
| `return-overdue` | Car beyond a red clock deadline | `RETURN_OVERDUE` |
| `geofence-approach` | Car approaching a translucent boundary wall | `REGIONAL_GEOFENCE_APPROACH` |
| `geofence-exit` | Car crossing out through a broken boundary | `GEOFENCE_EXIT`, `REGIONAL_GEOFENCE_EXIT` |
| `geofence-return` | Car re-entering a green boundary | `REGIONAL_GEOFENCE_RETURN` |
| `speeding` | Car on a rising road with a gauge in the danger zone | `SPEEDING` |
| `harsh-acceleration` | Car launching up a steep acceleration ramp | `HARSH_ACCELERATION` |
| `harsh-braking` | Car stopping against compressed blue braking blocks | `HARSH_BRAKING` |
| `new-fine` | Car beside a stamped notice and red alert marker | `NEW_FINE` |
| `low-fuel` | Car beside an almost empty physical fuel gauge | `LOW_FUEL` |
| `border-approach` | Car approaching a guarded national boundary line | `BORDER_APPROACH` |
| `fuel-station` | Car entering a compact fuel-pump island | `FUEL_STATION_VISIT` |
| `impound` | Car behind a barrier with a tow hook | `IMPOUND_LOT_ENTRY` |
| `service-center` | Car lifted on a workshop platform with tools | `SERVICE_CENTER_ARRIVAL` |
| `rental-started` | Key moving from a contract block to a vehicle | `RENTAL_LIFECYCLE/HANDOVER` |
| `rental-finished` | Vehicle returning the key at a finish/check-in gate | `RENTAL_LIFECYCLE/RETURN` |
| `rental-extended` | Calendar road extending in front of a vehicle | `RENTAL_LIFECYCLE/EXTENSION` |
| `deposit-returned` | Deposit coin moving back from contract to client | `DEPOSIT_RETURNED` |
| `lease-payment` | Calendar, vehicle, and payment coin | `LEASE_TO_OWN_PAYMENT_STAFF` |
| `weekly-inspection` | Vehicle on an inspection platform with checklist | `LEASE_TO_OWN_WEEKLY_INSPECTION` |
| `lead-created` | New contact card entering the operations tray | `LEAD_CREATED` |
| `lead-status-changed` | Contact card moving between workflow columns | `LEAD_STATUS_CHANGED` |
| `bot-rental-request` | Phone request flowing toward an available vehicle | `BOT_RENTAL_REQUEST_CREATED` |
| `avito-ready` | Completed dialogue blocks flowing to a manager | `AVITO_READY` |
| `avito-waiting` | Conversation bubble beside an amber clock | `AVITO_WAITING` |
| `client-support-question` | Client message bubble entering a support desk | `CLIENT_SUPPORT_REQUEST` |
| `digest-critical` | Compact command table with urgent return and availability objects | `DAILY_OPERATIONS_DIGEST/critical` |
| `digest-trackers` | Fleet of cars with GPS beacons and connectivity states | `DAILY_OPERATIONS_DIGEST/trackers` |
| `digest-totals` | Fleet miniatures arranged as a clean daily summary | `DAILY_OPERATIONS_DIGEST/totals` |
| `unpaid-fines` | Stack of unresolved notices beside fleet vehicles | `DAILY_UNPAID_FINES` |

## Delivery architecture

### Public assets

Versioned files live under:

`public/bot-events/v1/<visual-key>.png`

The production URL is:

`https://supapro.ru/bot-events/v1/<visual-key>.png`

An asset manifest is the single source of truth for keys and URLs. A repository test verifies that every manifest entry exists, is a PNG, and is exactly 1280 × 427.

### Notification payload

The server resolves the semantic event to a `visualKey` while hydrating each group notification. The final payload sent to the Python worker contains `previewUrl`, not local file paths. Client-only notifications remain unchanged in this iteration.

Resolution must be exhaustive for:

- every allowed operational-alert kind;
- every staff rental-lifecycle kind;
- all three daily digest parts;
- every other current staff-group template listed in the catalogue.

Unknown or future templates receive no preview rather than an incorrect picture.

### Telegram rendering

The worker keeps the existing `send_message` flow and attaches `LinkPreviewOptions` with:

- the explicit `previewUrl`;
- large media preferred;
- preview above the message;
- current inline keyboard preserved.

This avoids Telegram's 1024-character photo-caption limit and avoids double messages. Existing messages can continue using the normal 4096-character text limit.

If Telegram rejects the preview or media fetch, the worker retries the same message once without the preview, preserving the current text and buttons. Notification acknowledgement happens only after a successful send.

## Test and rollout

1. Unit-test the complete template/event-to-visual mapping.
2. Verify all 31 PNG assets against the manifest and exact dimensions.
3. Extend Python notification tests for large preview options and no-preview fallback.
4. Run focused TypeScript and Python notification suites, typecheck, and production build.
5. Deploy assets, server mapping, and bot worker together.
6. Verify public asset HTTP responses before enabling the new worker.
7. Send one controlled production test notification to the bound group only after owner confirmation.

## Non-goals

- No redesign of Telegram text or action buttons.
- No changes to client/private bot notifications in the first rollout.
- No animation or video media.
- No AI generation at notification-send time; all production assets are reviewed static files.
