# Build Plan — Hedgerow Squad

## base

Everything else Unknown.

## Platform decision

Browser (HTML5 Canvas + Web Audio).

## Architecture

- `game/js/data.js` — 16×13 map ('.'/'#'/'h'/'F'), unit defs, rules.
- `game/js/sim.js` — pure sim: orders, steering movement, LOS raycast,
  fire/hit/suppression/pinning, medic heal, flag capture, win/lose.
- `game/js/render.js` — pseudo-3D canvas: extruded cover, unit discs,
  HP/supp bars, flag rings, selection/order markers.
- `game/js/game.js` — DOM shell: drag-select, right-click orders,
  HUD, screens, Web Audio SFX.
- `game/tests/smoke.js` — Node smoke over the real sim.

## Verification

- `node --check` all JS.
- `node game/tests/smoke.js` — connectivity BFS, orders, combat,
  cover suppression delta, pinning, healing, both win paths, lose,
  90 s soak.
- Map walkability asserted in-test.

## Cycles

Max 12 per batch-config. First smoke run exposed test-side issues
(killing all enemies triggers instant elimination-win; a cover-tile
expectation was wrong for the chosen coordinate) — fixed in the test,
sim unchanged.
