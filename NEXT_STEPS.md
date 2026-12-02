# Next steps (resume here)

Current state: REBUILT's roster is the owner's ten-robot reference pack, each robot rebuilt from
its team's CAD/binder/photos with real mechanisms and physical FUEL handling (no teleporting).
Evidence manifest: docs/ROBOT_REFERENCES.md (2026 section). Checks: `scripts/checks/rebuilt-roster.js`
(per-robot deploy/contact/continuity/turret-vs-dumper/hood/bump/trench/climb/autos) and
`tests/rebuilt-mechanisms.test.ts` (geometry). CRESCENDO/REEFSCAPE were intentionally left as they
were (owner: no extra work beyond the ten robots).

**4414 RIPCURRENT is rebuilt from the team CAD/binder** (`src/seasons/rebuilt2026/robots/ripcurrent4414.ts`):
drivetrain, rack-and-pinion compression intake (FUEL squeezed under the roller, lifted over the
bumper into the shell), structural-bumper hopper walls, extending shell, dye rotor + kicker tube
(owner's simplification of the real feeder) into a turret with a 3" copper flywheel, net on top.
Capacity 79 (modeled lattice; binder says 85+). Assumed: rotor at the robot center r 250 mm, deck
300 mm, flywheel 335 mm. The raised hood counts toward the robot's height (its top is 633 mm at the
lowest shooting angle), so a shooting robot is stopped by the TRENCH arm; stowed it drives under.
Next (owner request): physical FUEL inside the hopper (balls that settle, pile and roll against the
floor, walls and rotor instead of sliding into a lattice). Not modeled yet: the 1.5" bottom roller,
the real kicker (omni wheels, ramp, "dolphin fin"). Workflow for the next robots:
`docs/REBUILD_PLAYBOOK.md`.

Suggested next work (only when the owner asks):
1. Same physical piece handling for CRESCENDO NOTEs and REEFSCAPE CORAL/ALGAE (the components in
   `src/robot/mech` are season-agnostic), with an audit of those rosters against sources.
2. Per-robot refinements as better 2026 sources appear (1323 has only secondary sources; turret
   travel limits for 1323/5000 and several hood ranges are assumptions, listed in the manifest).
3. AI robots (alliance partners/opponents) driven by the AutoController.
4. Performance pass on real GPUs (merge static field meshes per material).
