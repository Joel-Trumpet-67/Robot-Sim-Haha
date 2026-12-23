# Next steps (resume here)

Current state: REBUILT's roster is the owner's ten-robot reference pack, each robot rebuilt from
its team's CAD/binder/photos with real mechanisms and physical FUEL handling (no teleporting).
Evidence manifest: docs/ROBOT_REFERENCES.md (2026 section). Checks: `scripts/checks/rebuilt-roster.js`
(per-robot deploy/contact/continuity/turret-vs-dumper/hood/bump/trench/climb/autos) and
`tests/rebuilt-mechanisms.test.ts` (geometry). CRESCENDO/REEFSCAPE were intentionally left as they
were (owner: no extra work beyond the ten robots).

**In progress: 4414 RIPCURRENT now runs on the owner's model** (`ripcurrent4414.glb`, branch
`claude/zen-knuth-18wkh8`). It drives, intakes, stores loose FUEL, feeds through the dye rotor and shoots
from the turret in a quick look at the game. The owner said testing can wait, so still to do, before
deploying to GitHub Pages:
1. Run `npm test`, then `npm run build && npm run smoke`. Nothing has run since the swap except the
   typecheck. Watch TRENCH clearance (22.14" tall under 22.25"), autos, and BUMP crossing.
2. Tune the hopper: a full load drained at about 11 FUEL/s in a bench run, below the 14/s target.
3. Add unit tests that compare the numbers in `ripcurrent4414.ts` with the model's nodes and check
   that the FUEL path stays clear of its parts.

Suggested next work (only when the owner asks):
1. Same physical piece handling for CRESCENDO NOTEs and REEFSCAPE CORAL/ALGAE (the components in
   `src/robot/mech` are season-agnostic), with an audit of those rosters against sources.
2. Per-robot refinements as better 2026 sources appear (1323 has only secondary sources; turret
   travel limits for 1323/5000 and several hood ranges are assumptions, listed in the manifest).
3. AI robots (alliance partners/opponents) driven by the AutoController.
4. Performance pass on real GPUs (merge static field meshes per material).
