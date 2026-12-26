# Tile Kingdom rules

Tile Kingdom is a 2–5 player medieval tile-placement game with original art and
a configurable, 72-tile standard deck. Each player has seven followers.

## Turn

1. Draw the next tile from the shuffled deck.
2. Rotate it by quarter turns and choose an empty orthogonally adjacent position.
   All touching tile edges must be of the same terrain type.
3. Confirm placement. Optionally add one available follower to an eligible
   feature on the newly placed tile. The connected road, city, field or monastery
   may not already have a follower.
4. Score completed features and return their followers (field followers remain).
5. Pass the turn clockwise. An unplaceable tile is handled by the engine;
   the next playable tile is selected without requiring impossible moves.
6. When the remaining deck is exhausted, score unfinished features and fields.

Different terrain regions on the same tile can be disconnected, and fields on
opposite sides of a road are distinct. Later placements can connect formerly
separate occupied regions. Each owner with the greatest number of followers on
a region receives its full score (ties are not divided).

| Feature | Finished during play | Incomplete during final scoring |
| --- | --- | --- |
| Road | 1 point per tile | 1 point per tile |
| City | 2 points per tile + 2 per shield | 1 point per tile + 1 per shield |
| Monastery | 9 points with all eight adjacent cells occupied | 1 + number of occupied adjacent cells |
| Field | Not scored during play | 3 points per distinct completed adjacent city |

## Party options

Short matches use a reduced tile deck. The host can optionally enable timed
turns and placement assistance. The authoritative engine still validates all
placements and scoring. Party settings must not change the standard rules when
disabled.

## Assets

Tile illustrations are original or authored from original geometric shapes
and SVG/vector graphics. No official Carcassonne logo, scans, game assets,
packaging or fonts are used. See repository asset notes for any additional
third-party materials.
