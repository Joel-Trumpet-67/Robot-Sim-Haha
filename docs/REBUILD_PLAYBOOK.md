# Robot rebuild playbook (from the 4414 RIPCURRENT rebuild)

How to rebuild a roster robot from its team CAD / binder, one subsystem at a time, so the result
matches the owner's expectations on the first try. Read with `CLAUDE.md` (the rules) and
`docs/ROBOT_REFERENCES.md` (the evidence manifest).

## Rules (from CLAUDE.md, applied every time)
- Real robots only; every robot has a manifest row with confirmed vs. assumed details.
- Mechanical authenticity: only the robot's real mechanisms (turret only if it has one, real
  intake type and motion, hopper only if it has one). Game pieces never teleport: captured on
  roller contact, carried along the mechanism, released through the real exit.
- Define mechanism geometry once and use it for both the model and the simulation.
- Procedural parts from `src/robot/parts.ts` (drilled tube, pocketed plates, rivets, rounded
  bumpers). No primitive boxes, no hyper-real CAD. No sponsor logos (team and robot names only).
- SI units internally; the drawing's numbers become named constants at the top of the robot file.
- Keep `NEXT_STEPS.md`, `PROJECT_STATUS.md` and the manifest current; commit every milestone.

## Workflow per subsystem
1. **Read the source page line by line.** Every bullet on the binder/CAD page becomes a modeled
   part or a written note (".090 bent aluminum" → skin thickness; "corner cutouts for
   breaker/RSL/radio" → access windows; "doubled 1/4 in. racks" → two laminated plates).
2. **Separate measured from assumed.** Drawing/binder numbers go under a "Measured" comment;
   anything read off a render goes under "Assumed" with the reason, and into the manifest.
3. **Check constraints before choosing any guessed size:** TRENCH height (< 565 mm if the robot
   was trench-capable), stowed parts inside the frame / walls / chamfers, nothing passing through
   the bumper during motion, no part cutting through another (racks, motors, belts, walls).
4. **Moving parts ride on their mechanism** (e.g. the extending hopper shell is parented to the
   intake slide, so it deploys and stows with it; a hopper bin that extends uses `ride`).
5. **Render before claiming done.** Headless screenshot of the robot deployed and stowed (Vite
   dev server + Playwright, import the robot module and call `buildModel`, drive `intake0`).
   Then `npm run typecheck` and `npx vitest run`. The full `npm run smoke` takes 20-30 min: run it
   occasionally, in the background.
6. **Commit and push after each piece.** Deploy with `npm run deploy` when asked (GitHub Pages
   serves the built `gh-pages` branch; viewers must hard-refresh, the page is cached ~10 min).

## How the owner's requests work best
- One subsystem per message, with its binder/CAD page attached.
- Alignment fixes name a **reference edge and a direction**: "front face flush with the front
  edge of the intake's carbon guard" is unambiguous; "line up with the carbon fiber" is not
  (there were three carbon pieces). Ask a clarifying question when it is ambiguous.
- Say which **state**: deployed or stowed. A tilted slide (4414: 5°) moves parts up/down as well
  as in/out, so something aligned in one state is off in the other.
- Shared part names (4414): **front panel** (polycarbonate across the intake opening), **side
  panels** (shell sides), **impact guards** (carbon plates on the intake heads), **hopper walls**
  (fixed walls on the bumper), **SRPP strips** (carbon strips on the hopper wall corners).
- Any dimension the owner gives replaces a guess; prefer numbers over descriptions.

## Request template
```
Rebuild <team> <robot> (<season>) from the team CAD, one subsystem at a time. Start with
<subsystem>; source attached (<binder page / drawing>). Follow CLAUDE.md and
docs/REBUILD_PLAYBOOK.md: real mechanisms only, drawing numbers as constants, measured vs
assumed listed in docs/ROBOT_REFERENCES.md, same geometry for model and simulation,
trench-legal if the robot was. Match the detail of the 4414 intake/hopper. Render deployed +
stowed screenshots before finishing. Commit and push after each piece, deploy to GitHub Pages,
update NEXT_STEPS.md.
```
Alignment fix template:
```
In the <deployed/stowed> view, move <part> <direction> until its <edge> is flush with the
<edge> of <other part>.
```
