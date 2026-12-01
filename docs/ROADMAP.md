# Roadmap

Status key: ✅ done · 🔜 next · ⏳ later

## Phase 1: Playable foundation ✅
- ✅ Vite + TypeScript + Three.js + Rapier project
- ✅ 3D arena: lighting, shadows, environment reflections, stands
- ✅ CRESCENDO field: perimeter with SOURCE corners, alliance walls, SPEAKERS + SUBWOOFERS,
  AMPS, STAGES (legs, truss, chains, core, TRAP), tape markings, 11 NOTES
- ✅ First robot (since replaced by the real-robot rosters): swerve with animated modules
- ✅ Physics-based swerve: motor curve, traction circle, steering slew, X-lock
- ✅ Collisions with field and NOTES (pushable)
- ✅ Field / robot / camera-relative driving, gyro zero, precision mode
- ✅ Keyboard + gamepad, adjustable sensitivity, deadband, response curve, slew
- ✅ Driver Station, Chase, Broadcast and Orbit cameras
- ✅ Main menu, HUD with live module overlay, pause & settings
- ✅ Unit tests (kinematics/solver) and a headless browser smoke test

## Phase 2: Gameplay ✅ (single robot)
- Intake: ground NOTE acquisition with a real intake zone + roller timing
- Shooter: ballistic NOTE launch (flywheel speed, pivot angle), SPEAKER and AMP scoring
  sensors; AMP amplification; human player SOURCE feeding
- Match controller: 15 s AUTO → 3 s transition → 135 s TELEOP, endgame window
- CRESCENDO scoring per the 2024 manual: LEAVE, SPEAKER/AMP (auto vs teleop vs amplified),
  PARK, ONSTAGE, SPOTLIT, HARMONY, TRAP; ranking points
- Live scoreboard, match timer, detailed results screen
- Simple autonomous routines for the player's robot (selectable)

## Phase 3: Robot expansion ⏳
- Tank (6-wheel drop center) via the same wheel-contact solver (scrub modeled per wheel)
- More robots: elevator / arm robots, different intake and shooter styles
- Climbing (chain contact, lift, hang)
- Animated robot selection with a 3D turntable preview

## Phase 4: Season expansion ⏳
- REEFSCAPE (2025), REBUILT (2026), older seasons
- Per-season robots and scoring modules

## Phase 5: Multiplayer ⏳
- Authoritative server running the same physics (Rapier is deterministic per platform)
- Rooms with private codes, 3v3, spectators, host controls, synchronized match flow
