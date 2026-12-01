# Research notes (source of truth for season implementations)

Sources: official FIRST game manuals (HTML), FRC Events / FIRST press releases. Values are
nominal manual numbers; items marked (est.) are our estimates where the manual text was not
explicit (the official CAD/field drawings are authoritative).

## 2024 CRESCENDO (implemented)
See `src/seasons/crescendo2024/constants.ts`.
Championship winners: 1690 Orbit, 4522 Team SCREAM, 9432 Team 8-Bit, 321 RoboLancers
(RoboLancers noted for strong defense). Finalists included 254 (robot "Vortex": under-bumper
full-width intake, turreted adjustable shooter, elevator for AMP/TRAP/SOURCE, winch climber),
1323, 294. 1678 won Archimedes + the division autonomous award. 4522 "AXL": under-bumper
intake, all game tasks.

## 2025 REEFSCAPE
- Field 17.548 m × 8.052 m (57'6-7/8" × 26'5"). Guardrail 20" tall. Rotationally symmetric.
- REEF: hexagon 65.5" (1.664 m) across flats (apothem 0.832 m), nearest face 12 ft from the
  alliance wall → center x = 4.489 m (blue), y = W/2. REEF ZONE hexagon 7'9.5" face-to-face.
  - 2 pipes per face, 13" (0.330 m) apart; pipe 1-1/4" sch40 (1.66" OD).
  - L1 trough front edge 18" (0.457 m). L2 top 31.875" (0.810 m) and L3 top 47.625" (1.210 m)
    angled 35° up; L4 vertical, top 72" (1.829 m).
  - ALGAE: 6 staged per REEF, resting on branch pairs (alternating low/high faces).
- CORAL: 11.875" long, 4.5" OD foam-core PVC, 0.5–0.8 kg. ALGAE: 16.25" ball.
- Staged on 3 CORAL MARKS per side: CORAL upright with ALGAE on top, x = 48" from wall,
  y = W/2 and W/2 ± 72" (est. positions).
- CORAL STATIONS: 4 (corners of alliance walls), 55° chute, opening 6'4" × 7" at 3'1.5"
  (0.953 m). Corner cut approx (1.751, 0) → (0, 1.274) (est. from AprilTag poses).
- PROCESSOR: in the guardrail, opening 28" × 20" at 7" height. Blue at x ≈ 5.99 m on the
  y = 0 wall; red rotated (x ≈ 11.56, y = W). Algae → 6 pts, then goes to opposing HP.
- BARGE on the center line across the field: truss 5'2" high, 8'5" tall; NET (one per
  alliance) lowest point 6'4" (1.93 m), 4' × 12'. CAGES: 3 per alliance, centers 1.05 /
  2.14 / 3.24 m from mid-field along the barge; shallow bottom 30-1/8" (0.765 m), deep
  bottom 3-1/8" (0.079 m). BARGE ZONE 3'10" × 12'2.5" per alliance. Our layout: blue
  cages/net on the y > W/2 half (rotational symmetry for red) (est.).
- ROBOT STARTING LINE: between REEF and BARGE, 7'4" from the REEF.
- Timing: AUTO 15 s, TELEOP 2:15, endgame cue at 0:20. 1 CORAL preload.
- Points AUTO/TELEOP: LEAVE 3/-; CORAL L1 3/2, L2 4/3, L3 6/4, L4 7/5; ALGAE processor 6,
  net 4; PARK 2, SHALLOW CAGE 6, DEEP CAGE 12. Fouls minor 2, major 6.
- RP: AUTO (all leave + ≥1 coral in auto), CORAL (≥7 coral on each level; 3 levels with
  coopertition), BARGE (≥16 barge pts). Robot holds max 1 CORAL + 1 ALGAE.
- Robot: start height ≤ 3'6", extension ≤ 18".
- Championship 2025: winners 2910 Jack in the Bot, 1323 MadTown, 4272 Maverick (+5026 Iron
  Panthers); finalists 2073 EagleForce, 4414 HighTide, 1690 Orbit.

## 2026 REBUILT
- Field 16.54 m × 8.07 m (651.2" × 317.7"). Symmetric about the CENTER LINE.
- HUB: 47" × 47" square, one per alliance, centered in the field width, alliance zone
  158.6" deep → hub center x ≈ 182.1" (4.625 m) from its wall (est.). Hexagonal top opening
  41.7", front edge 72" (1.829 m). 4 base exits release scored FUEL into the NEUTRAL ZONE.
- BUMPS: 73" × 44.4" × 6.513" high, 15° ramps both sides, either side of the HUB.
- TRENCHES: 65.65" × 47" × 40.25", from guardrail to bump; clearance under 50.34" × 22.25"
  (0.565 m) → only short robots pass under.
- TOWER: built into the alliance wall between DS2 and DS3; 49.25" W × 45" D × 78.25" H;
  uprights 72.1" tall, 32.25" apart; RUNGS at 27" (LOW), 45" (MID), 63" (HIGH).
  LEVEL 1 = off the ground; LEVEL 2 = bumpers above LOW rung; LEVEL 3 = above MID rung.
- DEPOT: 42" × 27" along the alliance wall, 24 FUEL. OUTPOST (corner, human player): chute
  with 24 FUEL, feed opening 31.8" × 7" at 28.1" height; CORRAL at floor.
- FUEL: 5.91" (0.150 m) yellow foam ball, 0.20–0.23 kg. 504/match: 24 per depot, 24 per
  outpost, ≤8 preload per robot, rest (~360–408) in the NEUTRAL ZONE (~206" × 72" box).
- Timing: AUTO 20 s; TELEOP 140 s = TRANSITION 10 s + SHIFTS 1–4 (25 s each) + END GAME 30 s.
- HUB activity: both active in AUTO, TRANSITION, END GAME. AUTO winner (more fuel; tie =
  random) has its HUB inactive in SHIFT 1 & 3, active in 2 & 4; opponent opposite.
  3 s grace after deactivation and after 0:00. Lights pulse 3 s before deactivation.
- Points: FUEL 1 per fuel in an ACTIVE hub (0 inactive). TOWER: AUTO L1 15 (max 2 robots);
  TELEOP L1 10, L2 20, L3 30 (one level per robot). No LEAVE points. Fouls minor 5, major 15.
- RP (regional): ENERGIZED ≥100 active-hub fuel, SUPERCHARGED ≥360, TRAVERSAL ≥50 tower pts.
- Robot: height ≤ 30" (0.762 m) always; extension ≤ 12"; ≤ 8 fuel preload; unlimited control.
- Championship 2026: winners 4414 HighTide, 1323 MadTown, 4065 Nerds of Prey, 1538 Holy
  Cows; finalists 2910 Jack in the Bot (rebuilt their robot mid-season), 2046 Bear Metal,
  868 TechHOUNDS, 4206 Robo Vikes.
