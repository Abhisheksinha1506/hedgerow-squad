# Known Issues — Hedgerow Squad

1. **No enemy doctrine.** The AI side uses identical auto-fire/move
   rules; it will not flank, retreat, or prioritize flags. Acceptable
   for a mirror-match demo scope.
2. **Greedy movement.** Units steer toward orders with axis-sliding;
   no A* pathfinding, so complex hedgerow pockets can stall a unit
   (it stops rather than routing around).
4. **Balance is untested by humans.** HP, ranges, suppression rates,
   and capture timing are original guesses; the smoke test verifies
   rules, not feel.
5. **Cover is adjacency-based.** Any unit next to a hedge/rubble tile
   (including map-edge walls) gets the bonus; no facing direction.
6. **No sound positioning.** SFX are global volume, not spatial.
