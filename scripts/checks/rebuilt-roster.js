// In-page check for REBUILT: every robot's real mechanisms (intake deploys, FUEL is taken on
// contact and carried continuously, turret vs. robot aiming, hood motion, dumping), plus
// bumps/trench, TOWER climb, HUB shifts and autos.
(async () => {
  await window.__loadSeason('rebuilt-2026');
  const S = window.__sim.sim;
  const out = [];
  const check = (c, m) => out.push([!!c, m]);
  const drv = (o = {}) => ({ x: 0, y: 0, rot: 0, precision: false, brakeLock: false, intake: false, shoot: false, alt: false, source: 'keyboard', ...o });
  const settings = { translationScale: 1, rotationScale: 0.6, precisionScale: 0.35, deadband: 0.08, responseCurve: 2, commandSlew: 0, driveMode: 'field' };
  const run = (sec, d = {}) => { for (let i = 0; i < Math.round(sec * 120); i++) S.fixedStep({ driver: drv(d), settings, mode: 'field', cameraYaw: 0 }); };
  const fuel = () => { const l = S.rules.score('blue').lines; return l.find((x) => x.label === 'Fuel').count + l.find((x) => x.label === 'Fuel (auto)').count; };
  const load = (n) => { for (let i = 0; i < n; i++) { const q = S.takeFromPool('fuel'); if (!q || !S.robot.mech.preload(q)) break; } };
  const CY = 8.0696 / 2;
  const HUB = { x: 0.0254 * (158.6 + 23.5), y: CY };
  // Closest FUEL surface to any enabled intake collider (bar), in meters (negative = overlap).
  const barGap = () => {
    const R = S.robot;
    const c = Math.cos(R.pose.heading);
    const sn = Math.sin(R.pose.heading);
    let worst = 1;
    for (const bar of R.mech.contacts ?? []) {
      if (!bar.on) continue;
      const bx = R.pose.x + bar.x * c;
      const by = R.pose.y + bar.x * sn;
      for (const p of S.pieces) {
        if (!p.active || p.carried) continue;
        const f = p.fieldPos();
        const lat = -(f.x - bx) * sn + (f.y - by) * c;
        if (Math.abs(lat) > bar.halfLength) continue;
        const along = (f.x - bx) * c + (f.y - by) * sn;
        worst = Math.min(worst, Math.hypot(along, f.h - bar.y) - (bar.r + 0.075));
      }
    }
    return worst;
  };
  const t0 = performance.now();
  S.startSession('free');
  run(1);
  check(true, `physics step with ${S.pieces.length} pieces: ${((performance.now() - t0) / 120).toFixed(2)} ms/step`);
  for (const def of S.season.robots) {
    S.setRobot(def);
    S.startSession('free');
    const M = () => S.robot.mech;
    const m = def.mech;
    const tag = `${def.teamNumber} ${def.robotName}`;
    const pre = Math.min(8, M().capacity);
    check(M().stored === pre && S.pieces.filter((p) => p.carried).length === pre, `${tag}: ${pre} preloaded FUEL carried visibly in the hopper`);
    check(M().deploy.every((a) => a.pos === 0), `${tag}: intake starts stowed`);
    // Deploy (stationary)
    S.robot.reset({ x: 8.27 - 1.7, y: CY, heading: 0 });
    run(0.7, { intake: true });
    check(M().deploy[0].pos > 0.95, `${tag}: intake deploys (${m.intakes[0].motion.kind}, ${M().deploy[0].pos.toFixed(2)})`);
    if (M().capacity > 0) {
      // Physical capture from the NEUTRAL ZONE block
      const s0 = M().stored;
      run(2.5, { x: 0.3, intake: true });
      const st = M().stats;
      check(M().stored - s0 >= 6, `${tag}: intakes FUEL by contact (${M().stored}/${M().capacity})`);
      check(st.maxCaptureGap <= 0.013, `${tag}: FUEL taken only when touching the roller (gap ≤ ${(st.maxCaptureGap * 1000).toFixed(1)} mm)`);
      check(st.maxStep < 0.07, `${tag}: carried FUEL moves continuously (largest step ${(st.maxStep * 1000).toFixed(0)} mm)`);
      check(S.pieces.filter((p) => p.carried).length === M().stored, `${tag}: every stored FUEL is visible inside the robot`);
    } else {
      // Being rebuilt without a hopper: the deployed scoop's bars are physical and push FUEL;
      // nothing is taken.
      let worst = 1;
      for (let i = 0; i < 300; i++) {
        run(1 / 120, { x: 0.3, intake: true });
        worst = Math.min(worst, barGap());
      }
      check(M().stored === 0 && !S.pieces.some((p) => p.carried), `${tag}: no hopper yet, so no FUEL is taken`);
      check(M().contacts.length === m.intakes[0].bars(1).length && M().contacts.every((c) => c.on), `${tag}: deployed scoop bars are physical (${M().contacts.length} colliders)`);
      check(worst > -0.02, `${tag}: deployed scoop pushes FUEL without overlapping it (closest ${(worst * 1000).toFixed(0)} mm)`);
    }
    // Released: the intake stays out for its hold time, then retracts over its deploy time.
    run(Math.max(1.3, (m.intakes[0].holdTime ?? 0.35) + m.intakes[0].deployTime + 0.2));
    const latch = m.intakes[0].latch;
    const stayOut = m.intakes[0].stayOut;
    check(latch || stayOut ? M().deploy[0].pos > 0.99 : M().deploy[0].pos < 0.05, `${tag}: intake ${latch ? 'stays latched out' : stayOut ? 'stays out when released' : 'retracts when released'}`);
    if (stayOut) {
      // Its own stow input (V / L3) brings it in. A physical pile can stop it: against a heap squeezed as far as foam
      // goes it stalls where it is (it cannot crush the FUEL). Where that happens depends on how the heap packed in this
      // run (chaotic: anything run before changes it), so the check counts the stalls the mechanism reports instead of
      // sampling the squeeze once at the end, and a stalled intake must then come in as the hopper empties.
      const stalls0 = M().stats.stalls;
      S.requestStow();
      run(m.intakes[0].deployTime + 0.3);
      const stalled = M().stats.stalls > stalls0;
      const pos = M().deploy[0].pos;
      // (An extending hopper stays part-way out on purpose while it holds FUEL.)
      check(Math.abs(pos - M().restAt(0)) < 0.05 || stalled, `${tag}: intake comes in on the stow input (${pos.toFixed(2)}${stalled ? `, stalled against the full heap, ${M().stored} FUEL` : ''})`);
      if (pos >= 0.05) {
        // Emptied (as by shooting it all out), the heap no longer holds it.
        for (const c of M().hopper.items) { c.piece.held = false; c.piece.deactivate(); }
        M().hopper.clear();
        run(m.intakes[0].deployTime + 0.3);
        check(M().deploy[0].pos < 0.05, `${tag}: stalled intake comes in once the hopper is empty (${M().deploy[0].pos.toFixed(2)})`);
      }
    }
    if (!m.shooter) {
      S.robot.reset({ x: 2.6, y: CY + 1.0, heading: Math.PI / 2 });
      run(0.5, { shoot: true });
      check(M().stats.shots === 0 && /No shooter/.test(M().hud().action ?? ''), `${tag}: no shooter on this build (HUD: "${M().hud().action}")`);
      S.robot.reset({ x: 3.5, y: CY + 1.5, heading: 0 });
      run(2.2, { x: 1 });
      check(S.robot.pose.x > 5.4, `${tag}: drives over the BUMP (x=${S.robot.pose.x.toFixed(2)})`);
      S.robot.reset({ x: 3.3, y: 0.8, heading: 0 });
      run(2.2, { x: 1 });
      check(S.robot.pose.x > 5.4, `${tag}: TRENCH passes under (height ${(def.height / 0.0254).toFixed(1)}", x=${S.robot.pose.x.toFixed(2)})`);
      continue;
    }
    // Shooting: turret robots aim the turret, dumpers turn the robot.
    S.robot.reset({ x: 2.6, y: CY + 1.0, heading: Math.PI / 2 });
    load(16);
    // A physical hopper holds what fits (5000's stowed hopper takes about 10): everything loaded must leave.
    const loaded = M().stored;
    const f0 = fuel();
    const shots0 = M().stats.shots;
    const hdg0 = S.robot.pose.heading;
    run(0.8, { shoot: true });
    if (m.shooter.kind === 'turret') {
      check(Math.abs(S.robot.pose.heading - hdg0) < 0.05 && Math.abs(M().turret.pos - m.shooter.turret.home) > 0.3, `${tag}: turret rotates to aim, robot holds heading (turret ${M().turret.pos.toFixed(2)} rad)`);
    } else {
      const want = Math.atan2(HUB.y - S.robot.pose.y, HUB.x - S.robot.pose.x) - m.shooter.yaw;
      const err = Math.abs(Math.atan2(Math.sin(S.robot.pose.heading - want), Math.cos(S.robot.pose.heading - want)));
      check(err < 0.15 && !M().turret, `${tag}: no turret — the robot turns to dump (heading error ${err.toFixed(2)} rad)`);
    }
    run(5.2, { shoot: true });
    run(2);
    check(loaded >= 8 && M().stats.shots - shots0 >= loaded && fuel() - f0 >= loaded - 2, `${tag}: FUEL leaves the shooter and scores (${fuel() - f0}/${M().stats.shots - shots0} of ${loaded} loaded)`);
    if (m.retractToShoot === 'jog') {
      // A full hopper must empty too: the intake pushing in may not wedge the heap against the feeder.
      // (A strip of the NEUTRAL ZONE that the intake check has not cleared.)
      S.robot.reset({ x: 8.27 - 1.7, y: CY - 1.2, heading: 0 });
      run(3, { x: 0.35, intake: true });
      const full = M().stored;
      const mech = M();
      const reset = mech.reset;
      mech.reset = () => {}; // moved with its FUEL aboard
      S.robot.reset({ x: 2.6, y: CY + 1.0, heading: Math.PI / 2 });
      mech.reset = reset;
      run(8, { shoot: true });
      check(full >= 25 && mech.stored === 0, `${tag}: a full hopper empties while the intake comes in (${full} FUEL, ${mech.stored} left)`);
    }
    // Hood: adjustable hoods change with distance; 7769's static hood rises to shoot.
    if ('fixed' in m.shooter.hood) {
      S.robot.reset({ x: 2.6, y: CY + 1.0, heading: 0 });
      load(4);
      run(0.6, { shoot: true });
      check(M().hoodUp.pos > 0.98, `${tag}: static hood raised into shooting position`);
      run(3);
    } else {
      // Sample the hood while still aiming/firing (it stows again once the hopper is empty).
      const hoodAt = (x, y) => { S.robot.reset({ x, y, heading: m.shooter.kind === 'drum' ? 0 : Math.PI }); load(12); run(0.7, { shoot: true }); const t = M().hood.target; run(3, { shoot: true }); return t; };
      const near = hoodAt(HUB.x - 1.6, CY + 0.4);
      const far = hoodAt(1.5, CY + 2.2);
      check(Math.abs(near - far) > 0.04, `${tag}: hood angle adjusts with distance (${near.toFixed(2)} → ${far.toFixed(2)} rad)`);
    }
    // BUMP: drive across the upper bump lane
    S.robot.reset({ x: 3.5, y: CY + 1.5, heading: 0 });
    run(2.2, { x: 1 });
    check(S.robot.pose.x > 5.4, `${tag}: drives over the BUMP (x=${S.robot.pose.x.toFixed(2)})`);
    // TRENCH: only robots ≤ 22.25" fit (with a light load).
    S.robot.reset({ x: 3.3, y: 0.8, heading: 0 });
    run(2.2, { x: 1 });
    const fits = def.height < 0.565;
    check(fits ? S.robot.pose.x > 5.4 : S.robot.pose.x < 4.3, `${tag}: TRENCH ${fits ? 'passes under' : 'blocks it'} (height ${(def.height / 0.0254).toFixed(1)}", x=${S.robot.pose.x.toFixed(2)})`);
    if (m.climb) {
      const so = def.frameLength / 2 + def.bumperThickness + 0.02;
      S.robot.reset({ x: 0.0254 * 43.25 + so, y: CY - 0.27, heading: Math.PI });
      S.level = 3;
      S.requestClimb();
      run(6);
      check(M().climbLevel === `L${m.climb}`, `${tag}: climbs to TOWER ${M().climbLevel} (max L${m.climb})`);
    }
    for (const auto of S.season.autos) {
      if (auto.requires && !auto.requires(def)) continue;
      S.autoRoutine = auto;
      S.startSession('match');
      run(3.05 + 20.2);
      const pts = S.rules.score('blue').total;
      check(pts >= 6, `${tag}: auto "${auto.name}" → ${pts} pts`);
    }
    S.autoRoutine = null;
  }
  // A full net heap makes a netted robot too tall for the TRENCH.
  const netted = S.season.robots.filter((r) => r.mech.hopper.capacity >= 60).find((r) => { S.setRobot(r); return S.robot.model.hasDriver('heap'); });
  if (netted) S.setRobot(netted);
  S.startSession('free');
  S.robot.reset({ x: 3.3, y: 0.8, heading: 0 });
  load(80);
  run(0.6);
  const extra = S.robot.mech.extraHeight;
  run(2.2, { x: 1 });
  check(extra > 0.02 ? S.robot.pose.x < 4.3 : true, `heaped net (+${(extra / 0.0254).toFixed(1)}") is too tall for the TRENCH (x=${S.robot.pose.x.toFixed(2)})`);
  // A full robot's deployed intake roller pushes FUEL (it is a physical collider), never overlaps it.
  S.setRobot(S.season.robots.find((r) => r.teamNumber === '2910'));
  S.startSession('free');
  S.robot.reset({ x: 8.27 - 1.7, y: CY, heading: 0 });
  load(60);
  run(0.6, { intake: true });
  let worst = 1;
  for (let i = 0; i < 240; i++) {
    run(1 / 120, { x: 0.3, intake: true });
    worst = Math.min(worst, barGap());
  }
  check(S.robot.mech.stored === S.robot.mech.capacity && worst > -0.02, `full robot's intake roller pushes FUEL without overlapping it (closest ${(worst * 1000).toFixed(0)} mm)`);
  // HUB shift schedule: blue wins AUTO → blue HUB inactive in SHIFT 1, active in SHIFT 2.
  S.setRobot(S.season.robots.find((r) => r.mech.shooter));
  S.autoRoutine = S.season.autos[0];
  S.startSession('match');
  run(3.05 + 20 + 3.05 + 15);
  check(S.rules.autoWinner === 'blue', `AUTO winner decided (${S.rules.autoWinner})`);
  check(!S.rules.hubActive('blue') && S.rules.hubActive('red'), 'SHIFT 1: auto winner HUB inactive, opponent active');
  run(25);
  check(S.rules.hubActive('blue') && !S.rules.hubActive('red'), 'SHIFT 2: auto winner HUB active');
  run(80);
  check(S.rules.hubActive('blue') && S.rules.hubActive('red'), 'END GAME: both HUBS active');
  S.autoRoutine = null;
  return out;
})();
