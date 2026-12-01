# Technical decisions

| Decision | Why |
| --- | --- |
| Three.js + Rapier (`@dimforge/rapier3d-compat`, WASM embedded) + Vite + TS | Mature, free, runs in any desktop browser; compat build avoids WASM loader config. |
| No UI framework (DOM templates + CSS) | Tiny surface, no extra dependency; UI is overlays only. |
| Fixed 120 Hz physics, interpolated rendering (`core/FixedStep`) | Deterministic, frame-rate independent driving. |
| Drivetrain = wheel-contact impulse solver (`robot/drivetrain/WheelContactSolver.ts`) | Motor envelope (12 V + current limit) and friction circle per wheel; second pass applies kinetic friction along the slip vector for sliding tires (lets robots rotate while pinned). Robot colliders have zero contact friction; traction comes only from the solver. |
| Robot pitch/roll locked | Stability; tipping is out of scope. |
| Robot colliders: rounded bumper cuboid + superstructure box; no CCD on robots | CCD made robots stick on contact; at 120 Hz robots move < 4 cm/step. |
| Climbing = body switched to kinematic and lifted | Simple, robust; no joint simulation needed. |
| Game pieces pooled (`GamePiece.active/held`); intake transfers are time-stepped kinematic paths | No allocation during play; scored pieces return to pool for human-player feeding. Captures must travel visibly from intake contact to storage instead of disappearing at a proximity check. |
| Mechanism transfers support robot-local storage and fixed field targets | A piece must move through an elevator/end effector before reef placement; scoring is committed only when its timed path reaches the target. |
| Launched pieces "ghost" through robots for 0.3 s | Exit point is inside the robot's collider. |
| Scoring via geometric volume checks in season rules | Cheaper and more controllable than sensor colliders. |
| Shooter aim = season `planShot()` target + ballistic low-arc solve + heading controller with bearing-rate feedforward | Accessible "hold to shoot", still physical flight. |
| Sound = procedural WebAudio | No asset files or licensing. |
| Textures = procedural canvas (`render/textures.ts`) | No asset files; small download. |
| Seasons lazy-loaded with dynamic `import()` | Only the selected season's code/geometry loads. |
| GitHub Pages deploy from `gh-pages` branch, Vite `base: './'` | Works under the repo subpath. |
| Season = plugin (`SeasonDefinition` + `MechanismSystem` + rules + roster + autos) | Seasons stay isolated; the engine never imports a season. |
| Robot kit (`robot/kit.ts`) composed per robot | Shared modeling style and density; distinct designs come from layout and mechanisms. |
| Shooter aim: relaxed fixed-point iteration over pivot angle | The exit point depends on the pivot; plain iteration oscillated at short range (AMP). |
| Deactivated pieces: collision groups cleared + parked far below | Rapier kept stale contact pairs with disabled bodies (invisible obstacles). |
| Autonomous = scripted steps (drive/intake/score/wait/climb) on blue coords + `forAlliance` | Same mechanisms as the driver; easy to author per season. |
| Mechanism drive assists (`assist.heading` / `assist.target`) | Auto-align for shooting / reef scoring without taking translation away unnecessarily. |
| Menus: DOM screens; gamepad navigation mapped from pad actions | No framework; keyboard handled by DOM focus. |
| Rosters are real Championship robots, each with a reference record (`docs/ROBOT_REFERENCES.md`) | Owner's rule: no invented designs on real team numbers. Models reproduce what photos show; unverifiable capabilities are marked as approximations. |
| Field elements follow the official manual figures; visual geometry may differ from the (unchanged) gameplay colliders only by a few cm | Keeps the tested rules/shot planners stable while the fields read like the real ones (REBUILT barrier row, REEFSCAPE barge). NET shots were changed to lob over the real rail. |
| Season helper builders (`def2024/25/26`, box hoppers, truss arms, hood shooters) over per-robot copies | Each robot stays a hand-designed file, but shared parts keep 35 models consistent and compact. |

## Dependencies
three 0.187, @dimforge/rapier3d-compat 0.19.3, vite 7, typescript 5.9, vitest 4. `.npmrc` sets
`legacy-peer-deps` (vitest optional peer resolution bug in npm 10).

## Asset sources
All geometry, textures and sounds are procedural (generated in code). No third-party models.

## Modeling conventions
See CLAUDE.md "Robot visual quality rules". Parts: `src/robot/parts.ts`. Shared materials are
cached by key (`M.*`). Merge static repeated geometry (e.g. trusses) into one mesh.

## Physics conventions
- Masses: robot ≈ 140 lb with bumpers & battery (63.5 kg). Yaw inertia = uniform plate.
- Wheel μ ≈ 1.1 (static), kinetic = 0.85 μ.
- Field colliders: friction 0.6, restitution 0.2 by default; foam-catching surfaces use restitution 0.
