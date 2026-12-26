# Local verification — 2026-12-26

- Vitest: 26/26 passed, including repeated complete 72-tile matches and protocol validation.
- TypeScript + Worker dry-run + Vite production build: passed.
- Playwright/Edge: 3/3 E2E cases passed. Host plus two independent emulated phone contexts: lobby, legal placement, skip follower, next turn, reload/reconnection (15.8 s test). Protocol: isolated rooms, rejected invalid/unauthorized/concurrent actions, duplicate protection, hidden data and reconnection (3.5 s). Complete standard game through actual local Worker WebSockets reached FINISHED with remaining=0 in about 1.3 min.
- Actual screenshots in docs/screenshots. These are local results, not public deployment evidence.
- Cloudflare-account login, public deployment, cross-network devices, production hibernation behavior and billing usage are not verified. Deployment is intentionally postponed.

## Visual refresh

- 26/26 unit and protocol tests passed again; production web build passed.
- Local E2E: 1280×720 host, two 390×844 mobile contexts, rotation, four placements, one meeple committed, skip, map expand/collapse, reconnect. 23.6 seconds (test).
- Screenshots are from the actual local integrated multiplayer test.
- The initial online release was verified with browser room creation, player join, readiness and room close. Backend and hosting settings are unchanged during this refresh.

## Isometric tabletop refresh

- Local Playwright/Edge E2E: passed in 34.0 seconds (37.5 seconds including runner overhead).
- Real Three.js host renderer at 1280×720: 1021×568 px canvas, 9 tiles after 8 played turns, 1,374 miniature instances. All four original terrain texture images loaded and decoded. Camera orbit by 45°, zoom, pointer-drag pan and fit reset verified.
- Two independent 390×844 mobile controller contexts, with 362×256 px active-turn map. Placement arrow/rotation, actual tile and figure placement, skip and next turn, hidden/expanded waiting map and active-page reconnect passed. A 320×680 viewport also had no horizontal overflow and primary controls remained reachable.
- No uncaught browser JavaScript errors observed. Updated README screenshots are from this actual local match. This does not claim public deployment or frame-rate performance on other devices.
