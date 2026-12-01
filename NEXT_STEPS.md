# Next steps (resume here)

**Current milestone:** M4 REEFSCAPE. Next: M5 REBUILT, then M6 full test and deploy.

## Immediate next action: write `src/seasons/reefscape2025/mechanisms.ts`
`ReefscapeMechanisms implements MechanismSystem`. Constructor: `(cfg: ReefMech, standoff)`, where
standoff = frameLength/2 + bumperThickness + 0.02. Planned design:
- Holds at most 1 CORAL + 1 ALGAE. `mode` is 'coral' | 'algae'; `input.cycle` (T / pad B) toggles it.
- **Intake** (Space):
  - Coral mode captures free CORAL in the front box: ground if `cfg.coralGround`, plus
    station drops (h 0.25–1.3).
  - Algae mode removes pinned reef ALGAE (`tag = ralgae:<alliance>:<face>:<level>`): auto-align
    to `scoringPose(a, face, 0, standoff)`, raise the elevator to the algae height, then
    `piece.release()` and hold it. It also takes ground ALGAE if `cfg.algaeGround`.
- **Score** (K), coral mode near the own REEF:
  - Pick the nearest face (`nearestFace`) and the nearest branch side, at level = `input.level`.
  - Fail if the level isn't in `cfg.levels`, or if pinned ALGAE blocks it (low on L2 for odd
    faces, high on L3 for even faces).
  - Check `ctx.action('canPlace', {key, level})`. Set `assist.target` + `assist.heading` to the
    scoring pose and the elevator to the level height. When aligned, pin the CORAL at
    `slot().pos` (rotate the cylinder Y axis onto `slot().axis`), then `ctx.action('place', ...)`.
  - L1 uses trough indices 0..7 (the first free one).
- **Score** (K), algae mode:
  - Near the own `processor()`: face the wall and roll the ALGAE into the pocket.
  - Near the own barge half (`bargeSide`, the cages' y-half): face the barge, elevator to max,
    lob into the NET (target h = NET_LOW + 0.35).
- **Alt** (J): eject the current-mode piece.
- **Climb** (L): the nearest own cage within 0.7 m that matches `cfg.climb` ('deep' or
  'shallow'). Lift kinematically. `climbLevel` = 'deep' | 'shallow'.
- `animate`: `setSlide('elevator', t)`, `spin('intake')`, `showHeld('coral'|'algae')`.
  `hud()`: chips CORAL and ALGAE, mode, an action string, and level L1–L4.
- `speedScale` drops when the elevator is high.

## Then
1. `robots/` (5 distinct designs with the kit + elevator + coral end effector + algae arm).
   Planned archetypes:
   - 1323-inspired: L4 speed
   - 2910-inspired: all-rounder with arm
   - 4272-inspired: consistent, station-fed
   - 4414-inspired: algae/net specialist
   - 5026-inspired: simple WCD tank, L1/L2 + processor
2. `index.ts`: SeasonDefinition with timing 15/3/135/20, preload coral ×1, poolSize ~30 coral
   + algae, `forAlliance` = 180° rotation, start poses on STARTING_LINE_X facing the reef
   (heading π for blue), initialPieces = 6 coral + 6 algae on marks (algae on top of the coral,
   h ≈ 0.50) + 6 pinned reef algae per reef (`reefAlgae()`), autos (Leave, 1 L4, 2 L4 with
   station), controls, minimap, levelLabels ['L1','L2','L3','L4'].
3. Register in `SEASONS` (`src/seasons/index.ts`); art id 'reefscape-2025' already exists.
4. Write `scripts/checks/reefscape-roster.js`, mirroring the crescendo one, and add it to smoke.mjs.

## Testing harness
`scripts/checks/*.js` are in-page scripts that use `window.__sim.sim` (fixed-step, fast).
`npm run smoke` runs them in headless Chromium. `window.__loadSeason(id)` switches season.
