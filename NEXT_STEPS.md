# Next steps (resume here)

**Current milestone:** M5 REBUILT (2026). REEFSCAPE is done and deployed.

Plan (values in docs/RESEARCH.md):
1. `src/seasons/rebuilt2026/constants.ts`: field 16.540 × 8.070 m, HUB 47" square at x=4.625
   (blue), top opening 72", BUMPS 73"×44.4"×6.5" with 15° ramps beside the hub, TRENCHES
   (22.25" clearance) from bump to guardrail, TOWER in the alliance wall between DS2/DS3 (rungs
   27/45/63"), DEPOT (24 FUEL), OUTPOST corner (HP chute), neutral-zone FUEL grid.
2. `pieces.ts`: FUEL ball 0.150 m, 0.215 kg, instanced rendering (`instanced` on the type).
3. `field.ts`, `rules.ts` (hub shift schedule: AUTO 20 s, TELEOP 140 s = 10 s transition + 4×25 s
   shifts + 30 s end game; auto winner's hub inactive in shifts 1 & 3; 3 s grace; FUEL 1 pt in an
   active hub; TOWER auto L1 15, teleop L1 10 / L2 20 / L3 30; RPs ENERGIZED 100, SUPERCHARGED
   360, TRAVERSAL 50; scored FUEL is re-launched out of the hub exits into the neutral zone).
4. `mechanisms.ts`: hopper capacity, multi-ball ground intake, turret/fixed shooter firing at
   a rate (lob into the top opening), tower climb to level 1–3.
5. Robots (5): 4414, 1323, 4065, 1538 (2026 champions), 2910 "Re•Blitz" (finalist, #1 seed):
   vary trench-capable (≤22") vs bump runners, turret vs fixed, hopper size, climb level.
6. `index.ts` + register in `src/seasons/index.ts`, `scripts/checks/rebuilt-roster.js`.
