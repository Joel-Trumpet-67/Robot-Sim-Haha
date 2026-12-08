# Project status

**Live:** https://joel-trumpet-67.github.io/Robot-Sim-Haha/
**Health:** green (Dec 8, after the look pass). Typecheck clean, 102 unit/geometry tests, REBUILT roster 184/184, and a
456-check three-season smoke test, all passing (menu flow, driving, every roster robot and its autos, REBUILT per-robot
mechanism checks, rules, full match, results; the count grows by one for each intake that stalls against a full heap
in that run). Deployed to GitHub Pages Dec 8.

## Seasons
CRESCENDO 2024, REEFSCAPE 2025 and REBUILT 2026 are all playable and complete for single-robot play
(see SEASON_STATUS.md). Real Championship robots only: 11 (2024) and 12 (2025) modeled from public
photos, and the owner's ten 2026 reference robots rebuilt from team CAD/binders/photos with their
real mechanisms and physical FUEL handling (evidence manifest in docs/ROBOT_REFERENCES.md).
4414 RIPCURRENT is rebuilt from the team CAD/binder: compression intake, hopper walls + extending shell, physical FUEL in the hopper (dye rotor, funnels, kicker inlet), turret shooter, hood, net over the whole robot (open at the turret), capacity 100, intake stays out until V / L3 brings it in.
Every REBUILT robot except 1678, 2910 and 6329 uses 4414's HighTide intake (owner), shared as one module and fitted to each robot's bumper, frame and shooter.
REEFSCAPE and REBUILT fields rebuilt from the official manual figures (docs/VISUAL_AUDIT.md).

## Working systems
- **Engine:** season plugin contract (`src/seasons/types.ts`, `src/robot/mechanism.ts`) and lazy
  season chunks.
- **Drivetrains:** swerve and WCD tank on the shared wheel-contact solver.
- **Robot kit:** `src/robot/kit.ts` + `parts.ts` + `graphics.ts` (team panels, smoked polycarb,
  sector gears, LED bars), plus season helpers in `seasons/*/robots/common.ts` (`def2024/25/26`,
  box-truss arms, lattice towers, box hoppers, hood shooters).
- **Autonomous:** routine engine. Mechanism drive assists (auto-align; tank-aware in REEFSCAPE).
- **Pieces:** pooled, instanced (FUEL), pinning (CORAL on branches, REEF ALGAE), stale-contact-safe,
  and `carried` (inside a robot mechanism: never teleported, released through the real exit).
- **Mechanism components (`src/robot/mech`):** profiled axes, turret wrap, intake kinematics
  (slapdown / rack-and-pinion / four-bar; the shared HighTide intake), hopper storage with flowing close-packed slots, feeder
  lanes with staging. Used by all ten REBUILT robots; geometry is shared with the models.
- **Rendering:** RoomEnvironment reflection map (PMREM), FOV 40°, Neutral tone mapping, lights in FRSim's proportions
  (hemisphere 0.75, ambient 0.45, sun 2.1), GTAO ambient occlusion ("Lighting effects" setting), shared surface finish on
  every robot/field material (`render/finish.ts`: per-finish reflection strength, clear polycarbonate drawn as glass),
  venue with a dim seated crowd (`render/venue.ts`), menu camera swaying around each season's `showcaseView`.
  Look-dev screenshots: `npm run build && npm run shots` (`scripts/shots.mjs`).
- **Turrets (REBUILT):** shared `turretShooterModel` in GreyT-style proportions (compact pocketed plates, hood on the
  flywheel axis with an internal fine-pitch gear segment, recessed Limelight case); nets cut round the turret's swept
  envelope (`turretSweep`, `netTop` hole).
- **UI:** title, season select (SVG art), robot select (3D preview), match setup with an auto
  picker, HUD (scorebug, robot panel, capacity bar, level selector, minimap, banners), results
  with RPs.

## Known gaps
- Single robot on the field: no AI partners or opponents (red score stays 0); no fouls.
- Robots can't tip; climbs are kinematic lifts.
- Frame rate only verified in software rendering (lower Shadows or turn off Lighting effects on slow GPUs).
