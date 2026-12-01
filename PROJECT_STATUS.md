# Project status

**Last known-good commit:** see `git log` (milestone M2: multi-season engine + CRESCENDO roster + autos).
**Live:** https://joel-trumpet-67.github.io/Robot-Sim-Haha/

## Working systems
- Swerve drivetrain physics (motor curve, traction circle, kinetic slip, X-lock), field/robot/camera-relative driving, gyro zero, precision mode; keyboard + gamepad + mouse.
- Cameras: Driver Station, Chase, Broadcast, Orbit.
- CRESCENDO field (perimeter, SPEAKER with inclined opening, AMP, STAGE trusses + chains, SOURCE), 11 NOTES.
- Kestrel robot: intake, auto-aim shooter (SPEAKER/AMP), climber, TRAP.
- Rules: LEAVE, SPEAKER/AMP (auto/teleop/amplified), amplification, PARK, ONSTAGE, TRAP, human-player SOURCE feed.
- Match: countdown, 15 s AUTO, 3 s transition, 2:15 TELEOP, endgame, results screen.
- Procedural sound; HUD scorebug; pause/settings.
- Tests: 14 unit tests; smoke test (34 checks) incl. gameplay suite.

## Engine (M2)
- Season plugin contract: `SeasonDefinition` (+ `MechanismSystem`, rules, roster, autos, `forAlliance`).
- Robot kit `src/robot/kit.ts` (frame, bumpers, 4 swerve module styles, WCD tank, electronics,
  intakes, shooter/turret, elevator, climber, LEDs, panels) + generic `RobotModel` handles.
- Tank drivetrain on the shared wheel solver. Autonomous routine engine (`game/Auto.ts`).
- Instanced piece rendering, piece pinning, stale-contact-safe deactivation.
- Seasons lazy-loaded (`src/seasons/index.ts`).

## Known gaps / bugs
- UI still the Phase-1 menu (redesign = next milestone).
- HARMONY / SPOTLIT / fouls not modeled (single robot on field).
- Fixed: Rapier kept stale contacts with disabled pieces (scored NOTES blocked later shots) → deactivate() now clears groups + parks the body.

## Health
Green at `ef1c1d1`.
