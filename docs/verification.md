# Local verification — 2026-12-26

- Vitest: 26/26 passed, including repeated complete 72-tile matches and protocol validation.
- TypeScript + Worker dry-run + Vite production build: passed.
- Playwright/Edge: 3/3 E2E cases passed. Host plus two independent emulated phone contexts: lobby, legal placement, skip follower, next turn, reload/reconnection (15.8 s test). Protocol: isolated rooms, rejected invalid/unauthorized/concurrent actions, duplicate protection, hidden data and reconnection (3.5 s). Complete standard game through actual local Worker WebSockets reached FINISHED with remaining=0 in about 1.3 min.
- Actual screenshots in docs/screenshots. These are local results, not public deployment evidence.
- Cloudflare-account login, public deployment, cross-network devices, production hibernation behavior and billing usage are not verified. Deployment is intentionally postponed.
