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

## 2025 REEFSCAPE: COMPLETE (released)
- Field: REEFs (12 branches × L2–L4 + L1 trough, merged pipe mesh), BARGE (trusses, NET baskets,
  3 CAGES per alliance: deep/shallow), PROCESSORS in the side walls, CORAL STATION chutes,
  markings, staged CORAL+ALGAE on marks, 6 pinned ALGAE per REEF.
- Rules: LEAVE 3, CORAL L1–L4 auto/teleop values, PROCESSOR 6, NET 4, PARK 2, SHALLOW 6, DEEP 12,
  human-player CORAL feed, AUTO/CORAL/BARGE RP progress.
- Mechanisms: CORAL/ALGAE modes (T), level 1–4, auto-align to the nearest branch (swerve: hold
  heading while translating; tank: drive to point, then turn), ALGAE blocking + de-reefing,
  PROCESSOR roll-in, NET lob, deep/shallow climb.
- Roster (5): 1323 (L4 cycler), 2910 (elevator + arm all-rounder), 4272 (station-fed consistent),
  4414 (ALGAE launcher), 5026 (WCD tank, L1/L2 + defense). All inspired-by, labeled.
- Autos: Leave, 1 CORAL L1, 1 CORAL L4, 2 CORAL L4 (17 pts), 3 CORAL L4 (24 pts).
- Verified by `scripts/checks/reefscape-roster.js` (all pass).

## 2026 REBUILT: COMPLETE (released)
- Field: HUBs (hollow, open top, back net, status lights), BUMPS (15° ramps, drivable), TRENCHES
  (22.25" clearance, so only robots under 22" pass), TOWERS (rungs 27/45/63"), DEPOTS (24 FUEL),
  OUTPOSTS (human-player chute), ~380 neutral-zone FUEL (instanced rendering).
- Rules: FUEL 1 pt into an ACTIVE HUB. Shift schedule: AUTO, then TRANSITION 10 s, SHIFTS 1–4
  (25 s each; the AUTO winner is off in 1 and 3), then END GAME 30 s, with a 3 s grace. Scored
  FUEL is re-released from the HUB exits. TOWER: AUTO L1 15, TELEOP L1/L2/L3 10/20/30.
  RPs: ENERGIZED, SUPERCHARGED, TRAVERSAL. Outpost feed. AUTO-winner banner. HUB light pulse.
- Mechanisms: hopper capacity, multi-ball intake, turret/fixed shooter at a fire rate with a
  rim-clearing descending arc, pass, TOWER climb to L1–L3.
- Roster (5): 4414 (48-FUEL turret, L3), 1323 (12/s turret, L2), 4065 (21" trench runner),
  1538 (low tank, defense), 2910 Re•Blitz (armored all-rounder, L3).
- Autos (20 s): Preload, Depot Run, Neutral Raid (over the BUMP), Preload + TOWER L1.
- Verified by `scripts/checks/rebuilt-roster.js` (all pass).
