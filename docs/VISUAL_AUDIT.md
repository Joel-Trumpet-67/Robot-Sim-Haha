# Visual audit: why REEFSCAPE / REBUILT looked worse than CRESCENDO

Compared in identical cameras (wide, field-level, robot close-up).

CRESCENDO works because structures are layered (trusses, chains, posts, colored accents), the
game pieces contrast with the carpet, and robots have dense mechanical detail.

## REBUILT (major rework)
Official references: 2026 manual figures 5-1 (arena), HUB, HUB exits, BUMP, TRENCH, DEPOT,
TOWER, OUTPOST, neutral FUEL setup (`firstfrc.blob.core.windows.net/frc2026/Manual/HTML/`).

| Problem (before) | Official design (target) |
|---|---|
| HUB = plain white box + band ("refrigerator") | Black box body with a teal REBUILT logo panel and AprilTags on top corners, a gray hexagonal funnel on top, and a tall angled tinted panel behind |
| BUMPS = flat colored rectangles | Wide alliance-colored trapezoid ramps (flat top) that form a continuous barrier row with the HUB and TRENCHES across the field |
| TRENCHES = black slabs | Alliance-colored frame at the guardrail with an overhead arm at 22.25" plus an AprilTag post |
| TOWER = white closet | Black wall with a REBUILT sign; black base plate; two red/blue uprights with three rungs (ladder) and gray support arms |
| DEPOT/OUTPOST = boxes | DEPOT: red/blue floor tray with 24 FUEL. OUTPOST: gray tube frame with a black V-chute and polycarb window |
| Robots = clear "aquarium" hopper | Real 2026 robots are low box hopper bots with opaque/black or team-colored side panels, graphics, top shooters, some climber masts |

## REEFSCAPE (improve, preserve what works)
Official references: 2025 manual figures (arena, REEF, REEF levels, BARGE, CAGES, NET, PROCESSOR, CORAL STATION).

| Problem (before) | Official design (target) |
|---|---|
| White central column inside the REEF | No column: open center with an alliance-colored glow; gray hexagonal base with AprilTags on each face |
| Purple sticks | Bright magenta pipes: vertical pipes from the base with L2/L3 branches at 35° and an outward jog to the vertical L4 |
| BARGE top = long colored slab | Solid gray box beam on gray lattice towers (ends + center); black mesh NET hanging in a sloped hammock; red/blue rectangular CAGES on chains |
| PROCESSOR/CORAL STATION = white boxes | Gray sheet-metal structures: processor with rounded opening and mesh panel; coral station with slanted chute and polycarb front |
| Elevators = flat frames | Real 2025 robots: tall elevator masts with carriages, end effectors, funnels, arms (see ROBOT_REFERENCES.md) |

## Resolution (current state)
Both fields were rebuilt to the targets above and re-checked in the same cameras as CRESCENDO
(`scripts` compare views: wide, field-level, robot close-up).

- **REBUILT:** continuous alliance-colored barrier row (TRENCH arm on its tent pylon at 22.25",
  15° BUMP ridges with orange-peel HDPE and fastener rows, HUB on an alliance skirt); black HUB with
  the season panel, AprilTags, lit top angles, hexagonal opening (corners toward the walls) and a
  translucent net; TOWER wall + base plate + powder-coated ladder and support arms; DEPOT barriers;
  OUTPOST chute, door and CORRAL slot. TOWER/DEPOT/OUTPOST/driver-station positions re-measured
  from the manual's top view. Robots: box hoppers at TRENCH height, as the 2026 photos show.
- **REEFSCAPE:** no center column; charcoal REEF base with AprilTags, gray L1 trough channel
  (L1 CORAL now sits in it), alliance-lit core, violet branches with joints. BARGE: truss from the
  62" line, gray plates and rails, NET hammocks with alliance ribs and end shields, three lattice
  towers, CAGES on chain links. PROCESSOR and CORAL STATIONS in gray sheet metal.
- **Robots:** all three rosters are real Championship robots modeled from photos
  (docs/ROBOT_REFERENCES.md) with the same kit and geometry density as the CRESCENDO benchmark.
