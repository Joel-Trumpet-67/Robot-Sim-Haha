# Season status

## 2024 CRESCENDO: PLAYABLE (released; mechanism audit open)
- Field: perimeter with SOURCE corners, alliance walls, SPEAKER (inclined opening + foam-dead
  hood), SUBWOOFER, AMP, STAGE (truss legs, chains, core, TRAP), tape, 11 NOTES.
- Rules: LEAVE, SPEAKER/AMP auto/teleop/amplified, AMPLIFICATION (2 banked → 10 s / 4 notes),
  PARK, ONSTAGE, TRAP, human-player SOURCE feed, MELODY/ENSEMBLE RP progress.
- Roster (11 real 2024 robots): Daly champions 1690, 4522 AXL, 9432, 321; Einstein finalists 254
  Vortex, 1323, 294, 1189; Einstein 6328, 2056 Low Key, 987 (1678 skipped: no usable photo).
- Autos: Leave, Preload+Leave, 2-Note, 4-Note Wing (22 pts), Center Raid (17 pts). Verified
  for every eligible robot by `scripts/checks/crescendo-roster.js`.

## 2025 REEFSCAPE: PLAYABLE (released; mechanism audit open)
- Field: REEFs (12 branches × L2–L4 + L1 trough, merged pipe mesh), BARGE (trusses, NET baskets,
  3 CAGES per alliance: deep/shallow), PROCESSORS in the side walls, CORAL STATION chutes,
  markings, staged CORAL+ALGAE on marks, 6 pinned ALGAE per REEF.
- Rules: LEAVE 3, CORAL L1–L4 auto/teleop values, PROCESSOR 6, NET 4, PARK 2, SHALLOW 6, DEEP 12,
  human-player CORAL feed, AUTO/CORAL/BARGE RP progress.
- Mechanisms: CORAL/ALGAE modes (T), level 1–4, auto-align to the nearest branch (swerve: hold
  heading while translating; tank: drive to point, then turn), ALGAE blocking + de-reefing,
  PROCESSOR roll-in, NET lob, deep/shallow climb. Over-bumper intakes now have deployment motion
  and intake-to-storage piece travel; CORAL placement now travels from the effector to the branch.
  Other mechanism fidelity and scoring paths still need the roster audit.
- Field (rebuilt from manual figures): charcoal REEF bases with AprilTags and the L1 trough
  channel, alliance-lit cores; BARGE truss with gray plates, NET hammocks, alliance ribs, three
  lattice towers (mid-field tower is solid), CAGES on chains; sheet-metal PROCESSOR/STATIONS.
  NET shots now lob over the rail.
- Roster (12 real 2025 robots): champions 1323, 2910, 4272, 5026; Johnson finalists 1690, 4414,
  5166; division captains 2056, 118, 1768, 4946, 8044.
- Autos: Leave, 1 CORAL L1, 1 CORAL L4, 2 CORAL L4 (17 pts), 3 CORAL L4 (24 pts).
- Verified by `scripts/checks/reefscape-roster.js` (all pass).

## 2026 REBUILT: PLAYABLE (released; mechanism audit open)
- Field: HUBs (hollow, open top, back net, status lights), BUMPS (15° ramps, drivable), TRENCHES
  (22.25" clearance, so only robots under 22" pass), TOWERS (rungs 27/45/63"), DEPOTS (24 FUEL),
  OUTPOSTS (human-player chute), ~380 neutral-zone FUEL (instanced rendering).
- Rules: FUEL 1 pt into an ACTIVE HUB. Shift schedule: AUTO, then TRANSITION 10 s, SHIFTS 1–4
  (25 s each; the AUTO winner is off in 1 and 3), then END GAME 30 s, with a 3 s grace. Scored
  FUEL is re-released from the HUB exits. TOWER: AUTO L1 15, TELEOP L1/L2/L3 10/20/30.
  RPs: ENERGIZED, SUPERCHARGED, TRAVERSAL. Outpost feed. AUTO-winner banner. HUB light pulse.
- Mechanisms: hopper capacity, multi-ball intake, turret/fixed shooters, a distinct 2910 dumper
  configuration, pass, TOWER climb to L1–L3. Intake-to-storage travel now animates; detailed
  mechanism sources and piece paths remain under audit.
- Field (rebuilt from manual figures): alliance-colored TRENCH/BUMP/HUB barrier row, black HUB
  with season panel, lit top angles, hex opening and net; ladder TOWER on its wall; DEPOT and
  OUTPOST per the figures; TOWER/DEPOT/OUTPOST/driver stations re-measured from the top view.
- Roster (12 real 2026 robots): Daly champions 4414, 1323, 4065, 1538; Newton finalists 2910
  Re-Blitz, 2046, 868; Einstein 254, 6800 Downpour, 1690 Kepler, 1678 Limestone, 2056.
  Most are TRENCH-height box hoppers, as in the photos.
- Autos (20 s): Preload, Depot Run, Neutral Raid (over the BUMP), Preload + TOWER L1.
- Verified by `scripts/checks/rebuilt-roster.js` (all pass).
