# Next steps (resume here)

Current milestone: **M4 REEFSCAPE** (then M5 REBUILT, M6 full test + deploy).

M3 (UI redesign) is done: `src/ui/Menus.ts` (title → season → robot (3D preview) → setup with
auto picker), `src/ui/Hud.ts` (scorebug, robot panel with held pieces/action/levels, minimap,
auto banner), `src/ui/Results.ts` (RP chips), season artwork `src/ui/art.ts`.

REEFSCAPE plan (see docs/RESEARCH.md for numbers):
1. `src/seasons/reefscape2025/{constants,field,pieces,rules,mechanisms,index}.ts` + `robots/`.
2. Field: 17.548 × 8.052 m, coral-station corners, REEF hexagons with 12 branches × L2–L4 + L1
   trough, BARGE across the center line with NET + 3 CAGES per alliance, PROCESSOR in the
   side wall. Rotational symmetry (`forAlliance` rotates 180°).
3. Pieces: CORAL (cylinder), ALGAE (ball); ALGAE start pinned on reef branches.
4. Mechanism: coral/algae modes (T toggles), level 1–4 keys, score = auto-align to nearest
   branch + elevator + place (pin coral on branch), algae → processor/net, deep/shallow climb.
5. Register in `src/seasons/index.ts` (SEASONS) + art id 'reefscape-2025' already exists.
