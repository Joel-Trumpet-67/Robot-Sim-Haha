# Season status

## 2024 CRESCENDO: COMPLETE (released)
- Field: perimeter with SOURCE corners, alliance walls, SPEAKER (inclined opening + foam-dead
  hood), SUBWOOFER, AMP, STAGE (truss legs, chains, core, TRAP), tape, 11 NOTES.
- Rules: LEAVE, SPEAKER/AMP auto/teleop/amplified, AMPLIFICATION (2 banked → 10 s / 4 notes),
  PARK, ONSTAGE, TRAP, human-player SOURCE feed, MELODY/ENSEMBLE RP progress.
- Roster (5): Kestrel (original), Vortex/254 (turret + elevator), 1690-inspired (front-firing
  long range), 4522 AXL-inspired (elevator shooter, endgame), 321-inspired (WCD tank defense).
- Autos: Leave, Preload+Leave, 2-Note, 4-Note Wing (22 pts), Center Raid (17 pts). Verified
  for every eligible robot by `scripts/checks/crescendo-roster.js`.

## 2025 REEFSCAPE: IN PROGRESS (not registered, so not in the build)
Done (`src/seasons/reefscape2025/`): `constants.ts`, `geometry.ts` (reef faces, branch slots,
scoring poses, algae, stations, processor, cages, barge zone), `pieces.ts` (CORAL lathed tube,
ALGAE), `field.ts` (reefs with merged branch pipes, barge with nets + cages, processors,
coral stations, markings), `rules.ts` (full scoring + RPs + human-player coral feed).
TODO: `mechanisms.ts`, `robots/` (5), `index.ts`, register in `src/seasons/index.ts`, checks.

## 2026 REBUILT: NOT STARTED
Manual values in docs/RESEARCH.md (hub shifts, fuel, tower levels, bumps, trenches).
