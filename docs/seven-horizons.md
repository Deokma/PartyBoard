# Seven Horizons — independent civilization draft

The authoritative rules module, room picker, host and phone screens are implemented and tested locally.

- Two to eight players, three eras, three (short) or four (normal) simultaneous choices per era.
- Each player starts an era with one more card than the number of choices. Each round, privately choose to construct an affordable card or recycle it for three coins. All choices are locked until everyone is ready, then revealed together. Remaining hands rotate clockwise in eras one/three and counterclockwise in era two, discarding the last leftover card. No manual end turn.
- Build cost: base coins plus missing material units. Workshops provide permanent material production; commerce earns immediate coins; cultural and scientific cards have printed points; guard increases strength. No opponent card ownership or hidden future deal is exposed.
- At each era end, compare guard strength against unique adjacent players; win earns two times the era number. End score = printed points + squared science counts + three per full discipline set + treasury (one per three coins) + expedition points + three if all five card kinds are built. Coin balance breaks ties.
- The illustrated shared table has five civilization lanes with cards appearing after a reveal; the phone displays its own hand and build/recycle buttons with cost, icons and outcome. Host only sees readiness and already resolved cards.
- HORIZON_CHOOSE is validated by the shared protocol. The adapter accepts concurrent stale revisions only within the same match nonce, era and round; ownership, affordability and one locked choice still enforced. Old round or old match submissions are rejected.
- Three unit tests, including 48 complete deterministic simulations of both lengths across player counts, conservation and secrecy. Real WebSocket test verifies simultaneous same-revision submissions, foreign-card denial and stale-round denial; two phone browser contexts finish all three eras and review final scores.

With a configured timer, the deadline belongs to the entire simultaneous draft. Locking an individual choice does not extend it. Pause/resume preserves remaining time. When the shared deadline expires the engine fills only missing choices in that round, retains voluntary picks, reveals once and assigns a new deadline to the next round. Without a timer, disconnect recovery still acts on one missing seat at a time.
