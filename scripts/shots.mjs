// Look-dev screenshots: boots the built game, opens REBUILT free drive with each requested robot,
// and photographs it from a few fixed angles (robot close-ups + a field overview).
// Usage: npm run build && node scripts/shots.mjs [outDir] [robotIndex,...]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');

const PORT = 4181;
const out = process.argv[2] ?? 'screenshots/look';
const pick = (process.argv[3] ?? '0').split(',').map(Number);
mkdirSync(out, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
await new Promise((res, rej) => {
  server.stdout.on('data', (d) => d.toString().includes('Local') && res());
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  if (process.env.EFFECTS) await page.addInitScript((e) => localStorage.setItem('field-oriented.settings.v1', JSON.stringify({ effects: e })), process.env.EFFECTS);
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.__sim?.state === 'menu', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  if (process.env.MENUS) await page.screenshot({ path: `${out}/menu-title.png` });
  await page.click('[data-go="season"]');
  if (process.env.MENUS) {
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}/menu-season.png` });
  }
  await page.click('[data-season="rebuilt-2026"]');
  await page.waitForSelector('.scr-robot', { timeout: 60000 });
  if (process.env.MENUS) {
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/menu-robot.png` });
  }
  await page.click('[data-go="setup"]');
  await page.click('[data-set="mode"][data-val="free"]');
  await page.click('[data-set="camera"][data-val="orbit"]');
  await page.click('[data-start]');
  await page.waitForFunction(() => window.__sim.state === 'drive', null, { timeout: 60000 });
  await page.evaluate(() => document.querySelectorAll('.hud, #hud, [class*="hud"]').forEach((e) => (e.style.display = 'none')));
  const robots = await page.evaluate(() => window.__sim.sim.season.robots.map((r) => r.id));
  for (const i of pick) {
    const id = robots[i];
    await page.evaluate((i) => {
      const s = window.__sim.sim;
      s.setRobot(s.season.robots[i]);
      s.robot.reset({ x: 6.2, y: 1.6, heading: 0 });
    }, i);
    await page.waitForTimeout(1500);
    // VIEWS=front34,top limits the angles (a quicker survey of the whole roster).
    const only = process.env.VIEWS?.split(',');
    const views = [
      ['front34', 2.2, 1.1, 0.6],
      ['rear34', 2.2, 1.0, 3.6],
      ['side', 2.4, 0.5, 1.57],
      ['top', 1.2, 2.6, 0.9],
    ].filter(([name]) => !only || only.includes(name));
    for (const [name, r, h, a] of views) {
      await page.evaluate(([r, h, a]) => {
        const { rig, sim } = window.__sim;
        const t = sim.robot.body.translation();
        const yaw = 0;
        rig.orbit.target.set(t.x, 0.4, t.z);
        rig.camera.position.set(t.x + Math.cos(yaw + a) * r, h, t.z - Math.sin(yaw + a) * r);
        rig.orbit.update();
      }, [r, h, a]);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/${i}-${id}-${name}.png` });
    }
  }
  // Field overview.
  await page.evaluate(() => {
    const { rig, sim } = window.__sim;
    const t = sim.robot.body.translation();
    rig.orbit.target.set(t.x + 2, 0.3, t.z);
    rig.camera.position.set(t.x - 4, 4.5, t.z + 6);
    rig.orbit.update();
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/field.png` });
} finally {
  await browser.close();
  try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill(); }
}
