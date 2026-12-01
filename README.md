# Field Oriented: an FRC driving simulator

A browser-based 3D simulator for driving FIRST Robotics Competition robots. It's an original
fan project, not affiliated with *FIRST*®, inspired by the idea of FRSim, with no code or
assets copied from it. It's built with Three.js, the Rapier physics engine and TypeScript.

**Play it:** https://joel-trumpet-67.github.io/Robot-Sim-Haha/

## What's in it
- **2024 CRESCENDO**, fully playable:
  - a full field
  - SPEAKER, AMP (with AMPLIFICATION), STAGE climbing and TRAP, human player SOURCE feeding
  - the real match flow: countdown, 15 s AUTO, 3 s delay, 2:15 TELEOP, ENDGAME
  - scoring per the 2024 manual, and a results screen with ranking points
- **5 robots, each a different engineering design:**
  - **Kestrel** (24601, original design): all-rounder.
  - **Vortex**, inspired by 254: turret shooter plus elevator, mechanism-heavy.
  - **1690 Orbit-inspired**: long-range front-firing shooter, speed specialist.
  - **4522 AXL-inspired**: elevator-mounted shooter, endgame specialist.
  - **321 RoboLancers-inspired**: West Coast tank drive, defense specialist.

  Robots marked "inspired by" are fan interpretations of those teams' Championship runs,
  not replicas.
- **Autonomous routines** you can pick in match setup: Leave, Preload + Leave, 2-Note,
  4-Note Wing, Center Raid. You can also drive AUTO yourself.
- **Driving physics:** a physically modeled swerve or tank drivetrain (motor curves,
  traction, wheel slip), with field-, robot- or camera-relative driving.
- **Cameras:** Driver Station, Chase, Broadcast and Orbit.
- **Interface:** title screen, season select, robot select with a live 3D preview, and match
  setup. The HUD has a scorebug, mini-map and robot panel. Sound is synthesized.
- **In progress:** 2025 REEFSCAPE and 2026 REBUILT (see `SEASON_STATUS.md`).

## Run it
Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:5173 in a desktop browser. Choose PLAY, then a season, a robot, and
your match setup.

## Controls (CRESCENDO)
| Action | Keyboard / mouse | Controller |
| --- | --- | --- |
| Translate | W A S D | Left stick |
| Rotate | Q / E or ← / → | Right stick X |
| Intake (hold) | Space or right mouse | LT |
| Aim + shoot (hold): SPEAKER, or AMP when backed up to it | K, ↑ or left mouse | RT |
| Lob pass to your wing (hold) | J or ↓ | RB |
| Climb / release (under your STAGE chain) | L | Y |
| Score TRAP (while hanging) | K | RT |
| Precision (slow) | Shift | LB |
| X-lock wheels | X | X |
| Drive mode / camera | F / C | D-pad ← / → |
| Zero gyro | G | Back |
| Reset robot | R | (pause menu) |
| Help / pause | H / Esc | Start |

Shooting is "hold to score": the robot (or its turret) turns to the target, sets the shooter
angle, spins up and fires. You keep translation control, so you can shoot on the move.

## Test it
```bash
npm test                          # unit tests: drivetrain physics, kinematics, wheel slip
npm run typecheck
npm run build && npm run smoke    # headless browser end-to-end
```

The smoke test covers the menu flow, driving, collisions, cameras, pause menu, intake and
shooting by keyboard, every roster robot, every auto, AMP, the human player, climbing, a full
match timeline and the results screen. It needs Playwright with Chromium
(`npm i -D playwright && npx playwright install chromium`). It is slow in software-rendered
environments.

## Deploy
```bash
npm run deploy
```

This publishes `dist/` to the `gh-pages` branch, which serves GitHub Pages.

## Docs
`CLAUDE.md` (project rules), `PROJECT_STATUS.md`, `NEXT_STEPS.md`, `SEASON_STATUS.md`,
`TECHNICAL_DECISIONS.md`, `docs/ARCHITECTURE.md`, `docs/RESEARCH.md` (manual values and
Championship results).
