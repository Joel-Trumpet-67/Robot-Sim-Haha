# Project status

**Last known-good commit:** `ef1c1d1` (CRESCENDO single-robot gameplay; deployed to GitHub Pages).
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

## Known gaps / bugs
- Only one robot and one season (being expanded; see SEASON_STATUS.md).
- AUTO is driven manually (no autonomous routines yet).
- HARMONY / SPOTLIT / fouls not modeled.

## Health
Green at `ef1c1d1`.
