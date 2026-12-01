# Project status

**Live:** https://joel-trumpet-67.github.io/Robot-Sim-Haha/ (CRESCENDO release)
**Health:** green. Typecheck clean, 14 unit tests, and the smoke test passes (menu flow, driving,
gameplay, full roster, all autos, full match, results).

## Working systems
- **Engine:** multi-season plugin contract (`src/seasons/types.ts`: SeasonDefinition, SeasonRules,
  MechanismSystem via `src/robot/mechanism.ts`), lazy-loaded seasons (`src/seasons/index.ts`).
- **Drivetrains:** swerve and West Coast tank on the shared wheel-contact solver (motor envelope,
  friction circle, kinetic slip pass). Field/robot/camera-relative driving, X-lock, gyro zero.
- **Robot kit:** `src/robot/kit.ts` + `parts.ts` (frame, bumpers, 4 swerve module styles, tank,
  electronics, intakes, shooter/turret, elevator, climber, LEDs, panels). Generic animation
  handles in `RobotModel`.
- **Autonomous:** routine engine (`src/game/Auto.ts`): drive-to-pose, intake, score, wait, climb.
- **Pieces:** pooled, instanced rendering, pinning. Deactivation parks bodies, because Rapier kept
  stale contacts with disabled bodies.
- **UI:** title, season select (SVG art), robot select with 3D preview, match setup (mode,
  alliance, station, camera, auto), HUD (scorebug, robot panel, minimap, auto banner), pause and
  settings, results with ranking points. Keyboard, mouse and gamepad navigation.
- **CRESCENDO:** complete (see SEASON_STATUS.md).

## Known gaps / bugs
- Single robot on the field: no AI partners or opponents, so the red score stays 0 and
  HARMONY / SPOTLIT / fouls aren't modeled.
- REEFSCAPE and REBUILT are not playable yet (REEFSCAPE partially written, not registered).
- Robots can't tip; climbing is a kinematic lift.
- Frame rate was only verified in software rendering (on a real GPU, lower Shadows if needed).
