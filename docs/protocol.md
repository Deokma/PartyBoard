# PartyBoard protocol v1

The transport is JSON HTTP for room/session creation and a WebSocket for game
events. The public frontend stores only its own session credential. All game
rules are decided by the room backend, not by the TV or controllers.

## HTTP

| Request | Body | Success |
| --- | --- | --- |
| `POST /api/rooms` | `{"language":"en"}` (optional) | `{code,token,role:"host",id}` |
| `POST /api/rooms/ABCD/join` | `{"nickname":"Anna","color":"red"}` | `{code,token,role:"player",id}` |
| `GET /api/rooms/ABCD/ws` | WebSocket Upgrade | authenticated channel after AUTH |

Room codes locate rooms; they intentionally do not authenticate hosts. Never
include session credentials in invitation links or URLs. A frontend reconnects
by opening another WebSocket and authenticating with its existing token.

## WebSocket

All messages contain `v:1`. The client first sends:

```json
{"v":1,"type":"AUTH","token":"session-token"}
```

The room replies and subsequently broadcasts an authoritative state:

```json
{"v":1,"type":"STATE","state":{"code":"ABCD","status":"LOBBY","revision":4,"players":[],"settings":{"short":false,"timerSeconds":0,"assistance":true},"game":null,"paused":false,"deadline":null}}
```

A client submits an action with a unique ID and the last observed revision.

```json
{"v":1,"type":"ACTION","id":"a-client-generated-unique-id","revision":4,"action":{"type":"READY","ready":true}}
```

Use a UUID for each intentional action. A retry of the same intent uses its
original ID; do not generate a fresh action ID just to repeat an uncertain
request. The server validates current phase, identity and revision and publishes
new state if accepted. Rejected actions produce an ERROR message with a reason,
and, where available, the action ID:

```json
{"v":1,"type":"ERROR","id":"a-client-generated-unique-id","message":"Action rejected"}
```

| Action | Role | Payload |
| --- | --- | --- |
| START_GAME | Host | no payload |
| PAUSE / RESUME / RESET | Host | no payload |
| KICK | Host | target player |
| SETTINGS | Host | game settings |
| READY | Player | ready flag |
| PLACE_TILE | Current player | x, y, rotation (integer 0–3 quarter-turns clockwise) |
| PLACE_MEEPLE | Current player | featureId on last tile |
| SKIP_MEEPLE / END_TURN | Current player | no payload |
| LEAVE | Player | no payload |
| REQUEST_STATE | Authenticated role | no payload |

The exact input types and runtime validation in the shared protocol/server are
the source of truth. Never attempt to create, mutate or score a board directly
from the UI.

## Game state projection

A public game snapshot includes the placed tile definitions and rotations,
players' scores and available followers, current player, phase, current tile,
remaining deck count, legal moves, eligible follower features, last placed
coordinates and visible followers. The hidden draw pile, authentication data and
server-private records must not leak into snapshots.

The public revision is monotonic. On reconnection, clients replace local state
with the authoritative snapshot rather than replaying optimistic actions.

## State transitions

Room: LOBBY → IN_GAME → FINISHED, with host-controlled reset and eventual
automatic expiry. Game subphases: tile → follower → end-turn → next tile,
until the deck is exhausted. A paused room refuses gameplay until resumed.
A turn deadline is a server timestamp (Unix ms), not a client countdown authority.
