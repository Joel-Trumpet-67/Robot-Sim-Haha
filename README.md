# Field Oriented: an FRC driving simulator

A browser-based 3D simulator for driving FIRST Robotics Competition robots. It's an original
fan project, not affiliated with *FIRST*®, inspired by the idea of FRSim, with no code or
assets copied from it. It's built with Three.js, the Rapier physics engine and TypeScript.

**Play it:** https://joel-trumpet-67.github.io/Robot-Sim-Haha/

## What's in it
Three complete, playable FRC seasons on one shared engine (physics, drivetrains, rendering,
UI). Each has its own field, game pieces, scoring rules from the official manual,
mechanisms, a roster of real Championship robots (11–12 per season, modeled from public photos;
see `docs/ROBOT_REFERENCES.md`), and autonomous routines:

| Season | Highlights | Roster (real robots, modeled from photos) |
| --- | --- | --- |
| **2024 CRESCENDO** | NOTES in the SPEAKER/AMP, AMPLIFY, STAGE climb + TRAP, 15 s AUTO | 1690, 4522 AXL, 9432, 321, 254 Vortex, 1323, 294, 1189, 6328, 2056 Low Key, 987 |
| **2025 REEFSCAPE** | CORAL on REEF L1–L4 (auto-align), ALGAE de-reef → PROCESSOR/NET, DEEP/SHALLOW CAGE | 1323, 2910, 4272, 5026, 1690, 4414, 5166, 2056, 118, 1768, 4946, 8044 |
| **2026 REBUILT** | FUEL into an ACTIVE HUB (shift schedule), BUMPS, TRENCHES, TOWER L1–L3, 20 s AUTO | 4414, 1323, 4065, 1538, 2910 Re-Blitz, 2046, 868, 254, 6800 Downpour, 1690 Kepler, 1678 Limestone, 2056 |

The rest of the package:
- **Match flow:** countdown, AUTO, delay, TELEOP, ENDGAME, a results screen with ranking points,
  and selectable autonomous routines (or drive AUTO yourself).
- **Driving physics:** swerve and West Coast tank drives with motor curves, traction and wheel slip.
- **Driving modes:** field-, robot- or camera-relative.
- **Cameras:** Driver Station, Chase, Broadcast and Orbit.
- **Interface:** title screen, season select, robot select with a live 3D preview, and match
  setup. The HUD has a scorebug, mini-map and robot panel. Sound is synthesized.

## Run it
Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:5173 in a desktop browser. Choose PLAY, then a season, a robot, and
your match setup.

## Controls
| Action | Keyboard / mouse | Controller |
| --- | --- | --- |
| Translate | W A S D | Left stick |
| Rotate | Q / E or ← / → | Right stick X |
| Intake (hold) | Space or right mouse | LT |
| Score / shoot (hold): auto-aligns and fires when ready | K, ↑ or left mouse | RT |
| Secondary: pass (CRESCENDO/REBUILT), eject (REEFSCAPE) | J or ↓ | RB |
| Switch CORAL ↔ ALGAE (REEFSCAPE) | T | B |
| Scoring level: REEF L1–L4 / TOWER L1–L3 | 1–4 | D-pad ↑ ↓ |
| Climb / release | L | Y |
| Precision (slow) / X-lock | Shift / X | LB / X |
| Drive mode / camera | F / C | D-pad ← / → |
| Zero gyro / reset robot | G / R | Back / (pause menu) |
| Help / pause | H / Esc | Start |

## Test it
```bash
npm test                          # unit tests: drivetrain physics, kinematics, wheel slip
npm run typecheck
npm run build && npm run smoke    # headless browser end-to-end
```

The smoke test covers the menu flow, driving, collisions, cameras, pause menu, and intake and
shooting by keyboard. Across all three seasons it then checks every roster robot's scoring,
every autonomous routine, the human players, climbing, BUMP/TRENCH traversal, the HUB shift
schedule, a full match timeline and the results screen. It needs Playwright with Chromium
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
