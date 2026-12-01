# Next steps (resume here)

Quality pass status: REBUILT and REEFSCAPE fields rebuilt from the official manual figures; all
three rosters contain 35 real Championship robots. Mechanism accuracy is now the top priority;
the open checklist is docs/MECHANISM_ACCURACY_AUDIT.md.

Suggested next work, in priority order:
1. **Complete the mechanism audit for every existing robot:** verify drives, intake contact and
   deployment, storage, scoring, turret, climber, and operation against team sources, competition
   footage, CAD, and binders. Correct each robot only with evidence; do not add roster entries.
2. Replace any inaccurate mechanism design and implement its physical movement and game-piece path.
   The shared intake transfer is an initial engine primitive, not completion of this requirement.
3. Validate each robot individually and update `docs/ROBOT_REFERENCES.md` plus
   `docs/MECHANISM_ACCURACY_AUDIT.md` as evidence is confirmed.
4. Only after the audit, resume AI robots, visual polish, and performance work.
