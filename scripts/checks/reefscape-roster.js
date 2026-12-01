// In-page check for REEFSCAPE: every robot scores CORAL, handles ALGAE, climbs; autos score.
(async () => {
  await window.__loadSeason('reefscape-2025');
  const S = window.__sim.sim;
  const out = [];
  const check = (c, m) => out.push([!!c, m]);
  const drv = (o = {}) => ({ x: 0, y: 0, rot: 0, precision: false, brakeLock: false, intake: false, shoot: false, alt: false, source: 'keyboard', ...o });
  const settings = { translationScale: 1, rotationScale: 0.6, precisionScale: 0.35, deadband: 0.08, responseCurve: 2, commandSlew: 0, driveMode: 'field' };
  const run = (sec, d = {}) => { for (let i = 0; i < Math.round(sec * 120); i++) S.fixedStep({ driver: drv(d), settings, mode: 'field', cameraYaw: 0 }); };
  const line = (label) => S.rules.score('blue').lines.find((l) => l.label === label).count;
  const coralTotal = () => ['Coral L1', 'Coral L2', 'Coral L3', 'Coral L4'].reduce((t, l) => t + line(l), 0);
  const R = 4.489, CY = 8.052 / 2;
  const facePose = (k, extra = 0.5) => { const a = Math.PI + (k * Math.PI) / 3, r = 0.832 + 0.45 + extra; return { x: R + Math.cos(a) * r, y: CY + Math.sin(a) * r, heading: a + Math.PI }; };
  for (const def of S.season.robots) {
    S.setRobot(def);
    S.startSession('free');
    const m = def.mech;
    const M = () => S.robot.mech;
    check(M().coral, `${def.teamNumber}: starts with a CORAL preload`);
    // Score preload at the top level it can reach, on face 3 (toward the barge, no low ALGAE block on L4/L1).
    const lvl = Math.max(...m.levels);
    S.level = lvl;
    // Low ALGAE blocks L2 on odd faces, high ALGAE blocks L3 on even faces.
    const scoreFace = lvl === 2 ? 4 : 3;
    S.robot.reset(facePose(scoreFace));
    M().preload(S.takeFromPool('coral'));
    let c0 = coralTotal();
    run(4, { shoot: true });
    check(coralTotal() === c0 + 1, `${def.teamNumber}: auto-align scores CORAL L${lvl}`);
    // Station feed
    S.robot.reset({ x: 1.35, y: 8.052 - 1.29, heading: 2.2 });
    run(3, { intake: true });
    check(M().coral, `${def.teamNumber}: human player feeds CORAL at the station`);
    // Second placement on the same face picks the other branch / free slot
    if (M().coral) {
      const c = M().coral;
      S.robot.reset(facePose(scoreFace));
      M().preload(c);
      c0 = coralTotal();
      run(4, { shoot: true });
      check(coralTotal() === c0 + 1, `${def.teamNumber}: second CORAL on the same face`);
    }
    // ALGAE from the REEF (face 0 has high ALGAE) → PROCESSOR
    if (m.algaeReef) {
      S.robot.reset(facePose(0));
      S.requestCycle();
      run(0.1);
      run(4, { intake: true });
      check(M().algae, `${def.teamNumber}: removes ALGAE from the REEF`);
      if (M().algae && m.processor) {
        const al = M().algae;
        S.robot.reset({ x: 5.99, y: 1.3, heading: -Math.PI / 2 });
        al.deactivate(); al.held = true; M().algae = al; M().mode = 'algae';
        const p0 = line('Algae processor');
        run(4, { shoot: true });
        run(1.5);
        check(line('Algae processor') === p0 + 1, `${def.teamNumber}: ALGAE scores in the PROCESSOR`);
      }
    }
    if (m.net) {
      S.robot.reset({ x: 8.774 - 1.4, y: CY + 1.6, heading: 0 });
      const a = S.pieces.find((p) => !p.active && !p.held && p.type.id === 'algae') ?? S.pieces.find((p) => p.type.id === 'algae' && p.active && !p.pinned);
      a.deactivate(); a.held = true; M().algae = a; M().mode = 'algae';
      const n0 = line('Algae net');
      run(4, { shoot: true });
      run(2);
      check(line('Algae net') === n0 + 1, `${def.teamNumber}: ALGAE scores in the NET`);
    }
    if (m.climb) {
      const cageY = m.climb === 'deep' ? CY + 1.054 : CY + 2.143;
      S.robot.reset({ x: 8.774 - 0.6, y: cageY, heading: 0 });
      S.requestClimb();
      run(3.5);
      check(M().climbState === 'hanging', `${def.teamNumber}: ${m.climb} cage climb (${M().climbState})`);
    }
    for (const auto of S.season.autos) {
      if (auto.requires && !auto.requires(def)) continue;
      S.autoRoutine = auto;
      S.startSession('match');
      run(3.05 + 15.2);
      const pts = S.rules.score('blue').total;
      check(auto.id === 'leave' ? pts === 3 : pts > 3, `${def.teamNumber}: auto "${auto.name}" → ${pts} pts (coral ${coralTotal()})`);
    }
    S.autoRoutine = null;
  }
  return out;
})();
