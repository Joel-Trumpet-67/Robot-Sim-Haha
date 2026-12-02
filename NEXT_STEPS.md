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
1. Capacity vs. the TRENCH. The physical pile holds about 59 FUEL under the net (52 of them below the
   555 mm wall top) because rigid balls pack at 93 % of their diameter. The binder says 85+ under the
   TRENCH, so the model under-packs. A full heap tops out at about 0.62 m. The robot grows with its heap
   (`extraHeight`), so it can drive under the TRENCH only with about 48 FUEL or fewer. Past about 59 the
   next FUEL waits in the intake's entry, while the HUD still counts to the binder's 79. The lattice version
   let more FUEL through. Choose: more foam squeeze (visible overlap between balls), a different trench rule
   for FUEL, or accept the lower count and show the real limit on the HUD.
2. Not modeled: the 1.5" bottom roller and the real kicker (omni wheels, ramp, "dolphin fin").

Workflow for the next robots: `docs/REBUILD_PLAYBOOK.md`.

Suggested next work (only when the owner asks):
1. Same physical piece handling for CRESCENDO NOTEs and REEFSCAPE CORAL/ALGAE (the components in
   `src/robot/mech` are season-agnostic), with an audit of those rosters against sources.
2. Per-robot refinements as better 2026 sources appear (1323 has only secondary sources; turret
   travel limits for 1323/5000 and several hood ranges are assumptions, listed in the manifest).
3. AI robots (alliance partners/opponents) driven by the AutoController.
4. Performance pass on real GPUs (merge static field meshes per material).
