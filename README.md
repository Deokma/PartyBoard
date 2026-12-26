# PartyBoard

A party-night board game platform for a big shared screen and phone controllers.
The first game, **Tile Kingdom**, is an original medieval tile-placement game
inspired by classic tabletop mechanics. Players join a four-character room
without accounts and play from their own browsers.

## Run locally

Requirements: Node.js 22+, pnpm 10.25.0, and a browser. Use the same Node/pnpm
versions as CI to reproduce builds.

```sh
# If pnpm is not installed yet:
npm install -g pnpm@10.25.0
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:5173`. Create a host room and enter its code from two
separate browser contexts. Local development uses a real Wrangler Worker and
Durable Object storage at `http://localhost:8787`; it does not emulate the
server in React. Another physical device needs access to both development
servers, or use the deployed version below.

```sh
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

For production set `VITE_API_URL` to the deployed HTTPS Worker address
(the frontend converts it to WSS when opening sockets). Keep local development
and test settings separate.

The automated multiplayer suite uses Chromium with separate phone-controller
contexts and the actual local backend. Tests exercise room isolation, host
authorization, reconnection, and completion of an automatically played match.
Playwright test attachments contain screenshots and a local timing report;
screenshots are not proof of deployed gameplay.

## Screenshots

Actual local multiplayer test of the isometric desktop tabletop and two streamlined phone controllers.

![PartyBoard landing screen](docs/screenshots/host-home.jpg)

![Host lobby with two test players](docs/screenshots/host-lobby.jpg)

![Isometric host board with textured terrain and miniature scenery after eight turns](docs/screenshots/host-board.jpg)

![Phone controller during the active turn](docs/screenshots/phone-active-turn.jpg)

![Phone meeple placement](docs/screenshots/phone-meeple.jpg)

## Architecture

| Directory | Purpose |
| --- | --- |
| `apps/web` | Vite/React menus, Three.js isometric host board and PixiJS mobile board |
| `apps/server` | Cloudflare Worker and authoritative room Durable Object |
| `packages/protocol` | Shared TypeScript message definitions and runtime validation |
| `packages/core` | Reusable game/room logic |
| `packages/ui` | Reusable visual controls |
| `packages/games/tile-kingdom` | Tile definitions, placement, feature graphs and scoring |
| `tests/e2e` | Multiplayer protocol and browser interaction tests |

A room's code maps to a dedicated Durable Object. Secure room sessions identify
the host and players separately. The backend accepts only legal, current-turn
actions, persists game state, and publishes versioned public snapshots over
WebSockets. Three.js, PixiJS and React only render state and submit requested actions.

The desktop tabletop uses an orthographic Three.js camera and instanced miniature geometry. Drag to pan, Shift-drag or use the right mouse button to orbit, use the mouse wheel or zoom controls, and choose Fit Board to reset the view. If the 3D renderer cannot initialize, the desktop falls back to the flat board. Mobile controllers retain the compact interactive 2D board.

The original grass, road, roof and stone WebP textures are included in the repository. To regenerate them locally with Pillow and NumPy installed, run `python apps/web/scripts/generate-terrain.py`; no network or asset download is required.

## Hosting

Deploy the Worker (SQLite Durable Objects) using Wrangler, then set the
`VITE_API_URL` repository variable and enable GitHub Pages using Actions.
The frontend uses hash routes and the `/PartyBoard/` base. Both
production transports must use TLS. No paid plan is needed for ordinary
small-scale play within the verified Cloudflare Free allowances.

See [deployment guide and quotas](docs/hosting.md) for precise
configuration, workflow secrets, and real-device verification steps. Production
deployment must be explicitly verified before sharing a live URL. A local
successful build does not prove that the private Cloudflare account is set up.

## Languages

The interface is intended for Russian and English. The language setting affects
navigation and labels, not scoring or protocol behavior.

## Adding another game

Keep reusable session management, authentication, synchronization and UI in the
platform. Create a game module under `packages/games` with typed state/actions,
action validation, deterministic scoring, a safe public-state projection, and a
board/controller view. Register its ID and settings in the room game selection
and add unit tests for invalid actions, scoring, and a complete match. Do not
duplicate the room transport.

## Further reading

- [Protocol v1](docs/protocol.md)
- [Tile Kingdom rules](docs/tile-kingdom.md)
- [Deployment and free-tier operations](docs/hosting.md)

## Assets and limitations

Game art and visual design are original; no official commercial board game
assets are required. Dependency licenses are those of their respective authors.
Game-server credentials must never be embedded in the frontend.

Check the test results and deployment checklist before treating any platform,
browser or production configuration as supported. Cloudflare account access,
internet play across networks, actual quota consumption and long-duration
mobile reconnect behavior are distinct from local automated verification.
