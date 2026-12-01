# Next steps (resume here)

All three seasons are complete and deployed. Suggested next work, in priority order:
1. **AI robots** (alliance partners and opponents) driven by the existing `AutoController`
   steps plus simple teleop behaviors. This makes red scores, HARMONY, defense and the REBUILT
   shift strategy meaningful. Simulation currently has one `robot`; generalize to `robots[]`.
2. A 6th robot per season (e.g. 1678 for CRESCENDO, 2073 for REEFSCAPE, 868 for REBUILT).
3. Fouls where cheaply detectable (e.g. REBUILT G407 shooting outside the alliance zone is
   already prevented; add pinning timers, zone violations).
4. Visual polish: robot pitch on BUMPS (visual only), crowd/arena variety per season.
5. Performance pass on real GPUs (merge static field meshes per material).
