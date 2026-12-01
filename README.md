# Field Oriented: an FRC driving simulator

A browser-based 3D simulator for driving FIRST Robotics Competition robots. It's an original
project inspired by the idea of FRSim; no code or assets are copied from it. It's built with
Three.js, the Rapier physics engine and TypeScript.

**Current state: Phase 1 (playable foundation).** Drive a physically modeled swerve robot
around a full 2024 CRESCENDO field and push NOTES around. Scoring, intake/shooter and the match
flow come in Phase 2 (see [docs/ROADMAP.md](docs/ROADMAP.md)).

## Run it

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173) in Chrome, Edge or Firefox on a desktop.
Press **Enter** (or click *Start free drive*).

Production build:

```bash
npm run build && npm run preview
```

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Translate | W A S D | Left stick |
| Rotate | Q / E or ← / → | Right stick X |
| Precision (slow) | Shift (hold) | LB or RT |
| X-lock wheels | X (hold) | X |
| Cycle drive mode | F | B |
| Zero gyro | G | Back / View |
| Cycle camera | C | Y |
| Reset robot | R | D-pad up |
| Help overlay | H | — |
| Pause / settings | Esc | Start |

The mouse orbits the Chase and Orbit cameras (drag), the wheel zooms, and a double-click
re-centers the chase cam.

**Drive modes:** *Field-relative* (default: pushing forward always moves away from your
driver station, like most real swerve teams), *Robot-relative*, and *Camera-relative*.
Press **G** to re-zero field-relative to the robot's current heading.

## Deploy (GitHub Pages)

```bash
npm run deploy
```

This builds and force-pushes `dist/` to the `gh-pages` branch. One-time setup: in the repository's
**Settings → Pages**, set **Source** to *Deploy from a branch*, then pick **gh-pages** and **/ (root)**.
The site is then at `https://<user>.github.io/Robot-Sim-Haha/`.

## Test it

```bash
npm test          # unit tests: swerve kinematics, motor model, wheel-contact solver
npm run typecheck
npm run build && npm run smoke   # headless browser: boots, drives, collides, cameras, menus
```

The smoke test needs Playwright with Chromium (`npm i -D playwright && npx playwright install
chromium` if you don't have it). Screenshots are written to `screenshots/`.

### Manual test checklist
1. Hold **W**: the robot accelerates hard (~0.4 s to top speed) and tops out around 4.3 m/s.
   Release it and the robot stops in about half a meter.
2. Tap **A** while driving forward: the modules visibly swing (see the HUD overlay) before the
   robot changes direction.
3. Drive into a wall at speed: the robot stops dead, with no bounce or tunneling.
4. Hold **W + Q**: the robot spins while still translating in a straight line (field-relative).
5. Drive under the STAGE between its legs: Kestrel (26" tall) fits under the core.
6. Hold **X** and let another collision push you: X-lock resists it.
7. Press **C** to cycle Driver Station → Chase → Broadcast → Orbit.

## Docs
- [Architecture](docs/ARCHITECTURE.md): module layout, coordinate frames, how the drivetrain
  physics works, and how to add seasons and robots
- [Roadmap](docs/ROADMAP.md)
