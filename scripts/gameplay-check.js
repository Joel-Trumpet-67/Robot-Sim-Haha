// Runs inside the page (window.__sim). Drives the sim headlessly with fixed steps and
// returns a list of [pass, message] checks. Shared by scripts/smoke.mjs.
(() => {
  const S = window.__sim.sim;
  const out = [];
  const check = (c, m) => out.push([!!c, m]);
  const drv = (o = {}) => ({ x: 0, y: 0, rot: 0, precision: false, brakeLock: false, intake: false, shoot: false, source: 'keyboard', ...o });
  const settings = { translationScale: 1, rotationScale: 0.6, precisionScale: 0.35, deadband: 0.08, responseCurve: 2, commandSlew: 0, driveMode: 'field', shadows: 'off', fov: 60, showModuleOverlay: true, volume: 0 };
  const run = (sec, d = {}, mode = 'field') => {
    const n = Math.round(sec * 120);
    for (let i = 0; i < n; i++) S.fixedStep({ driver: drv(d), settings, mode, cameraYaw: 0 });
  };
  const place = (x, y, heading) => S.robot.reset({ x, y, heading });
  const give = () => {
    const n = S.pieces.find((p) => !p.active && !p.held);
    n.held = true;
    S.robot.mech.holding = n;
  };
  const line = (label) => S.rules.score(S.alliance).lines.find((l) => l.label === label).count;

  // --- Intake: drive into the wing NOTE at (2.896, 7.001) with the intake running.
  S.startSession('free');
  place(2.0, 7.0, 0);
  run(1.2, { x: 0.6, intake: true });
  check(S.robot.mech.holding, `intake picks up a ground NOTE (holding=${!!S.robot.mech.holding})`);

  // --- Speaker shot from mid-wing, robot facing the wrong way (auto-align must rotate it).
  place(3.2, 6.2, 0.3);
  give();
  const before = line('Speaker');
  let t = 0;
  while (S.robot.mech.holding && t < 4) { run(0.05, { shoot: true }); t += 0.05; }
  check(!S.robot.mech.holding, `auto-aim fires within ${t.toFixed(2)}s`);
  run(2.0);
  check(line('Speaker') === before + 1, `NOTE scores in the SPEAKER from 3.2 m (Speaker count ${line('Speaker')})`);

  // --- Shots from several spots (accuracy of the ballistic solver + speaker geometry)
  let made = 0;
  const missed = [];
  const spots = [[1.4, 5.55], [2.0, 4.2], [2.6, 7.0], [4.5, 6.4], [5.6, 6.8], [4.2, 2.6]];
  for (const [x, y] of spots) {
    place(x, y, 0);
    give();
    const c0 = line('Speaker') + line('Speaker (amplified)');
    run(3, { shoot: true });
    run(1.5);
    if (line('Speaker') + line('Speaker (amplified)') > c0) made++;
    else missed.push(`(${x},${y})`);
  }
  check(made === spots.length, `speaker shots from ${spots.length} positions: ${made} scored ${missed.join(' ')}`);

  // --- AMP: back up against the blue AMP and shoot.
  place(1.84, 8.211 - 0.18 - 0.45, -Math.PI / 2);
  give();
  const a0 = line('Amp');
  run(2, { shoot: true });
  run(1);
  check(line('Amp') === a0 + 1, `AMP shot scores (Amp count ${line('Amp')})`);

  // --- Human player feeds at the SOURCE (blue source is in the far corner).
  place(15.1, 1.3, -0.5);
  const active0 = S.pieces.filter((p) => p.active).length;
  run(2.5);
  check(S.pieces.filter((p) => p.active).length > active0, 'human player drops a NOTE at the SOURCE');

  // --- Climb: under the blue stage chain between the two far legs (x≈5.69).
  place(5.69, 4.105, 0);
  S.requestClimb();
  run(3.5);
  check(S.robot.mech.climb === 'hanging', `robot climbs the chain (state ${S.robot.mech.climb}, y=${S.robot.body.translation().y.toFixed(2)})`);
  S.requestClimb();
  run(3.5);
  check(S.robot.mech.climb === 'stowed' && S.robot.body.translation().y < 0.05, 'robot lowers back to the carpet');
  place(8.2, 4.1, 0);
  S.requestClimb();
  run(0.2);
  check(S.robot.mech.climb === 'stowed', 'climb refused away from the STAGE');

  // --- Full match timeline: drive out for LEAVE, park under the stage.
  S.startSession('match');
  check(S.match.phase === 'pre', 'match starts with countdown');
  run(3.1);
  check(S.match.phase === 'auto', 'countdown → AUTO');
  run(2.0, { x: 1 });
  run(13.0);
  check(S.match.phase === 'transition', 'AUTO → transition after 15 s');
  check(line('Leave') === 1, 'LEAVE scored for driving out of the starting zone');
  run(3.0);
  check(S.match.phase === 'teleop', 'transition → TELEOP after 3 s');
  const p0 = S.robot.pose;
  run(1.0, { x: 1 });
  run(0.1);
  check(S.robot.pose.x !== p0.x, 'robot can drive in TELEOP');
  S.robot.reset({ x: 4.88, y: 4.4, heading: 0 }); // inside the stage zone
  run(136);
  check(S.match.phase === 'post', 'TELEOP ends after 2:15');
  check(line('Park') === 1, 'PARK scored inside the STAGE zone at the buzzer');
  const pp = S.robot.pose;
  run(1, { x: 1 });
  check(Math.hypot(S.robot.pose.x - pp.x, S.robot.pose.y - pp.y) < 0.01, 'robot disabled after the match');
  return out;
})();
