# Architecture

Field Oriented is a browser FRC driving simulator built on **Three.js** (rendering), **Rapier**
(3D rigid-body physics, compiled to WebAssembly) and **TypeScript**, bundled with **Vite**.

## Design principles

1. **Driving feel is the product.** The drivetrain is not a "car controller". It uses a
   motor-curve and traction model solved with a wheel-contact impulse solver (see below).
2. **Seasons are data + a build function.** The engine never imports a specific season. A new
   game is a folder under `src/seasons/` that implements `SeasonDefinition`.
3. **Fixed timestep, interpolated rendering.** Physics runs at exactly 120 Hz regardless of
   monitor refresh. Rendering interpolates between the last two physics states.
4. **Pure, testable core math.** Kinematics, motor model and the contact solver have no
   Three.js/Rapier/DOM dependencies and are covered by unit tests.

## Module map

```
src/
  main.ts                    App state machine (menu ⇄ drive), frame loop, wiring
  core/
    FixedStep.ts             Fixed-timestep accumulator
    Input.ts                 Keyboard + Gamepad API → normalized DriverInput + edge actions
    Settings.ts              Persisted driver settings (localStorage) with subscriptions
  physics/Physics.ts         Rapier init, world creation, collision groups, 120 Hz timestep
  render/
    Renderer.ts              WebGL renderer, lights, shadows, environment map, arena
    CameraRig.ts             Driver Station / Chase / Broadcast / Orbit cameras
  field/
    FieldBuilder.ts          Season-agnostic primitives: carpet+tape, perimeter, boxes,
                             prisms, cylinders — each creates visual + collider together
    Materials.ts             Shared field materials
  robot/
    types.ts                 RobotDefinition (team, name, specs, mechanisms, model builder)
    Robot.ts                 Rapier body + drivetrain + model; interpolation; telemetry
    RobotModel.ts            Visual model base (animated swerve modules) + part helpers
    drivetrain/
      MotorModel.ts          DC motor envelope (voltage + current limited) at the wheel
      SwerveKinematics.ts    Inverse/forward kinematics, desaturation, module optimization
      WheelContactSolver.ts  Generic planar wheel/ground contact solver (any drivetrain)
      SwerveDrivetrain.ts    Module azimuth slew, cosine compensation, X-lock
      Drivetrain.ts          Drivetrain interface (swerve now; tank etc. later)
    robots/                  Robot definitions (one file per robot)
  seasons/
    types.ts                 SeasonDefinition, GamePieceType, MatchTiming, Pose2d
    crescendo2024/           Field geometry, markings, NOTE piece, start poses, timing
  game/
    Simulation.ts            One loaded field: world, robot, pieces, drive-request mapping
    GamePiece.ts             Dynamic game piece with interpolated rendering
  ui/                        Main menu, HUD (with live swerve overlay), pause/settings
```

## Coordinate frames

* **Field frame** (2D, WPILib convention): origin at the blue alliance wall corner, +x toward
  red, +y to the blue driver's left, heading CCW. All season data is authored in this frame.
* **World frame** (Three/Rapier): Y up, field centered. `world = (x − L/2, h, −(y − W/2))`.
  A field heading θ is a rotation of θ about +Y. See `src/util/coords.ts`.

## How driving works

Each physics step (120 Hz):

1. `InputManager.read()` produces a normalized intent (deadband + response curve on sticks).
2. `Simulation.buildRequest()` scales by settings and converts the driver frame
   (field-relative with gyro offset / robot-relative / camera-relative) into robot-frame
   chassis speeds.
3. `SwerveDrivetrain.step()` runs inverse kinematics, desaturates wheel speeds, optimizes each
   module (never turn > 90°), slews the azimuth at a finite steering rate and applies cosine
   compensation — so abrupt direction changes have a brief, real-feeling transition.
4. `solveWheelContacts()` treats each wheel as a contact on the carpet:
   * along the wheel: the motor drives toward the commanded speed, limited by the DC motor
     envelope `[minForce(v), maxForce(v)]` (12 V and stator-current limited);
   * across the wheel: tire friction resists sliding;
   * combined: the friction circle `|F| ≤ μN`.
   It's solved with sequential impulses using the true effective mass at each contact,
   so it is stable at any timestep and couples translation and rotation correctly.
5. The resulting planar velocity is written to the Rapier body, then `world.step()` resolves
   collisions with walls, field elements and game pieces. Robot colliders have zero contact
   friction, so traction comes only from the drivetrain model.

Results you can feel: traction-limited launch (~10 m/s²), motor-curve taper near top speed
(4.26 m/s for an L2 Kraken), crisp braking, no sideways sliding, being stopped by walls
without jitter, and modules that visibly re-orient before driving.

## Adding a season

1. Create `src/seasons/<game><year>/` with `constants.ts`, `field.ts`, `pieces.ts`, `index.ts`.
2. Implement `SeasonDefinition` (field size, timing, piece types, driver stations,
   start poses, `buildField(builder)`, `initialPieces()`).
3. Add it to `SEASONS` in `src/seasons/index.ts`. Nothing else changes.

## Adding a robot

Create `src/robot/robots/<name>.ts` exporting a `RobotDefinition` with a `SwerveConfig`
and a `buildModel()` that returns a `RobotModel` (register the four module pivots/wheels in
order FL, FR, BL, BR). Add it to `ROBOTS`.
