# Field Oriented: an FRC driving simulator

A browser-based 3D simulator for driving FIRST Robotics Competition robots. It's an original
project inspired by the idea of FRSim; no code or assets are copied from it. It's built with
Three.js, the Rapier physics engine and TypeScript.

**Current state:** single-player practice on a full 2024 CRESCENDO field.
- **Driving:** a physically modeled L2 Kraken swerve robot.
- **Mechanisms:** ground intake, an auto-aiming shooter that scores in the SPEAKER and AMP, human-player feeding at the SOURCE, and climbing with TRAP scoring.
- **Match:** the real 15 s AUTO / 3 s transition / 2:15 TELEOP flow, scored by the 2024 rules, with a results screen.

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

| Action | Keyboard / mouse | Controller |
| --- | --- | --- |
| Translate | W A S D | Left stick |
| Rotate | Q / E or ← / → | Right stick X |
| Intake (hold) | Space or right mouse | LT |
| Aim + shoot (hold) | K, ↑ or left mouse | RT |
| Climb / release | L | Y |
| Precision (slow) | Shift | LB |
| X-lock wheels | X | X |
| Cycle drive mode | F | B |
| Zero gyro | G | Back / View |
| Cycle camera | C | D-pad right |
| Reset robot | R | D-pad up |
| Pause / settings | Esc | Start |

**Shooting:** hold aim + shoot while carrying a NOTE. The robot turns its shooter (on the back) toward the target, sets the pivot angle, spins up and fires. You keep control of translation, so you can shoot on the move. Back up against your AMP to score there instead. To score in the TRAP, shoot while hanging.

**Human player:** park near your SOURCE (the far corner on the opponent's end) and a NOTE drops out of the chute.

**Scoring (2024 manual):** LEAVE 2 · AMP 2 auto / 1 teleop · SPEAKER 5 auto / 2 teleop / 5 amplified · PARK 1 · ONSTAGE 3 · TRAP 5. Two AMP notes bank an AMPLIFICATION (10 s or 4 SPEAKER notes). HARMONY, SPOTLIT and fouls need more robots and aren't modeled yet.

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
npm run build && npm run smoke   # headless browser: driving, collisions, cameras, menus, intake,
                                 # shooting, AMP, human player, climbing, full match + results
```

The smoke test needs Playwright with Chromium (`npm i -D playwright && npx playwright install
chromium` if you don't have it). Screenshots are written to `screenshots/`.

### Manual test checklist
0. Start a **Practice match**: you get a 3-2-1 countdown, AUTO, the transition, TELEOP, then the ENDGAME warning, the buzzer and the results.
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
