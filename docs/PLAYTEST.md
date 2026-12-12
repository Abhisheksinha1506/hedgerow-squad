# Playtest — Hedgerow Squad

## Automated (headless)

`node game/tests/smoke.js` — PASS. Covers:

- Boot → 10 units (5v5), 2 neutral flags.
- BFS map connectivity: player spawn reaches both flags and enemy spawn.
- Move orders: units advance ~3.8 tiles average toward order.
- Firefight: two rifles in the open exchange fire, HP drops.
- Cover: target beside rubble gains less suppression (65 vs 99).
- Pinning: supp ≥ 80 pins unit; it does not move while pinned.
- Medic: heals wounded ally (10 → 22 hp over 5 s).
- Flags: sole presence captures both → VICTORY.
- Elimination: wiping either side ends the game correctly.
- 90 s both-sides-advance soak: stable, finite state.

## Manual checklist (browser)

- [ ] Title → NEW MISSION → briefing → DEPLOY reaches battle.
- [ ] Battlefield renders with extruded hedges/rubble.
- [ ] Drag-box selects multiple units; click selects nearest.
- [ ] Right-click issues move; X markers fade; units path around cover.
- [ ] Units auto-fire at visible enemies; HP/supp bars update.
- [ ] Pinned units (supp ≥ 80) stop acting until recovery.
- [ ] Medic trails the squad and heals the worst ally.
- [ ] Flags show progress rings; capture flips to P/E.
- [ ] Both flags → VICTORY; squad wiped → DEFEAT.
- [ ] A selects all; M toggles mute; Esc quits.

## Known rough edges accepted for demo scope

- Enemy AI mirrors player rules with no doctrine — it will
  auto-engage but won't maneuver.
- Movement is greedy steering, not pathfinding — units can snag on
  complex cover in rare cases.
- One map, one mission.
