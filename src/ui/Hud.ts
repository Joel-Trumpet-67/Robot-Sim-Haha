import type { DriveMode } from '../core/Settings';
import { CAMERA_LABELS, type CameraMode } from '../render/CameraRig';
import type { WheelTelemetry } from '../robot/drivetrain/Drivetrain';
import { $, el } from './dom';
import { controlsTable } from './controlsHelp';

export const DRIVE_MODE_LABELS: Record<DriveMode, string> = {
  field: 'Field-relative',
  robot: 'Robot-relative',
  camera: 'Camera-relative',
};

export interface HudState {
  seasonLabel: string;
  alliance: 'blue' | 'red';
  phase: string;
  /** Display clock seconds. */
  clockSeconds: number;
  countdown: number | null;
  endgame: boolean;
  scores: { blue: number; red: number };
  status: string[];
  holding: boolean;
  shooter: string;
  speed: number;
  maxSpeed: number;
  heading: number;
  omega: number;
  x: number;
  y: number;
  driveMode: DriveMode;
  camera: CameraMode;
  inputSource: string;
  gamepad: boolean;
  wheels: WheelTelemetry[];
  modules: { x: number; y: number }[];
  showModules: boolean;
  brakeLock: boolean;
  precision: boolean;
}

export class Hud {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private toastTimer = 0;
  private splashTimer = 0;

  constructor() {
    this.root = el(`<div class="hud">
      <div class="scorebug">
        <div class="sb-team blue"><span class="sb-label">BLUE</span><b class="sb-score" data-a="blue">0</b></div>
        <div class="sb-mid"><div class="sb-phase"></div><div class="clock">0:00</div><div class="sb-season"></div></div>
        <div class="sb-team red"><b class="sb-score" data-a="red">0</b><span class="sb-label">RED</span></div>
      </div>
      <div class="sb-status"></div>
      <div class="countdown"></div>
      <div class="splash"></div>
      <div class="feed"></div>
      <div class="toast"></div>
      <div class="telemetry cut">
        <div class="speed">
          <div>
            <div class="label">Speed</div>
            <div class="big"><span class="spd">0.00</span><small>m/s</small></div>
            <div class="meter"><i style="width:0%"></i></div>
            <div class="sub fts">0.0 ft/s</div>
          </div>
          <div class="tele-rows">
            <span class="k">Drive</span><span class="v drive"></span>
            <span class="k">Heading</span><span class="v hdg"></span>
            <span class="k">Yaw rate</span><span class="v omg"></span>
            <span class="k">Pose</span><span class="v pose"></span>
            <span class="k">Input</span><span class="v src"></span>
            <span class="k">Note</span><span class="v note"></span>
            <span class="k">Shooter</span><span class="v shooter"></span>
          </div>
        </div>
        <canvas class="module-canvas" width="264" height="264"></canvas>
      </div>
      <div class="hints">
        <div class="cam-chip">Camera · <b class="cam"></b></div>
        <div class="hint-row">
          <span><span class="kbd">Space</span>Intake</span>
          <span><span class="kbd">K</span>Aim + shoot</span>
          <span><span class="kbd">L</span>Climb</span>
          <span><span class="kbd">C</span>Camera</span>
          <span><span class="kbd">H</span>Help</span>
          <span><span class="kbd">Esc</span>Menu</span>
        </div>
      </div>
      <div class="help cut hidden"><h3>Controls</h3>${controlsTable()}</div>
    </div>`);
    this.canvas = $(this.root, '.module-canvas');
    this.ctx = this.canvas.getContext('2d')!;
  }

  toggleHelp(force?: boolean) {
    $(this.root, '.help').classList.toggle('hidden', force === undefined ? undefined : !force);
  }

  /** Big centered phase banner (AUTO / TELEOP / ENDGAME). */
  splash(text: string, cls = '') {
    const el2 = $(this.root, '.splash');
    el2.textContent = text;
    el2.className = `splash show ${cls}`;
    clearTimeout(this.splashTimer);
    this.splashTimer = window.setTimeout(() => el2.classList.remove('show'), 1300);
  }

  /** Floating score popup. */
  scorePop(text: string, alliance: 'blue' | 'red') {
    const feed = $(this.root, '.feed');
    const item = document.createElement('div');
    item.className = `pop ${alliance}`;
    item.textContent = text;
    feed.prepend(item);
    setTimeout(() => item.remove(), 2200);
    while (feed.children.length > 5) feed.lastChild!.remove();
  }

  toast(msg: string) {
    const t = $(this.root, '.toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.remove('show'), 1400);
  }

  update(s: HudState) {
    const r = this.root;
    $(r, '.sb-season').textContent = s.seasonLabel;
    const ph = $(r, '.sb-phase');
    ph.textContent = s.phase;
    ph.classList.toggle('endgame', s.endgame);
    $(r, '[data-a="blue"]').textContent = String(s.scores.blue);
    $(r, '[data-a="red"]').textContent = String(s.scores.red);
    const st = $(r, '.sb-status');
    const statusHtml = s.status.map((x) => `<span class="${x.startsWith('AMPLIFIED') ? 'amp-on' : ''}">${x}</span>`).join('');
    if (st.innerHTML !== statusHtml) st.innerHTML = statusHtml;
    st.classList.toggle(s.alliance, true);
    const cd = $(r, '.countdown');
    cd.textContent = s.countdown !== null ? String(s.countdown) : '';
    cd.classList.toggle('show', s.countdown !== null);
    $(r, '.note').innerHTML = s.holding ? '<i class="dot on"></i>HELD' : '<i class="dot"></i>empty';
    $(r, '.shooter').textContent = s.shooter;
    const m = Math.floor(s.clockSeconds / 60);
    const sec = Math.floor(s.clockSeconds % 60);
    $(r, '.clock').textContent = `${m}:${sec.toString().padStart(2, '0')}`;
    $(r, '.spd').textContent = s.speed.toFixed(2);
    $(r, '.fts').textContent = `${(s.speed / 0.3048).toFixed(1)} ft/s`;
    ($(r, '.meter i') as HTMLElement).style.width = `${Math.min(100, (s.speed / s.maxSpeed) * 100).toFixed(1)}%`;
    let drive = DRIVE_MODE_LABELS[s.driveMode];
    if (s.brakeLock) drive = 'X-LOCK';
    else if (s.precision) drive += ' · slow';
    $(r, '.drive').textContent = drive;
    const hdg = ((s.heading * 180) / Math.PI + 360) % 360;
    $(r, '.hdg').textContent = `${hdg.toFixed(0).padStart(3, '0')}°`;
    $(r, '.omg').textContent = `${((s.omega * 180) / Math.PI).toFixed(0)}°/s`;
    $(r, '.pose').textContent = `${s.x.toFixed(2)}, ${s.y.toFixed(2)} m`;
    $(r, '.src').textContent = s.gamepad ? `${s.inputSource} · pad ✓` : s.inputSource;
    $(r, '.cam').textContent = CAMERA_LABELS[s.camera];
    this.canvas.classList.toggle('hidden', !s.showModules);
    if (s.showModules) this.drawModules(s);
  }

  /** Top-down swerve module display: chassis outline + each wheel's heading and speed. */
  private drawModules(s: HudState) {
    const c = this.ctx;
    const W = this.canvas.width;
    c.clearRect(0, 0, W, W);
    c.save();
    c.translate(W / 2, W / 2);
    const scale = W / 1.15; // pixels per meter
    // robot frame: +x forward -> up on canvas, +y left -> left on canvas
    const px = (x: number, y: number): [number, number] => [-y * scale, -x * scale];
    const half = Math.max(...s.modules.map((m) => Math.abs(m.x))) + 0.09;
    c.strokeStyle = '#3a424e';
    c.lineWidth = 2;
    const [ax, ay] = px(half, half);
    c.strokeRect(ax, ay, -2 * ax, -2 * ay);
    // forward marker
    c.fillStyle = '#f2c230';
    c.beginPath();
    c.moveTo(0, -half * scale - 16);
    c.lineTo(-9, -half * scale - 4);
    c.lineTo(9, -half * scale - 4);
    c.fill();
    s.modules.forEach((m, i) => {
      const w = s.wheels[i];
      if (!w) return;
      const [cx, cy] = px(m.x, m.y);
      const len = 14 + Math.min(1, Math.abs(w.speed) / s.maxSpeed) * 34;
      const dir = w.speed >= 0 ? 1 : -1;
      // wheel heading in canvas: angle a (CCW from +x robot) -> canvas vector (-sin a, -cos a)
      const vx = -Math.sin(w.angle);
      const vy = -Math.cos(w.angle);
      c.save();
      c.translate(cx, cy);
      c.rotate(Math.atan2(vy, vx));
      c.fillStyle = '#1d222b';
      c.fillRect(-16, -9, 32, 18);
      c.fillStyle = w.slipping ? '#ff3b3b' : '#e9edf2';
      c.fillRect(-12, -5, 24, 10);
      c.restore();
      c.strokeStyle = w.slipping ? '#ff3b3b' : '#f2c230';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + vx * len * dir, cy + vy * len * dir);
      c.stroke();
    });
    c.restore();
  }
}
