// End-to-end smoke test: boots the built game in headless Chromium, drives the robot and
// checks it actually moves, collides with the field, and that every camera renders.
// Usage: npm run build && npm run smoke   (starts `vite preview` itself)
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Use a project-local playwright if installed, otherwise a globally installed one.
async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    const { execSync } = await import('node:child_process');
    const root = execSync('npm root -g').toString().trim();
    return createRequire(`${root}/`)('playwright');
  }
}
const { chromium } = await loadPlaywright();

const PORT = 4179;
const shots = process.env.SHOTS ?? 'screenshots';
mkdirSync(shots, { recursive: true });

// Own process group so the whole npx -> vite tree can be stopped (killing npx alone leaves vite running).
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
const stopServer = () => {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    server.kill();
  }
};
await new Promise((res, rej) => {
  server.stdout.on('data', (d) => d.toString().includes('Local') && res());
  server.on('exit', (c) => rej(new Error(`preview exited ${c}`)));
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});

const failures = [];
const check = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failures.push(msg);
};

const watchdog = setTimeout(() => {
  console.error('FAIL  smoke test timed out');
  stopServer();
  process.exit(1);
}, 4500000); // 35 robots across three seasons: allow 75 min in software WebGL

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 576 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // Software rendering is slow; medium shadows keep the test quick.
  await page.addInitScript(() => localStorage.setItem('field-oriented.settings.v1', JSON.stringify({ shadows: 'medium', effects: 'off' })));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.__sim?.state === 'menu', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${shots}/01-menu.png` });

  // Menu flow: title → season → robot → setup (free drive, station 1 = clear lane).
  await page.click('[data-go="season"]');
  await page.click('[data-season="crescendo-2024"]');
  await page.waitForSelector('.scr-robot', { timeout: 60000 });
  await page.click('[data-go="setup"]');
  await page.click('[data-set="mode"][data-val="free"]');
  await page.click('[data-set="station"][data-val="0"]');
  await page.click('[data-set="camera"][data-val="driver"]');
  await page.click('[data-start]');
  await page.waitForFunction(() => window.__sim.state === 'drive');
  check(await page.evaluate(() => window.__sim.sim.station === 0), 'match setup selects driver station 1');
  await page.waitForTimeout(800);
  // Wait on SIMULATION time: headless software rendering is slow, and the sim deliberately
  // caps how much time it catches up per frame.
  const simWait = async (sec) => {
    const t0 = await page.evaluate(() => window.__sim.sim.simTime);
    await page.waitForFunction((t) => window.__sim.sim.simTime >= t, t0 + sec, { timeout: 120000, polling: 16 });
  };
  const pose = () => page.evaluate(() => ({ ...window.__sim.sim.robot.telemetry }));
  const p0 = await pose();
  check(Math.abs(p0.speed) < 0.05, `robot starts at rest (speed ${p0.speed.toFixed(3)})`);
  await page.screenshot({ path: `${shots}/02-driver-station.png` });

  // Drive forward (field-relative, blue: +x)
  await page.keyboard.down('KeyW');
  await simWait(1.2);
  const pMid = await pose();
  await page.screenshot({ path: `${shots}/03-driving.png` });
  await page.keyboard.up('KeyW');
  check(pMid.x - p0.x > 1.0, `W drives toward the far wall (dx = ${(pMid.x - p0.x).toFixed(2)} m)`);
  check(pMid.speed > 2.5, `reaches speed (${pMid.speed.toFixed(2)} m/s)`);
  await simWait(0.9);
  const pStop = await pose();
  check(pStop.speed < 0.05, `stops when released (speed ${pStop.speed.toFixed(3)})`);

  // Rotate
  await page.keyboard.down('KeyQ');
  await simWait(0.6);
  await page.keyboard.up('KeyQ');
  await simWait(0.4);
  const pRot = await pose();
  check(Math.abs(pRot.heading - pStop.heading) > 0.5, `Q rotates the robot (dθ = ${(pRot.heading - pStop.heading).toFixed(2)} rad)`);

  // Strafe left into the side wall and keep pushing: must not pass through it.
  await page.keyboard.down('KeyA');
  await simWait(4);
  const pWall = await pose();
  await page.keyboard.up('KeyA');
  check(pWall.y < 8.211 && pWall.y > 7.4, `side wall stops the robot (y = ${pWall.y.toFixed(3)} m, field width 8.211)`);

  // Cameras
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('KeyC');
    await page.waitForTimeout(700);
    const cam = await page.evaluate(() => window.__sim.camera);
    await page.screenshot({ path: `${shots}/04-camera-${cam}.png` });
  }
  // Drive mode cycle + pause menu
  await page.keyboard.press('KeyF');
  const mode = await page.evaluate(() => JSON.parse(localStorage.getItem('field-oriented.settings.v1') ?? '{}').driveMode);
  check(mode === 'robot', `F cycles drive mode (now ${mode})`);
  await page.keyboard.press('KeyF');
  await page.keyboard.press('KeyF');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(await page.evaluate(() => window.__sim.sim.paused), 'Esc pauses the simulation');
  await page.screenshot({ path: `${shots}/05-pause.png` });
  await page.keyboard.press('Escape');

  // Drive into a NOTE: game pieces are dynamic and get pushed. Reset them via the pause menu.
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-act="resetField"]', { state: 'visible' });
  await page.evaluate(() => document.querySelector('[data-act="resetField"]').click());
  check(!(await page.evaluate(() => window.__sim.sim.paused)), 'Reset game pieces resumes play');
  const notesBefore = await page.evaluate(() => window.__sim.sim.pieces.map((p) => p.body.translation()));
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  await page.keyboard.down('KeyW');
  await simWait(1.5);
  await page.keyboard.up('KeyW');
  await simWait(0.5);
  const notesAfter = await page.evaluate(() => window.__sim.sim.pieces.map((p) => p.body.translation()));
  const pPush = await pose();
  console.log(`info  after reset+drive: x=${pPush.x.toFixed(2)} y=${pPush.y.toFixed(2)} paused=${await page.evaluate(() => window.__sim.sim.paused)}`);
  const moved = notesAfter.filter((n, i) => Math.hypot(n.x - notesBefore[i].x, n.z - notesBefore[i].z) > 0.1).length;
  check(moved >= 1, `robot pushes NOTES (${moved} moved)`);
  // Real keyboard path: intake a NOTE with Space, then hold K to auto-aim and shoot.
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelector('[data-act="resetField"]').click());
  await page.keyboard.press('KeyR');
  await simWait(0.2);
  await page.keyboard.down('Space');
  await page.keyboard.down('KeyW');
  await simWait(0.6);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('Space');
  check(await page.evaluate(() => !!window.__sim.sim.robot.mech.holding), 'Space + W intakes the wing NOTE');
  const sp0 = await page.evaluate(() => window.__sim.sim.rules.score('blue').total);
  await page.keyboard.down('KeyK');
  await simWait(2.5);
  await page.keyboard.up('KeyK');
  await simWait(1.0);
  const sp1 = await page.evaluate(() => window.__sim.sim.rules.score('blue').total);
  check(sp1 > sp0, `holding K aims, fires and scores (${sp0} → ${sp1} pts)`);
  await page.screenshot({ path: `${shots}/06-scored.png` });

  // Every roster robot + autonomous routine.
  const roster = await page.evaluate(readFileSync(new URL('./checks/crescendo-roster.js', import.meta.url), 'utf8'));
  for (const [ok, msg] of roster) check(ok, msg);
  await page.evaluate(() => {
    window.__sim.sim.autoRoutine = null;
    window.__sim.sim.setRobot(window.__sim.sim.season.robots[0]);
  });

  // Headless gameplay suite (intake, speaker/amp, human player, climb, full match timeline).
  const gameplay = await page.evaluate(readFileSync(new URL('./checks/crescendo-gameplay.js', import.meta.url), 'utf8'));
  for (const [ok, msg] of gameplay) check(ok, msg);
  await page.waitForFunction(() => window.__sim.results, null, { timeout: 30000 });
  check(true, 'results screen appears after the match');

  // Other seasons: load each, run its roster/autos/rules checks.
  for (const file of ['reefscape-roster.js', 'rebuilt-roster.js']) {
    const res = await page.evaluate(readFileSync(new URL(`./checks/${file}`, import.meta.url), 'utf8'));
    for (const [ok, msg] of res) check(ok, `${file.split('-')[0]}: ${msg}`);
  }
  await page.screenshot({ path: `${shots}/07-results.png` });

  const fps = await page.evaluate(
    () =>
      new Promise((res) => {
        let n = 0;
        const t0 = performance.now();
        const f = () => (++n < 60 ? requestAnimationFrame(f) : res((n * 1000) / (performance.now() - t0)));
        requestAnimationFrame(f);
      }),
  );
  const info = await page.evaluate(() => window.__sim.renderer.renderer.info.render);
  console.log(`info  headless software-rendered fps: ${fps.toFixed(1)}, draw calls: ${info.calls}, triangles: ${info.triangles}`);
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
} finally {
  await browser.close();
  stopServer();
  clearTimeout(watchdog);
}
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nAll smoke checks passed.');
process.exit(0);
