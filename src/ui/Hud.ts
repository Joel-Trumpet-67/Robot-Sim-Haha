import type { DriveMode } from '../core/Settings';
import { CAMERA_LABELS, type CameraMode } from '../render/CameraRig';
import type { WheelTelemetry } from '../robot/drivetrain/Drivetrain';
import type { MechHud } from '../robot/mechanism';
import type { Pose2d } from '../seasons/types';
import { $, el, esc } from './dom';
import { controlsTable } from './controlsHelp';

export const DRIVE_MODE_LABELS: Record<DriveMode, string> = {
  field: 'Field-relative',
  robot: 'Robot-relative',
  camera: 'Camera-relative',
};

export interface HudState {
  seasonLabel: string;
  alliance: 'blue' | 'red';
  teamNumber: string;
  robotName: string;
  phase: string;
  clockSeconds: number;
  countdown: number | null;
  endgame: boolean;
  scores: { blue: number; red: number };
  status: string[];
  mech: MechHud;
  level: number;
  levelLabels?: string[];
  autoBanner: string | null;
  speed: number;
  maxSpeed: number;
  heading: number;
  driveMode: DriveMode;
  camera: CameraMode;
  gamepad: boolean;
  wheels: WheelTelemetry[];
  modules: { x: number; y: number }[];
  showModules: boolean;
  brakeLock: boolean;
  precision: boolean;
  controls: [string, string][];
}

export interface MapState {
  length: number;
  width: number;
  alliance: 'blue' | 'red';
  robot: Pose2d;
  robotSize: number;
  pieces: { x: number; y: number; color: string }[];
  shapes: { fill: string; poly: [number, number][] }[];
}

export class Hud {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly map: HTMLCanvasElement;
  private readonly mapCtx: CanvasRenderingContext2D;
  private toastTimer = 0;
  private splashTimer = 0;
  private lastControls = '';
  private lastHeld = '';
  private lastLevels = '';

  constructor() {
    this.root = el(`<div class="hud">
      <div class="scorebug">
        <div class="sb-team blue"><span class="sb-label">BLUE</span><b class="sb-score" data-a="blue">0</b></div>
        <div class="sb-mid"><div class="sb-phase"></div><div class="clock">0:00</div><div class="sb-season"></div></div>
        <div class="sb-team red"><b class="sb-score" data-a="red">0</b><span class="sb-label">RED</span></div>
      </div>
      <div class="sb-status"></div>
      <div class="auto-banner hidden"></div>
      <div class="countdown"></div>
      <div class="splash"></div>
      <div class="feed"></div>
      <div class="toast"></div>
      <canvas class="minimap" width="440" height="220"></canvas>
      <div class="robot-panel cut">
        <div class="rp-head"><b class="rp-num"></b><span class="rp-name"></span></div>
        <div class="rp-held"></div>
        <div class="rp-action"></div>
        <div class="rp-levels"></div>
        <div class="rp-tele">
          <span><b class="spd">0.00</b> m/s</span><span class="hdg"></span><span class="drive"></span>
        </div>
        <div class="meter"><i></i></div>
      </div>
      <canvas class="module-canvas" width="200" height="200"></canvas>
      <div class="hints">
        <div class="cam-chip">Camera · <b class="cam"></b></div>
        <div class="hint-row"></div>
      </div>
      <div class="help cut hidden"><h3>Controls</h3>${controlsTable()}</div>
    </div>`);
    this.canvas = $(this.root, '.module-canvas');
    this.ctx = this.canvas.getContext('2d')!;
    this.map = $(this.root, '.minimap');
    this.mapCtx = this.map.getContext('2d')!;
  }

  toggleHelp(force?: boolean) {
    $(this.root, '.help').classList.toggle('hidden', force === undefined ? undefined : !force);
  }

  splash(text: string, cls = '') {
    const s = $(this.root, '.splash');
    s.textContent = text;
    s.className = `splash show ${cls}`;
    clearTimeout(this.splashTimer);
    this.splashTimer = window.setTimeout(() => s.classList.remove('show'), 1300);
  }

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
    this.toastTimer = window.setTimeout(() => t.classList.remove('show'), 1600);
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
    const statusHtml = s.status.map((x) => `<span class="${/AMPLIFIED|ACTIVE|LIVE/.test(x) ? 'on' : ''}">${esc(x)}</span>`).join('');
    if (st.innerHTML !== statusHtml) st.innerHTML = statusHtml;
    const cd = $(r, '.countdown');
    cd.textContent = s.countdown !== null ? String(s.countdown) : '';
    cd.classList.toggle('show', s.countdown !== null);
    const ab = $(r, '.auto-banner');
    ab.classList.toggle('hidden', !s.autoBanner);
    if (s.autoBanner) ab.textContent = s.autoBanner;
    const m = Math.floor(s.clockSeconds / 60);
    const sec = Math.floor(s.clockSeconds % 60);
    $(r, '.clock').textContent = `${m}:${sec.toString().padStart(2, '0')}`;

    // Robot panel
    const panel = $(r, '.robot-panel');
    panel.dataset.alliance = s.alliance;
    $(r, '.rp-num').textContent = s.teamNumber;
    $(r, '.rp-name').textContent = s.robotName;
    const heldKey = JSON.stringify([s.mech.held, s.mech.capacity, s.mech.mode]);
    if (heldKey !== this.lastHeld) {
      this.lastHeld = heldKey;
      const held = $(r, '.rp-held');
      if (s.mech.capacity) {
        const n = s.mech.held.length;
        // A physical hopper has no set capacity: just the count.
        const finite = Number.isFinite(s.mech.capacity);
        held.innerHTML = `${finite ? `<span class="cap"><i style="width:${Math.min(100, (n / s.mech.capacity!) * 100)}%;background:${s.mech.held[0]?.color ?? '#ffd400'}"></i></span>` : ''}<b>${finite ? `${n}/${s.mech.capacity}` : `${n} FUEL`}</b>${s.mech.mode ? `<em>${esc(s.mech.mode)}</em>` : ''}`;
      } else {
        held.innerHTML =
          (s.mech.held.length ? s.mech.held.map((h) => `<span class="chip" style="--pc:${h.color}"><i></i>${esc(h.label)}</span>`).join('') : '<span class="chip empty"><i></i>EMPTY</span>') +
          (s.mech.mode ? `<em>MODE · ${esc(s.mech.mode)}</em>` : '');
      }
    }
    $(r, '.rp-action').textContent = s.mech.action;
    const levelKey = s.levelLabels ? s.levelLabels.join() + s.level : '';
    if (levelKey !== this.lastLevels) {
      this.lastLevels = levelKey;
      $(r, '.rp-levels').innerHTML = s.levelLabels ? s.levelLabels.map((l, i) => `<span class="${i + 1 === s.level ? 'on' : ''}">${esc(l)}</span>`).join('') : '';
    }
    $(r, '.spd').textContent = s.speed.toFixed(2);
    const hdg = ((s.heading * 180) / Math.PI + 360) % 360;
    $(r, '.hdg').textContent = `${hdg.toFixed(0).padStart(3, '0')}°`;
    let drive = DRIVE_MODE_LABELS[s.driveMode];
    if (s.brakeLock) drive = 'X-LOCK';
    else if (s.precision) drive += ' · slow';
    $(r, '.drive').textContent = drive + (s.gamepad ? ' · 🎮' : '');
    ($(r, '.meter i') as HTMLElement).style.width = `${Math.min(100, (s.speed / s.maxSpeed) * 100).toFixed(1)}%`;
    $(r, '.cam').textContent = CAMERA_LABELS[s.camera];
    const ctlKey = JSON.stringify(s.controls);
    if (ctlKey !== this.lastControls) {
      this.lastControls = ctlKey;
      $(r, '.hint-row').innerHTML = [...s.controls.slice(0, 4), ['C', 'Camera'], ['H', 'Help'], ['Esc', 'Menu']]
        .map(([k, l]) => `<span><span class="kbd">${esc(k)}</span>${esc(l)}</span>`)
        .join('');
    }
    this.canvas.classList.toggle('hidden', !s.showModules);
    if (s.showModules) this.drawModules(s);
  }

  /** Top-down mini-map (call at a reduced rate). */
  drawMap(ms: MapState) {
    const c = this.mapCtx;
    const Wpx = this.map.width;
    const Hpx = this.map.height;
    const pad = 8;
    const sx = (Wpx - 2 * pad) / ms.length;
    const sy = (Hpx - 2 * pad) / ms.width;
    // Driver's perspective: blue drives toward +x (left→right); red is flipped.
    const flip = ms.alliance === 'red';
    const P = (x: number, y: number): [number, number] => (flip ? [pad + (ms.length - x) * sx, pad + y * sy] : [pad + x * sx, pad + (ms.width - y) * sy]);
    c.clearRect(0, 0, Wpx, Hpx);
    c.fillStyle = 'rgba(10,13,18,0.78)';
    c.fillRect(0, 0, Wpx, Hpx);
    c.strokeStyle = '#3a424e';
    c.lineWidth = 2;
    c.strokeRect(pad, pad, Wpx - 2 * pad, Hpx - 2 * pad);
    c.strokeStyle = 'rgba(255,255,255,0.25)';
    c.beginPath();
    c.moveTo(Wpx / 2, pad);
    c.lineTo(Wpx / 2, Hpx - pad);
    c.stroke();
    for (const sh of ms.shapes) {
      c.fillStyle = sh.fill;
      c.beginPath();
      sh.poly.forEach(([x, y], i) => {
        const [px, py] = P(x, y);
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      });
      c.closePath();
      c.fill();
    }
    for (const p of ms.pieces) {
      const [px, py] = P(p.x, p.y);
      c.fillStyle = p.color;
      c.fillRect(px - 2, py - 2, 4, 4);
    }
    const [rx, ry] = P(ms.robot.x, ms.robot.y);
    const h = flip ? Math.PI - ms.robot.heading : -ms.robot.heading;
    c.save();
    c.translate(rx, ry);
    c.rotate(h);
    const s = ms.robotSize * sx;
    c.fillStyle = ms.alliance === 'blue' ? '#2f74ff' : '#ff3b3b';
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.fillRect(-s / 2, -s / 2, s, s);
    c.strokeRect(-s / 2, -s / 2, s, s);
    c.fillStyle = '#f2c230';
    c.beginPath();
    c.moveTo(s / 2 + 5, 0);
    c.lineTo(s / 2 - 2, -5);
    c.lineTo(s / 2 - 2, 5);
    c.fill();
    c.restore();
  }

  private drawModules(s: HudState) {
    const c = this.ctx;
    const W = this.canvas.width;
    c.clearRect(0, 0, W, W);
    c.save();
    c.translate(W / 2, W / 2);
    const scale = W / 1.15;
    const px = (x: number, y: number): [number, number] => [-y * scale, -x * scale];
    const hx = Math.max(...s.modules.map((m) => Math.abs(m.x))) + 0.08;
    const hy = Math.max(...s.modules.map((m) => Math.abs(m.y))) + 0.08;
    c.strokeStyle = '#3a424e';
    c.lineWidth = 2;
    const [ax, ay] = px(hx, hy);
    c.strokeRect(ax, ay, -2 * ax, -2 * ay);
    c.fillStyle = '#f2c230';
    c.beginPath();
    c.moveTo(0, -hx * scale - 12);
    c.lineTo(-7, -hx * scale - 3);
    c.lineTo(7, -hx * scale - 3);
    c.fill();
    s.modules.forEach((m, i) => {
      const w = s.wheels[i];
      if (!w) return;
      const [cx, cy] = px(m.x, m.y);
      const len = 10 + Math.min(1, Math.abs(w.speed) / s.maxSpeed) * 26;
      const dir = w.speed >= 0 ? 1 : -1;
      const vx = -Math.sin(w.angle);
      const vy = -Math.cos(w.angle);
      c.save();
      c.translate(cx, cy);
      c.rotate(Math.atan2(vy, vx));
      c.fillStyle = '#1d222b';
      c.fillRect(-12, -7, 24, 14);
      c.fillStyle = w.slipping ? '#ff3b3b' : '#e9edf2';
      c.fillRect(-9, -4, 18, 8);
      c.restore();
      c.strokeStyle = w.slipping ? '#ff3b3b' : '#f2c230';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + vx * len * dir, cy + vy * len * dir);
      c.stroke();
    });
    c.restore();
  }
}
