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
| Game pieces pooled (`GamePiece.active/held`) | No allocation during play; scored pieces return to pool for human-player feeding. |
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
| Game pieces inside robots are `carried` (no physics) and moved along robot-frame paths; physics resumes at the real exit | Fully physical hoppers (dozens of balls inside a velocity-driven robot body) are unstable and slow. Carried pieces never teleport: capture requires roller contact, every step is speed-limited, release is a physics launch from the mechanism's exit. |
| Mechanism geometry is defined once (spec objects in `src/robot/mech`) and used by both the model builder and the simulation | The roller a ball touches, the path it rides and the exit it leaves from are exactly where the model draws them. |
| Hopper storage = close-packed slots that flow toward the feed; nets dome over heaped FUEL and the robot collider grows with the heap | Visible, believable storage at the teams' published capacities; a heaped robot can't use the TRENCH (as 4414's binder notes). |
| Shot solve compensates robot translation, not rotation | Feeding the robot's own spin back into the aim fought the heading controller (oscillation). The launch still inherits the real spin. |
| A REBUILT robot may have no shooter and a capacity-0 hopper (`shooter?`, guarded feeder; autos `requires: shoots`) | Lets a robot be rebuilt one subsystem at a time (4414 from its CAD) and stay drivable, with the HUD stating what is missing instead of faking it. |
| Robots may come from a `.glb` (`src/robot/glb.ts`, `RobotDefinition.preload`), loaded with their season | Owner-supplied models (4414) are used as they are. Mechanism numbers are read off the model's own nodes. |
| Loose FUEL in 4414's hopper: position-based dynamics in the robot frame, resting on a height map of the drawn parts (`mech/bowlHopper.ts`, `mech/surface.ts`) | A round bowl with a rotor and a moving front has no useful slot lattice; FUEL piles, sloshes and drops into the rotor on its own. Rapier bodies inside a moving robot would be slower and could escape. |
| Frame/bumper kit supports chamfered rear corners (`chamferRect`; bumper bevel clamped to 30 % of the ring thickness) | 4414's frame and structural bumper have chamfered rear corners; a thin backing ring with the old fixed bevel inverted into a solid slab. |

## Dependencies
three 0.187, @dimforge/rapier3d-compat 0.19.3, vite 7, typescript 5.9, vitest 4. `.npmrc` sets
`legacy-peer-deps` (vitest optional peer resolution bug in npm 10).

## Asset sources
Geometry, textures and sounds are procedural (generated in code), except 4414 RIPCURRENT (2026): the owner's model,
`src/seasons/rebuilt2026/robots/ripcurrent4414.glb`.

## Modeling conventions
See CLAUDE.md "Robot visual quality rules". Parts: `src/robot/parts.ts`. Shared materials are
cached by key (`M.*`). Merge static repeated geometry (e.g. trusses) into one mesh.

## Physics conventions
- Masses: robot ≈ 140 lb with bumpers & battery (63.5 kg). Yaw inertia = uniform plate.
- Wheel μ ≈ 1.1 (static), kinetic = 0.85 μ.
- Field colliders: friction 0.6, restitution 0.2 by default; foam-catching surfaces use restitution 0.
