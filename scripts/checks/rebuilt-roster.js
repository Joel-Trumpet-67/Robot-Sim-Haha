// In-page check for REBUILT: shooting, intake, bumps/trench, tower climb, hub shifts, autos.
(async () => {
  await window.__loadSeason('rebuilt-2026');
  const S = window.__sim.sim;
  const out = [];
  const check = (c, m) => out.push([!!c, m]);
  const drv = (o = {}) => ({ x: 0, y: 0, rot: 0, precision: false, brakeLock: false, intake: false, shoot: false, alt: false, source: 'keyboard', ...o });
  const settings = { translationScale: 1, rotationScale: 0.6, precisionScale: 0.35, deadband: 0.08, responseCurve: 2, commandSlew: 0, driveMode: 'field' };
  const run = (sec, d = {}) => { for (let i = 0; i < Math.round(sec * 120); i++) S.fixedStep({ driver: drv(d), settings, mode: 'field', cameraYaw: 0 }); };
  const fuel = () => { const l = S.rules.score('blue').lines; return l.find((x) => x.label === 'Fuel').count + l.find((x) => x.label === 'Fuel (auto)').count; };
  const CY = 8.0696 / 2;
  const t0 = performance.now();
  S.startSession('free');
  run(1);
  check(true, `physics step with ${S.pieces.length} pieces: ${((performance.now() - t0) / 120).toFixed(2)} ms/step`);
  for (const def of S.season.robots) {
    S.setRobot(def);
    S.startSession('free');
    const M = () => S.robot.mech;
    const m = def.mech;
    check(M().hopper.length === 8, `${def.teamNumber}: preloaded 8 FUEL`);
    S.robot.reset({ x: 2.8, y: CY + 1.2, heading: 0 });
    for (let i = 0; i < 8; i++) M().preload(S.takeFromPool('fuel'));
    const f0 = fuel();
    run(5, { shoot: true });
    run(2);
    check(fuel() - f0 >= 7, `${def.teamNumber}: shoots preload into the HUB (${fuel() - f0}/8)`);
    // Intake from the neutral-zone FUEL field
    S.robot.reset({ x: 8.27 - 1.5, y: CY, heading: 0 });
    run(2.5, { x: 0.35, intake: true });
    check(M().hopper.length >= 6, `${def.teamNumber}: intakes FUEL (${M().hopper.length}/${m.capacity})`);
    // BUMP: drive across the upper bump lane
    S.robot.reset({ x: 3.5, y: CY + 1.5, heading: 0 });
    run(2.2, { x: 1 });
    check(S.robot.pose.x > 5.4, `${def.teamNumber}: drives over the BUMP (x=${S.robot.pose.x.toFixed(2)})`);
    // TRENCH: only robots ≤ 22.25" fit
    S.robot.reset({ x: 3.3, y: 0.8, heading: 0 });
    run(2.2, { x: 1 });
    const fits = def.height < 0.565;
    check(fits ? S.robot.pose.x > 5.4 : S.robot.pose.x < 4.3, `${def.teamNumber}: TRENCH ${fits ? 'passes under' : 'blocks it'} (height ${(def.height / 0.0254).toFixed(1)}", x=${S.robot.pose.x.toFixed(2)})`);
    if (m.climb) {
      const so = def.frameLength / 2 + def.bumperThickness + 0.02;
      S.robot.reset({ x: 0.0254 * 43.25 + so, y: CY - 0.27, heading: Math.PI });
      S.level = 3;
      S.requestClimb();
      run(6);
      check(M().climbLevel === `L${m.climb}`, `${def.teamNumber}: climbs to TOWER ${M().climbLevel} (max L${m.climb})`);
    }
    for (const auto of S.season.autos) {
      if (auto.requires && !auto.requires(def)) continue;
      S.autoRoutine = auto;
      S.startSession('match');
      run(3.05 + 20.2);
      const pts = S.rules.score('blue').total;
      check(pts >= 6, `${def.teamNumber}: auto "${auto.name}" → ${pts} pts`);
    }
    S.autoRoutine = null;
  }
  // HUB shift schedule: blue wins AUTO → blue HUB inactive in SHIFT 1, active in SHIFT 2.
  S.setRobot(S.season.robots[0]);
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
