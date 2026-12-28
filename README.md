# PartyBoard

A party-night board game platform for a big shared screen and phone controllers.
The first game, **Tile Kingdom**, is an original medieval tile-placement game
inspired by classic tabletop mechanics. Players join a four-character room
without accounts and play from their own browsers.


## Tile Kingdom: turn flow and match review

A turn ends automatically after claiming or skipping a meeple, or after placing a tile with no eligible feature. The server scores completed objects and advances the turn atomically. After the final tile, choose **Review match** on the results screen to explore the final board, filter scores by player, and select any award for its exact formula and highlighted features. The score history includes during-game and final awards, including ties and zero-point minority claims. Matches saved by older versions may contain points with no recorded breakdown; those remain explicitly marked as untracked. Road joins use shared continuous curves and matching edge artwork in both renderers, with distinct landmarks at terminal intersections.

## Loot & Betrayal

Original satirical dungeon card game for 2–5 players. The host chooses the game in the game picker; the room code and phone join flow are the same as Tile Kingdom. Each phone receives only its own cards; the host and rivals receive hand counts and public equipment.

- Everyone begins at level 1 with three cards. Standard mode ends at level 8; short mode at level 4.
- Prepare: equip a weapon or armor from your hand (one per slot). Open the door to reveal a monster, treasure or trap.
- Against a monster, opponents take turns deciding to play help, sabotage, or pass. Help strengthens the hero and rewards the helper with a card if the hero wins; sabotage strengthens the monster.
- The hero may play personal boosts before fighting. Greater power than the monster wins, granting a level and loot. Losing costs a level (minimum 1); retreat instead draws one card. Treasure gives two cards, traps cost one level.
- Hands are capped at seven cards; drawing beyond this discards the oldest card. The next hero draws a card. The final level must be earned in battle.
- Room timers/disconnection handling use the shared server, with automatic open/pass/fight actions. Only the authoritative Worker resolves private hands and validates moves.

The dungeon art and card names are original. This is a separate game, not a licensed digital version of a commercial board game.

## Crown & Conspiracy

A secret-role city-building game for 2–5 players: private draft, variable powers, coins and district blueprints, public cities and transparent final scoring. See [rules and verification](docs/crown-conspiracy.md).

## Island Traders

A resource and trade strategy for 2–5 players with an isometric island, private inventories, settlement building and atomic peer trading. See [rules](docs/island-traders.md).

## Seven Horizons

A simultaneous civilization card draft for 2–5 players, three eras, private choices, rotating hands, science and trade. See [rules and verification](docs/seven-horizons.md).

## In-game help and original illustrations

Use the question-mark button on the home screen, in the lobby, or during a match. All five games have a Russian/English quick guide with a goal, turn sequence, scoring example and strategic tip. Guides do not interrupt an active match or expose private information. The game shelf, Loot deck, seven court portraits and twelve civilization cards use local WebP illustrations. The cards have original vector fallbacks when artwork is unavailable. See the [art notes](previews/collection/art-prompts.md).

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
pnpm typecheck
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:production
```

For production set `VITE_API_URL` to the deployed HTTPS Worker address
(the frontend converts it to WSS when opening sockets). Keep local development
and test settings separate.

The multiplayer suite uses Chromium with separate phone-controller contexts and
the local Worker. It exercises room isolation, reconnection, recovery after a
failed game download, and full matches. The production smoke suite starts a
separate preview at `http://localhost:4173/PartyBoard/` and connects to the
local Worker on port 8787. It checks the invite URL, asset paths, phone layout,
renderer loading and the first move in every game. It writes its local build
to `apps/web/.smoke.local/` and leaves `dist/` untouched. Set
`PLAYWRIGHT_CHANNEL=msedge` to use an installed Edge browser.

## Screenshots

Open the [local gallery](previews/collection/index.html) in a browser to compare
the shared screen and phone controls for all five games, or watch the
[gameplay reel](previews/collection/demo.mp4). These are local multiplayer
sessions with emulated mobile viewports. Real devices and the public deployment
need separate verification.

![PartyBoard game shelf](previews/collection/menu.jpg)

![Shared lobby and invitation code](previews/collection/lobby.jpg)

![Isometric host board in Tile Kingdom](previews/collection/tile.jpg)

<img src="previews/collection/tile-phone.jpg" alt="Tile placement" width="270"> <img src="previews/collection/court-phone.jpg" alt="Private roles" width="270"> <img src="previews/collection/horizon-phone.jpg" alt="Simultaneous draft" width="270">

## Architecture

| Directory | Purpose |
| --- | --- |
| `apps/web` | Vite/React menus, Three.js isometric host board and PixiJS mobile board |
| `apps/server` | Cloudflare Worker and authoritative room Durable Object |
| `packages/protocol` | Shared TypeScript message definitions and runtime validation |
| `packages/core` | Reusable game/room logic |
| `packages/ui` | Reusable visual controls |
| `packages/games/tile-kingdom` | Tile definitions, placement, feature graphs and scoring |
| `packages/games/loot-betrayal` | Original dungeon card game with private hands |
| `packages/games/crown-conspiracy` | Original secret-role and city-building game |
| `packages/games/island-traders` | Island topology, finite economy and trade |
| `packages/games/seven-horizons` | Simultaneous draft and civilization scoring |
| `tests/e2e` | Multiplayer protocol and browser interaction tests |
| `tests/production` | Compiled Pages build checked against a local Worker |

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

### Shared lobby and reconnect

Host invites via room code, QR or copyable link. Seats show online/offline and ready state; host can start with all connected (readiness is advisory, not required). The selected game and precise quick/full match goal are synchronized to every phone. Reopening a room invite on a phone with its existing local session offers a direct resume button. A browser test plays a complete nine-pick Seven Horizons match with five independent phone sessions, disconnect/rejoin before starting and a reload during the match, checking private hands.
