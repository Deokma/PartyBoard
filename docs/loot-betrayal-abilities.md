# Loot & Betrayal abilities (original content)
All 168 card and artwork identifiers remain unchanged. The 33 typed ability variants consist of 11 equipment features, 10 action-card effects (including two pre-existing), 7 monster properties and 5 trap variations. Existing four roles and four encounter decisions remain. Ability text, badges, power forecasts, live loot and retreat amounts and the public log all derive from the same authoritative power and outcome functions.

## Timing
- Before a door: equip at most one item in each of six slots; passive gear bonuses update immediately. Pair and level bonuses stack per equipped card. Protection and extra treasure draw do not stack.
- During a fight: each other hero may play one assistance or sabotage card, or pass. Active hero may then play each physical boost at most once that fight, even if a deck refill returns it to hand. Conditional action modifiers evaluate the current power before card use. Strength cannot fall below 1. Guard does not stack; every other earned +1 loot or retreat bonus stacks. Taxes cannot reduce loot below 1. Double-aid pays 2 cards instead of 1 only if the active hero wins.
- Defeat normally costs a level (minimum level 1), but guard blocks that level loss. Monster defeat properties may still discard a card or weakest non-role equipment. Retreat keeps your level and pays the current retreat reward; a relentless monster pays 0 before bonuses. Victory gives one level and the current loot.
- Doors are not revealed ahead of opening. Trap effects resolve immediately using the current gear/hand size. The five trap variants are described in the log after revelation; guards apply by actual resource affected. Both player hands remain private, and logs reveal only already-played visible cards or counts of discarded/drawn cards.
- Old stored cards and fights lacking optional metadata preserve their original behavior. New room portrait choice remains cosmetic. Automated turns use actual gear delta, exact power and boost forecasts, and remain bounded.

## Deterministic balance sample
140/140 completed (10 seeds per player count and mode). Strategy used actual automatic turns, attempted aid or hex in 55% of response opportunities if a suitable card was in hand (actual 2,300 aids, 1,923 hexes, 13,257 replies), and checked private hands and all 96 physical hand cards at every action. Auto strategy retreats instead of taking known losing fights; loss effects are covered by explicit deterministic tests.

| Mode | Seats | Turns min/median/max | Actions min/median/max |
|---|---:|---|---|
| Short | 2 | 5/10.5/16 | 20/36/45 |
| Short | 3 | 9/16/22 | 47/60.5/81 |
| Short | 4 | 13/19/24 | 52/79.5/97 |
| Short | 5 | 13/17/24 | 75/92/120 |
| Short | 6 | 16/20.5/28 | 109/132.5/171 |
| Short | 7 | 16/25/35 | 97/154/209 |
| Short | 8 | 18/27/41 | 128/199/247 |
| Standard | 2 | 15/24.5/31 | 55/77.5/79 |
| Standard | 3 | 24/38.5/45 | 85/134/151 |
| Standard | 4 | 33/44.5/55 | 127/181/223 |
| Standard | 5 | 35/45.5/57 | 175/223/260 |
| Standard | 6 | 45/61.5/67 | 258/323.5/348 |
| Standard | 7 | 47/71/95 | 291/419/531 |
| Standard | 8 | 58/72/94 | 369/468/591 |

## Voluntary equipment trading
A player may offer one exchange during their preparation step, before opening the door. Both items must be publicly equipped in the same slot (weapon, armor, head, footwear or charm); a role cannot be traded. The recipient sees both card images, special effects and the resulting change in each hero’s power, then accepts or declines. The proposer can cancel. Only one valid offer can be active; accepting swaps the two physical cards simultaneously, does not alter hands or advance the turn, and clears the offer permanently. Opening a door, changing the offered equipped item or changing the turn expires the request. Reconnect restores a still-valid offer. The game never waits for a reply or prolongs a turn.