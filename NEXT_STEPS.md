# Next steps (resume here)

Current state: REBUILT's roster is the owner's ten-robot reference pack, each robot rebuilt from
its team's CAD/binder/photos with real mechanisms and physical FUEL handling (no teleporting).
Evidence manifest: docs/ROBOT_REFERENCES.md (2026 section). Checks: `scripts/checks/rebuilt-roster.js`
(per-robot deploy/contact/continuity/turret-vs-dumper/hood/bump/trench/climb/autos) and
`tests/rebuilt-mechanisms.test.ts` + `tests/pile.test.ts` (geometry and physical FUEL). CRESCENDO/REEFSCAPE
were intentionally left as they were (owner: no extra work beyond the ten robots).

**4414 RIPCURRENT is rebuilt from the team CAD/binder** (`src/seasons/rebuilt2026/robots/ripcurrent4414.ts`):
drivetrain, rack-and-pinion compression intake (FUEL squeezed under the roller, lifted over the bumper
into the shell), structural-bumper hopper walls, extending shell, dye rotor + kicker tube (owner's
simplification of the real feeder) into a turret with a 3" copper flywheel, net on top, and a raised
hood that counts toward the robot's height (a shooting robot is stopped by the TRENCH arm; stowed it
drives under).

FUEL in its hopper is physical (`src/robot/mech/pile.ts`, opted into with `HopperSpec.pile`): balls fall,
settle, roll down the funnels and sloped floor onto the dye rotor, are carried round by its spin and
fins to the kicker inlet, and slosh when the robot accelerates or turns. Other robots still use the
lattice (`HopperSpec.bins`) until they are rebuilt.

Assumed (not in the binder): rotor center at the robot center, rotor r 250 mm (disc 242 mm), hopper
floor 100 mm, floor slope about 0.2 (11°), turret bearing deck 410 mm, wall top 555 mm, net 715 mm.

**Open decisions for the owner:**
1. Capacity vs. the binder (85+ under the TRENCH). Fed through the intake's mouth, the physical pile stops at
   about 32 FUEL: the heap reaches the mouth (about 300 mm up at the front, where the intake's entry points
   sit). About 15 more wait in the intake's path, then the intake refuses FUEL ("Intake jammed" on the HUD):
   48 in all. The heap stays at about 0.41 m, under the 555 mm wall top, so the robot still passes under the
   TRENCH (checked). The earlier "59" came from placing balls by hand above the mouth, which the intake cannot
   feed. The entry points (`INTAKE.entry` in `src/seasons/rebuilt2026/robots/ripcurrent4414.ts`) are not
   measured: if the real mouth is higher or further back, the capacity rises. Choose: measure the mouth on the
   CAD (it decides the limit), or accept 48 and show that limit on the HUD.
2. Not modeled: the 1.5" bottom roller and the real kicker (omni wheels, ramp, "dolphin fin").

Workflow for the next robots: `docs/REBUILD_PLAYBOOK.md`.

Suggested next work (only when the owner asks):
1. Same physical piece handling for CRESCENDO NOTEs and REEFSCAPE CORAL/ALGAE (the components in
   `src/robot/mech` are season-agnostic), with an audit of those rosters against sources.
2. Per-robot refinements as better 2026 sources appear (1323 has only secondary sources; turret
   travel limits for 1323/5000 and several hood ranges are assumptions, listed in the manifest).
3. AI robots (alliance partners/opponents) driven by the AutoController.
4. Performance pass on real GPUs (merge static field meshes per material).
