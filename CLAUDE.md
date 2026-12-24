# CLAUDE.md: Field Oriented (FRC driving simulator)

Browser-based 3D FIRST Robotics Competition simulator. TypeScript + Three.js (rendering) +
Rapier (physics, WASM) + Vite. Single-player only (no multiplayer, by owner's decision).

**Before doing anything, read `NEXT_STEPS.md`** (exact resume point), then `PROJECT_STATUS.md`.
When rebuilding a robot from team CAD/binder pages, follow `docs/REBUILD_PLAYBOOK.md`.
Keep `PROJECT_STATUS.md`, `NEXT_STEPS.md`, `SEASON_STATUS.md`, `TECHNICAL_DECISIONS.md` current,
and commit after every meaningful milestone (never leave large uncommitted work).

## Commands
- `npm run dev`: dev server (http://localhost:5173)
- `npm test`: vitest unit tests (drivetrain math, rules)
- `npm run typecheck`
- `npm run build && npm run smoke`: headless Chromium end-to-end. Slow (~20–30 min with the 35-robot rosters) because the
  sandbox renders WebGL in software; run it in the background. In-page check scripts live in
  `scripts/checks/` (they drive `window.__sim.sim.fixedStep` directly).
- `npm run deploy`: build + force-push `dist/` to `gh-pages` (GitHub Pages).
- Develop on branch `claude/stoic-mayer-08tr2c`.

## Architecture (see TECHNICAL_DECISIONS.md for the why)
- `src/core`: fixed-step loop, input (keyboard/gamepad/mouse), persisted settings
- `src/physics`: Rapier init, 120 Hz world, collision groups
- `src/render`: renderer/lights/arena, camera rig, procedural textures
- `src/field`: season-agnostic field kit (FieldBuilder: carpet+tape, perimeter, boxes, prisms, trusses)
- `src/robot`: Robot (Rapier body + drivetrain + model), drivetrain physics (motor model,
  swerve kinematics, wheel-contact solver), part library (`parts.ts`), robot kit,
  mechanism components (`mech/`: axes, intake kinematics, hopper storage, feeder lanes)
- `src/seasons/<season>`: everything game-specific: constants, field, pieces, rules,
  mechanisms, robot roster. The engine never imports a specific season (only the registry).
- `src/game`: Simulation (world, robot, pieces, match, rules), Match clock, GamePiece pool
- `src/ui`: menus, HUD, results, settings (DOM + CSS, no framework)

## Conventions
- SI units everywhere (m, kg, s, rad). Use `inches()` from `util/units` for manual values.
- Field coordinates = WPILib convention (blue wall at x=0, +y left from blue DS, CCW heading).
  World = Three/Rapier Y-up, field centered: `FieldFrame.toWorld(x, y, h)`.
- Robot model local frame: +X forward, +Y up, +Z right (field-left = -Z).
- Season data/rules live only in that season's folder; cite the game manual section in comments.
- Never hand Rapier NaN (it aborts the WASM module).

## Robot visual quality rules (owner's top priority)
- Keep the established modeling style: procedural parts from `src/robot/parts.ts` (drilled
  2x1 tube, pocketed plates, rounded fabric bumpers, lathed tires, motors, rollers).
- Exception: a robot whose model the owner supplies as a `.glb` (4414 RIPCURRENT and 254 Overload, 2026) uses that model as it is.
- Same geometry density as the CRESCENDO roster (e.g. 254 Vortex). Do NOT simplify into primitive
  boxes. Incremental improvement only.
- **The bar is FRSim** (owner, Dec 2026: "with this knowledge it better be better"). FRSim's robots look
  real because their plates are traced from team CAD. Where a team publishes CAD renders (binder pages,
  CAD releases), model the visible plates from them (outlines, pocket patterns, finishes), still as
  procedural parts (no imported meshes, no copying FRSim's data). Check every look change with
  `npm run build && npm run shots` (screenshots in `screenshots/look`) before calling it done.
- Each robot must be a distinct engineering design (frame, drivetrain, intake, scorer,
  climber, colors, number), not the same model recolored.
- **Real robots only** (owner's rule): every roster robot is an actual robot from that season
  (Einstein / division winners and captains first). No invented designs, no real team number on a
  made-up robot. Each needs a row in `docs/ROBOT_REFERENCES.md` (result, observed design, photo/
  CAD links, what the model reproduces, which capabilities are assumed) before it ships.
- Model from photos/videos/CAD; the card text (`modeledOn()`) says it is modeled from public
  media and not an exact reproduction. Team names and robot names only, no sponsor logos.
- Field elements follow the official manual figures (`docs/VISUAL_AUDIT.md`); shared field detail
  helpers live in `src/field/details.ts`, robot graphics helpers in `src/robot/graphics.ts`.
- **Mechanical authenticity** (owner's top rule): model each robot's REAL mechanisms (turret only if
  it has one, dumper vs. turret, intake type and motion, hopper, climber only if confirmed). Game
  pieces never teleport: capture on roller contact, carried along the mechanism, released through
  the real exit (`GamePiece.carry()`, `src/robot/mech`). Define mechanism geometry once and use it
  for both the model and the simulation. Mark unverified details as assumed in the manifest.
