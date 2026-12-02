# Next steps (resume here)

Current state: REBUILT's roster is the owner's ten-robot reference pack, each robot rebuilt from
its team's CAD/binder/photos with real mechanisms and physical FUEL handling (no teleporting).
Evidence manifest: docs/ROBOT_REFERENCES.md (2026 section). Checks: `scripts/checks/rebuilt-roster.js`
(per-robot deploy/contact/continuity/turret-vs-dumper/hood/bump/trench/climb/autos) and
`tests/rebuilt-mechanisms.test.ts` (geometry). CRESCENDO/REEFSCAPE were intentionally left as they
were (owner: no extra work beyond the ten robots).

**In progress: 4414 RIPCURRENT is being rebuilt from the team CAD, one subsystem at a time**
(owner's request; the owner supplies a dimensioned drawing per subsystem). Done: drivetrain +
intake + hopper walls + extending shell on the slide (structural bumper, binder "Bumpers." page; capacity still 0 because the open
front / extension and the dye rotor are not rebuilt yet) (`src/seasons/rebuilt2026/robots/ripcurrent4414.ts`: the drawing's numbers are constants at
the top, measured edges vs. assumed supports are separated). It has no hopper or shooter yet
(capacity 0, `shooter` omitted), so its scoop pushes FUEL but takes none and the scoring autos
are hidden for it. Next, when the owner sends the next drawing: the 1.5" bottom roller (latched down
between the bumper gaps), a ride-along extension bin, and the dye rotor (center assumed at robot center r 250 mm: move ROTOR_C/ROTOR_R and the
stadium funnels to the real numbers), then set hopper capacity, then the turret + shooter. For each, set `hopper.capacity`, `feeder` and
`shooter` back, and give the intake's `entry` path into the new hopper.

Suggested next work (only when the owner asks):
1. Same physical piece handling for CRESCENDO NOTEs and REEFSCAPE CORAL/ALGAE (the components in
   `src/robot/mech` are season-agnostic), with an audit of those rosters against sources.
2. Per-robot refinements as better 2026 sources appear (1323 has only secondary sources; turret
   travel limits for 1323/5000 and several hood ranges are assumptions, listed in the manifest).
3. AI robots (alliance partners/opponents) driven by the AutoController.
4. Performance pass on real GPUs (merge static field meshes per material).
