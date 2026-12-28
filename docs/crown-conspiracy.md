# Crown & Conspiracy — original secret-role city-builder

2–5 players, public TV city tableau and private phone controllers. Each round, players choose a role in private. One role is secretly removed; remaining role options are visible only to the current drafter. When drafting completes, roles act in ascending initiative, and each is revealed only on its owner's turn.

Role effects, in initiative order: Whisperer names a later role (when that role reveals, take up to two coins); Regent receives a coin and leads next draft; Chronicler draws a blueprint; Broker receives two extra coins; Mason builds up to two districts; Wright gets a one-coin discount on first district; Watchman earns coins from guard districts (minimum one).

Income: choose two coins or two private blueprints, then construct an affordable distinct district, or skip. Each district has a material cost, printed victory points and one of four types: market, culture, guard, civic. Hand cap seven. No duplicate district template in one city; no duplicate physical card. Short mode goal four districts, at most eight rounds; normal six districts, at most twelve rounds. The round completes after the first city reaches its goal, ensuring everyone has a turn. Scoring = printed district points + 3 for one of each type + 2 for the first completed city. Gold breaks ties; identical scores and gold share victory.

Private server projection: viewer sees only own hand, chosen role, and options when eligible. Host and rivals see hand size, public gold/districts, and only revealed roles. All rules enforced on server, including actor, role availability and costs. Automatic turn uses the same actions.

Implementation: complete local server adapter, versioned protocol, two-display UI with secret role cards, blueprint hand, district city tableau and final score view. Engine and browser tests verify private projections, legal actions and full matches.
