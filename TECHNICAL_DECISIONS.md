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
| Lattice hopper storage (every REBUILT robot except 4414) = close-packed slots that flow toward the feed; nets dome over heaped FUEL and the robot collider grows with the heap | Visible, believable storage at the teams' published capacities; a heaped robot can't use the TRENCH (as 4414's binder notes). Kept until each robot is rebuilt. |
| 4414's hopper is a physical pile (`HopperSpec.pile`): loose FUEL with position-based contacts, solved in the robot's own frame, 14 iterations per 120 Hz step | The owner wants FUEL that falls, settles, rolls and sloshes on the real surfaces. The robot's acceleration and yaw enter as pseudo-forces, so the pile does not need to be Rapier bodies inside the moving robot (which the carried-piece row above rules out). The dye rotor is spin drag plus fin pull (not spoke geometry); the funnels, kicker tube and turret housing are surfaces and columns. |
| Hopper surfaces are continuous and columns are solids: a funnel's outer edge and sector ends sink into the floor, and a ball inside a column is pushed out through its nearest face | Position-based contacts turn any cliff or band edge into a one-step jump. A ball rising past a column's band edge snapped 92 mm sideways, and the back funnel's edge stepped 86 mm, both breaking the no-teleporting rule (99 mm in one 120 Hz step). With continuous surfaces and solid columns the largest step while sloshing is 30 mm (limit 70 mm). |
| An intake FUEL joins the loose FUEL once it is inside the hopper and above its floor (`Pile.joinable`); the intake takes FUEL that touches it while there is room; a ball waits a step only behind the queue ahead (intake balls and the feeder) or a heap ball right at its start, the heap yields as a ball comes, and a full hopper holds the ball at the mouth | The old queue refused FUEL once the heap reached the mouth ("Intake jammed", 48 in all), which the owner ruled out. A ball that joined before it was above the floor was lifted 80–170 mm in one step (the intake path runs under the front corners of the hopper floor): a teleport. Joining only above every surface removes it, and joining from the current position moves a ball one step (joining after a move moved it two). A capture waits only while a heap ball overlaps its start by more than 3 cm (`CAPTURE_OVERLAP`), since a deeper overlap would shove that ball a whole spacing at once. Lattice robots are unchanged. |
| An intake entry a few mm past a wall's ball-center limit is pushed in to the limit (`Pile.within`) | The roller is 290 mm wide and the hopper's free width allows 287 mm of ball centers, so the two edge balls could never enter and jammed the queue. The 3 mm push is a continuous move, not a teleport. |
| Entering FUEL spills in a little off-centre (deterministic offset per ball) and drops onto the heap | A dead-centre drop stacks every ball into a vertical tower (61 balls reached 0.7 m). Off-centre landings roll off the heap and spread it across the floor. |
| Shot solve compensates robot translation, not rotation | Feeding the robot's own spin back into the aim fought the heading controller (oscillation). The launch still inherits the real spin. |
| A REBUILT robot may have no shooter and a capacity-0 hopper (`shooter?`, guarded feeder; autos `requires: shoots`) | Lets a robot be rebuilt one subsystem at a time (4414 from its CAD) and stay drivable, with the HUD stating what is missing instead of faking it. |
| `IntakeSpec.bars(u)`: an intake's physical push bars as a function of the deploy fraction (e.g. 4414's swinging scoop bars), used as contact capsules at u = 1 | A scoop pushes FUEL with the parts that really touch it; one function drives the model, the colliders and the test that the bars never pass through the bumper. 4414's scoop rest angle is solved from bumper contact once and tabulated. |
| One shared HighTide intake (`src/seasons/rebuilt2026/robots/hightideIntake.ts`) for every REBUILT robot except 1678, 2910 and 6329 (owner), placed so the drawing's bumper face lands on each robot's bumper face; the rack spacing, stroke and ball-path end are fitted per robot | Owner's choice. Anchoring to the bumper face keeps the roller, scoop and bars in the same place relative to the bumper on every robot, so the scoop's rest angle, the colliders and the compression path behave like 4414's. A shorter stroke is used only where the full one would drive the stowed racks into the robot's own shooter (254: 220 mm); the fixed drive moves forward by the stroke saved so the pinion stays in the teeth. |
| Lattice bins can keep FUEL off parts at their sides (`BoxBin.keepOut`): layers whose balls reach below the rack tops are spread over the narrower width, and each layer sits as low as it can with every ball one spacing from the layer below | The racks take the outer edge of each hopper's lower layers. Dropping the outer slots or splitting the bin cost up to a fifth of the capacity; re-spreading only the low layers costs one ball per column per narrowed layer. Bins without `keepOut` give the same slots as before. Capacities of the six robots were lowered to what their hoppers now hold. |
| Frame/bumper kit supports chamfered rear corners (`chamferRect`; bumper bevel clamped to 30 % of the ring thickness) | 4414's frame and structural bumper have chamfered rear corners; a thin backing ring with the old fixed bevel inverted into a solid slab. |
| Realism pass in the renderer and a shared finish pass, not per-robot edits: arena-shaped reflection map (`render/arenaEnvironment.ts`), GTAO ambient occlusion + bloom (threshold above 1, so only emissive lights glow) behind a "Lighting effects" setting, venue with seat rows/rails/seated crowd (`render/venue.ts`), and `render/finish.ts` run over every robot and the field (roughness variation on opaque materials, brushing on bare metal, crisper polycarbonate reflections) | Lifts all ~35 robots and three fields at once without changing any model's geometry (owner's rule: same modeling style, no CAD-like detail). Transparent depth-less sheets are hidden from the AO pass so they don't darken what is behind them. Tests and checks run with effects off (software WebGL). |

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
