# Project status

**Live:** https://joel-trumpet-67.github.io/Robot-Sim-Haha/
**Last released build:** green. Typecheck clean, 14 unit tests, and a 397-check three-season smoke
test (menu flow, driving, all 35 roster robots and their autos, rules, full match, results).
Current mechanism-fidelity changes are in progress and have not yet been validated or released.

## Seasons
CRESCENDO 2024, REEFSCAPE 2025 and REBUILT 2026 are all playable and complete for single-robot play
(see SEASON_STATUS.md). 35 real Championship robots (11/12/12), each modeled from public photos
with a reference record in docs/ROBOT_REFERENCES.md. REEFSCAPE and REBUILT fields rebuilt from
the official manual figures (docs/VISUAL_AUDIT.md).

## Working systems
- **Engine:** season plugin contract (`src/seasons/types.ts`, `src/robot/mechanism.ts`) and lazy
  season chunks.
- **Drivetrains:** swerve and WCD tank on the shared wheel-contact solver.
- **Robot kit:** `src/robot/kit.ts` + `parts.ts` + `graphics.ts` (team panels, smoked polycarb,
  sector gears, LED bars), plus season helpers in `seasons/*/robots/common.ts` (`def2024/25/26`,
  box-truss arms, lattice towers, box hoppers, hood shooters).
- **Autonomous:** routine engine. Mechanism drive assists (auto-align; tank-aware in REEFSCAPE).
- **Pieces:** pooled, instanced (FUEL), pinning (CORAL on branches, REEF ALGAE), stale-contact-safe.
- **Mechanism fidelity:** roster-wide audit is open in `docs/MECHANISM_ACCURACY_AUDIT.md`.
  Intake transfers now move visible pieces over time; 2026 Team 2910 is corrected from turret to
  dumper per owner correction. Per-robot mechanism evidence and scoring-path behavior remain
  incomplete.
- **UI:** title, season select (SVG art), robot select (3D preview), match setup with an auto
  picker, HUD (scorebug, robot panel, capacity bar, level selector, minimap, banners), results
  with RPs.

## Known gaps
- Single robot on the field: no AI partners or opponents (red score stays 0); no fouls.
- Robots can't tip; climbs are kinematic lifts.
- Shooter/elevator/dumper and held-piece storage paths are not yet source-verified for all 35
  robots; some scoring paths still release from simplified mechanism exit points.
- Intake contact currently uses robot-frame contact bounds, not per-robot Rapier sensor geometry;
  stored pieces use the existing visual cargo proxies rather than individual physics bodies.
- Frame rate only verified in software rendering (lower Shadows on slow GPUs).
