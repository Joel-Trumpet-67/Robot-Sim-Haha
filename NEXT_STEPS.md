# Next steps (resume here)

Current state: REBUILT's roster is the owner's ten-robot reference pack, each robot rebuilt from
its team's CAD/binder/photos with real mechanisms and physical FUEL handling (no teleporting).
Evidence manifest: docs/ROBOT_REFERENCES.md (2026 section). Checks: `scripts/checks/rebuilt-roster.js`
(per-robot deploy/contact/continuity/turret-vs-dumper/hood/bump/trench/climb/autos) and
`tests/rebuilt-mechanisms.test.ts` + `tests/pile.test.ts` (geometry and physical FUEL). CRESCENDO/REEFSCAPE
were intentionally left as they were (owner: no extra work beyond the ten robots).

**Superstructure detail (owner):** shared builders now draw framed hopper panels (rails, gussets, bolts), laced woven
nets, roller assemblies (hex shaft, flanged bearings, pulleys/belts, motor mounts), CNC link plates, and a turret/rotor
broken into ring gear + yaw drive, two-stack flywheel with belts, hood sector gear + pinion, camera crossbar, vaned
rotor on a hub. Applied to all REBUILT robots via the shared builders; 1323 uses black framing. Physics unchanged.
Open: 1323's front box has no visible tie down to the racks at its back corners (it rides on the head at the front).

**Turret redesign (owner, GreyT-style proportions):** `turretShooterModel` now builds compact pocketed side plates
(rounded hull of the bosses they carry: flywheel bearing, hood pinion/motor, flywheel motor, camera, kicker) flush on
the rotating plate; the hood pivots on the flywheel shaft, its drive-side plate carries a fine-pitch internal gear
segment run by a small pinion inside the hood's swing; flywheel motors sit over the turret axis; a low Limelight-style
case with a lens barrel is recessed at the front under a tie. `turretSweep()` measures what the turret sweeps above a
height (all hood angles) and `netTop(..., hole)` cuts the net round it (1323, 2056, 1690). 2056's turret now sweeps
7.09" against 7.3" to its side walls. Stowed (not shooting), each hood folds down level with the robot's top line (`turretHoodStow`), and a hood raised to
shoot counts toward the robot's height through `hoodTop` (`turretHoodTop`, same geometry as the model), so it can't
shoot its way under the TRENCH. The model's resting pose is the stowed hood.

**Look pass, Dec 2026 (owner: "tbh it looks horrible" ... "with this knowledge it better be better" than FRSim):**
FRSim's shipped bundle was read for its approach and values only (no code or assets): Three.js + Rapier like ours,
robots built from parts traced off team CAD, PBR finish table, RoomEnvironment reflections. Done here:
lights in FRSim's proportions (hemisphere 0.75, ambient 0.45, sun 2.1); per-finish reflection strength (the finish pass
sets each material's own environment map, since three.js otherwise forces one strength on all); clear polycarbonate
drawn as glass (no diffuse colour, reflections added at full strength, no shadow), which removed the frosted grey band
along the field perimeter; lumpy foam FUEL; darker crowd with human proportions; menu camera sways around a chosen open
view per season (`showcaseView`) instead of circling through the perimeter, and frames the robot right of the title;
4414 turret support plate + smoked walls + silver SRPP from the team's CAD renders; 254 blue side truss rails from the
team photo; 2910 dark flat-bar hopper framing bolted along every edge from its binder CAD renders (the binder's
renders, in the Re•Blitz tech binder linked in the manifest, also show the green indexer wheels, grey 4" drum
with white end caps, black hood plate and the pocketed side plates, which the model already has). Look-dev screenshots: `npm run build && npm run shots` (`scripts/shots.mjs`: VIEWS, MENUS, SWAY, SEASON).
Next for the look (biggest gap to FRSim now): trace more visible plates from each team's CAD renders, robot by robot
(1678, 6329, 1690, 7769, 5000 and 2056 published CAD or binder renders; see the manifest).
Roster check, stow input: a stay-out intake stalls against a full heap at a point that depends on everything run before
(chaotic), so `rebuilt-roster.js` counts the stalls the mechanism reports (`stats.stalls`) and then empties the hopper
and requires the intake to come in; the number of checks grows by one for each intake that stalled in that run.

**Look (owner: "make it look like frsim"):** clean, bright, saturated style: Neutral tone mapping, low reflection-map
intensity, strong even hemisphere fill, no bloom, softer AO; charcoal speckled carpet; glossier saturated FUEL. 1323:
near-black smoked hopper walls and a triangulated blue lattice deck round the turret ring. Style only (no frsim assets).

**Realism pass (owner: "make it about 50% more realistic"):** renderer and shared materials only, no model
geometry changed: arena reflection map, ambient occlusion + bloom (pause menu "Lighting effects"), roughness/brushing
finish on every robot and field material, radiused 2x1 tube with recessed holes, bumper weave, tire tread relief, foam
FUEL, venue (seat rows, rails, seated crowd, hall walls, box-truss light rigs). Possible next: real-time
reflections are not used; per-robot detail (fasteners, wiring) would be the next level if the owner wants it.

**4414 RIPCURRENT is rebuilt from the team CAD/binder** (`src/seasons/rebuilt2026/robots/ripcurrent4414.ts`):
drivetrain, rack-and-pinion compression intake (FUEL squeezed under the roller, lifted over the bumper
into the shell), structural-bumper hopper walls, extending shell, dye rotor + kicker tube (owner's
simplification of the real feeder) into a turret with a 3" copper flywheel, net on top, and a raised
hood that counts toward the robot's height (a shooting robot is stopped by the TRENCH arm; stowed it
drives under).

FUEL in its hopper is physical (`src/robot/mech/pile.ts`, opted into with `HopperSpec.pile`): balls fall,
settle, roll down the funnels and sloped floor onto the dye rotor, are carried round by its spin and
fins to the kicker inlet, and slosh when the robot accelerates or turns. FUEL that touches the running
intake is taken in and goes into the hopper until the heap is physically jammed (owner: no set number; about 115-125). The net covers the whole robot except
the turret, and the intake slides stay out until the driver brings them in (V / controller L3). Other robots still use the
lattice (`HopperSpec.bins`) until they are rebuilt.

Assumed (not in the binder): rotor center at the robot center, rotor r 250 mm (disc 242 mm), hopper
floor 100 mm, floor slope about 0.2 (11°), turret bearing deck 410 mm, wall top 555 mm, net heap ceiling 610 mm (low dome, owner),
and the intake's entry points (open decision 1).

**Open decisions for the owner:**
1. Intake mouth and capacity. The intake's entry points (`INTAKE.entry` in `src/seasons/rebuilt2026/robots/ripcurrent4414.ts`)
   are not measured against the CAD. The path runs under the hopper's front corners (the floor is 100 mm and rises
   toward the side walls) before it rises into the heap, so a ball joins the heap only once it is above the floor.
   The hopper holds what physically fits (owner); brought in, the intake stops against a full heap. Choose: measure the
   mouth on the CAD and move the entry points (and the floor, if the CAD shows it), or accept this geometry and
   state it on the robot's card.
2. Not modeled: the 1.5" bottom roller and the real kicker (omni wheels, ramp, "dolphin fin").

**HighTide intake on the roster (owner):** 254, 7769, 1323, 2056, 1690 and 5000 now use 4414's intake
(`src/seasons/rebuilt2026/robots/hightideIntake.ts`, one module shared with 4414, placed on each robot's
bumper face). 1678, 2910 and 6329 keep their own intakes (owner). Fitted per robot (assumed, in the
manifest): rack spacing, stroke (254: 220 mm, the rest 4414's 306 mm), the ball path's end in the hopper, and
the intake-mounted wall (2056) / nets (5000) moved in front of the head. Their lattice hoppers keep FUEL
inside the racks (`BoxBin.keepOut`), so their capacities went down (254 65, 7769 50, 1323 49, 2056 61,
1690 42, 5000 32). Open: whether to give those six robots physical piles like 4414 and grow their hoppers
back to the teams' numbers.

**254 rebuild, step by step like 4414 (owner):** chassis + HighTide intake + black polycarbonate
side panels + black front and side panels on the intake (ride on the slide) + roller floor (battery
flat under it, `ElectronicsSpec.batteryFlat`) + drum shooter high at the back fed by a 70° roller
ramp, shooting away from the hopper, with an articulating hood (46-66°, `hoodTop`, per-robot
`ShooterBase.hoodMap`; `DrumShooter.wrapFrom` sets where FUEL meets the drum). Hopper + shooter are
simulated again (owner: to test the shooter). Its hopper is now physical loose FUEL (`pile.ts`, the
same physics as 4414; owner: "the physics is wrong") on a roller-floor conveyor (`PileSpec.conveyor`)
with a roof slab under the hood (`roofs`), a 4-wide line inlet at the ramp foot (`inlet.halfW`, each
lane takes the ball nearest it), the stowed roller as a ledge and its motors solid (`ledges`, `blocks`,
`hightideBlocks`). No set capacity on pile hoppers (owner): FUEL joins only where the heap can make room; full, the intake rolls its queue back out and a stay-out intake stops against the heap (254 about 50-55, team 70+). Loose FUEL can no longer sit under a stopped/full roller (a stop at the head front). 4414: FUEL rests
on the bumper top and the intake roller instead of inside them (owner). Preloads settle as they drop in.
Waiting on the owner.

**Rebuilding the rest from public research (owner: "research, and try to your best judgement to build the
rest"):** one robot at a time, each with a physical pile hopper (no set number), real feeder and shooter,
deployed after each. Done: **2056** (binder + drawing package: roller floor, diagonal two-belt singulator →
quarter pipe → feed wheels up through a turret 5.25" back / 7.25" right; about 85 FUEL by physics; assumed
details in the manifest); **1690** (CAD-release team replies + photos: roller floor → one channel with a powered
vertical roller → C ramp and kickers up through the turret's 8" bearing; front wall rides on the intake; about
80-90 FUEL by physics); **7769** (coach replies + CAD render: 105T belt floor → two chambers, green static lower
wheels, blue 4" stealth stacks, static hood; about 80-85 by physics). **5000** (binder text: dye rotor in a low bowl, inverted
pancake turret 420°, dual intakes whose ends of the hopper both ride out (`PileSpec.backRide`, mirrored ledges and
`hightideBlocks`), `IntakeSpec.pathHalfW`; about 10 stowed, 75-80 with both intakes out). Pile speed cap: no ball moves
more than `MAX_V · dt` in one step, contact corrections included. The roster's shooting check now expects what was
loaded (at least 8). **1323** (photos only, low confidence: blue lattice deck over the back carrying the turret,
dye rotor under it, rope net over the front, front MADTOWN box rides on the intake; about 73-80 by physics). All five
rebuilds done; next: better sources for 1323 if the team publishes any.

**Previously (owner, waiting on drawings):** the side panels, hoppers and shooters of 7769, 1323, 2056,
1690 and 5000 do not match the real robots (owner). Rebuild them from the owner's drawings, one
subsystem per drawing, as 4414 was (playbook). Keep the HighTide intake and the nets as they are (owner:
those look right). Per robot order: frame + side panels / hopper walls, then the feeder, then the
shooter (turret or drum), then the climber where confirmed.

Workflow for the next robots: `docs/REBUILD_PLAYBOOK.md`.

Suggested next work (only when the owner asks):
1. Same physical piece handling for CRESCENDO NOTEs and REEFSCAPE CORAL/ALGAE (the components in
   `src/robot/mech` are season-agnostic), with an audit of those rosters against sources.
2. Per-robot refinements as better 2026 sources appear (1323 has only secondary sources; turret
   travel limits for 1323/5000 and several hood ranges are assumptions, listed in the manifest).
3. AI robots (alliance partners/opponents) driven by the AutoController.
4. Performance pass on real GPUs (merge static field meshes per material).
