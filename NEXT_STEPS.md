# Next steps (resume here)

Current milestone: **M3 UI redesign** (main menu → season select → robot select w/ 3D preview →
match setup (mode, alliance, station, auto routine) → HUD → results), then M4 REEFSCAPE, M5 REBUILT.

Immediate next action: rewrite `src/ui/MainMenu.ts` into a multi-screen flow (season cards with
SVG artwork from `SEASONS` metadata; robot grid from `season.robots`; auto picker from
`season.autos` filtered by `requires`). `main.ts` must load seasons via `loadSeason()` and
call `sim.setRobot()` when browsing robots. Keep `window.__sim` debug hook (tests use it).

Testing harness: `scripts/checks/*.js` are in-page check scripts; run with a Playwright
runner (see `scripts/smoke.mjs`), they use `window.__sim.sim`.
