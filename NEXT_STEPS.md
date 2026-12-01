# Next steps (resume here)

Quality pass status: REBUILT and REEFSCAPE fields rebuilt from the official manual figures; all
three rosters replaced with real Championship robots (35 total, see docs/ROBOT_REFERENCES.md).

Suggested next work, in priority order:
1. **Robot fidelity, one robot at a time:** compare each model against its reference photo/video in
   the showcase camera and refine details (e.g. 2024 1690 arm, 2026 254 shooter once a source shows
   it). Update the robot's row in docs/ROBOT_REFERENCES.md when a capability is verified.
2. Fill remaining roster slots only with real robots that have usable references (2024: 1678 needs a
   photo/video source).
3. **AI robots** (alliance partners and opponents) driven by the existing `AutoController` steps.
   Simulation currently has one `robot`; generalize to `robots[]`.
4. Visual polish: robot pitch on BUMPS (visual only), crowd/arena variety per season.
5. Performance pass on real GPUs (merge static field meshes per material).
