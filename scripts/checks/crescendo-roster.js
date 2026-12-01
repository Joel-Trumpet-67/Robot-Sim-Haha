// In-page check: every CRESCENDO robot intakes, shoots, (amps), climbs; every auto scores.
(() => {
  const S = window.__sim.sim;
  const out = [];
  const check = (c, m) => out.push([!!c, m]);
  const drv = (o = {}) => ({ x: 0, y: 0, rot: 0, precision: false, brakeLock: false, intake: false, shoot: false, alt: false, source: 'keyboard', ...o });
  const settings = { translationScale: 1, rotationScale: 0.6, precisionScale: 0.35, deadband: 0.08, responseCurve: 2, commandSlew: 0, driveMode: 'field' };
  const run = (sec, d = {}) => { for (let i = 0; i < Math.round(sec * 120); i++) S.fixedStep({ driver: drv(d), settings, mode: 'field', cameraYaw: 0 }); };
  const line = (label) => S.rules.score('blue').lines.find((l) => l.label === label).count;
  const notes = () => ['Speaker', 'Speaker (auto)', 'Speaker (amplified)'].reduce((t, l) => t + line(l), 0);
  const give = () => { const n = S.pieces.find((p) => !p.active && !p.held); n.held = true; S.robot.mech.holding = n; };
  for (const def of S.season.robots) {
    S.setRobot(def);
    S.startSession('free');
    const m = def.mech;
    // Intake: drive at the wing NOTE (2.896, 7.001)
    S.robot.reset({ x: 2.0, y: 7.0, heading: 0 });
    run(1.2, { x: 0.6, intake: true });
    check(S.robot.mech.holding, `${def.teamNumber}: intake picks up a NOTE`);
    // Speaker shots within this robot's range
    let made = 0, tried = 0;
    for (const [x, y] of [[1.45, 5.55], [2.2, 4.3], [2.6, 6.8], [4.4, 6.3]]) {
      if (Math.hypot(x - 0.23, y - 5.55) > m.shooter.range) continue;
      tried++;
      S.robot.reset({ x, y, heading: 0.7 });
      give();
      const c0 = notes();
      run(3, { shoot: true });
      run(1.5);
      if (notes() > c0) made++;
    }
    check(made === tried && tried > 0, `${def.teamNumber}: speaker ${made}/${tried} (range ${m.shooter.range} m, ${m.shooter.mount})`);
    if (m.amp) {
      S.robot.reset({ x: 1.84, y: 8.211 - 0.18 - 0.47, heading: m.shooter.yaw === 0 ? Math.PI / 2 : -Math.PI / 2 });
      give();
      const a0 = line('Amp');
      run(2.5, { shoot: true });
      run(1);
      check(line('Amp') === a0 + 1, `${def.teamNumber}: AMP scores`);
    }
    if (m.climber) {
      S.robot.reset({ x: 5.69, y: 4.105, heading: 0 });
      S.requestClimb();
      run(3.5);
      check(S.robot.mech.climb === 'hanging', `${def.teamNumber}: climbs (${S.robot.mech.climb})`);
    }
    // Autos
    for (const auto of S.season.autos) {
      if (auto.requires && !auto.requires(def)) continue;
      S.autoRoutine = auto;
      S.startSession('match');
      run(3.05 + 15.2);
      const pts = S.rules.score('blue').total;
      check(pts > 0, `${def.teamNumber}: auto "${auto.name}" → ${pts} pts (${line('Speaker (auto)')} speaker)`);
    }
    S.autoRoutine = null;
  }
  return out;
})();
