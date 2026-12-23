import { settings, type SimSettings } from '../core/Settings';
import { $, el } from './dom';
import { controlsTable } from './controlsHelp';

type Tab = 'settings' | 'controls';

interface SliderSpec {
  key: keyof SimSettings;
  name: string;
  desc: string;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
}

const SLIDERS: SliderSpec[] = [
  { key: 'translationScale', name: 'Translation speed', desc: 'Fraction of the robot’s top speed at full stick', min: 0.2, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: 'rotationScale', name: 'Rotation speed', desc: 'Fraction of the robot’s max turn rate', min: 0.2, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: 'precisionScale', name: 'Precision mode', desc: 'Speed multiplier while holding Shift / LB', min: 0.1, max: 0.8, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: 'deadband', name: 'Stick deadband', desc: 'Controller only', min: 0, max: 0.3, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: 'responseCurve', name: 'Response curve', desc: '1 = linear, 2 = squared, 3 = cubic (controller)', min: 1, max: 3, step: 0.1, fmt: (v) => `${v.toFixed(1)}×` },
  { key: 'commandSlew', name: 'Command slew limit', desc: 'Driver-side accel smoothing; 0 = off (physics only)', min: 0, max: 12, step: 0.5, fmt: (v) => (v === 0 ? 'off' : `${v} m/s²`) },
  { key: 'volume', name: 'Volume', desc: 'Robot and field sound effects', min: 0, max: 1, step: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: 'fov', name: 'Field of view', desc: 'Camera vertical FOV', min: 40, max: 90, step: 1, fmt: (v) => `${v}°` },
];

export class PauseMenu {
  readonly root: HTMLElement;
  private tab: Tab = 'settings';

  constructor(handlers: { resume: () => void; resetRobot: () => void; resetField: () => void; exit: () => void }) {
    this.root = el(`<div class="overlay hidden">
      <div class="pause cut">
        <nav class="pause-nav">
          <h2>PAUSED</h2>
          <button class="btn block" data-act="resume"><span class="resume-label">Resume</span> <span class="kbd">Esc</span></button>
          <button class="btn block in-match" data-act="resetRobot">Reset robot <span class="kbd">R</span></button>
          <button class="btn block in-match" data-act="resetField">Reset game pieces</button>
          <button class="btn block" data-tab="settings">Settings</button>
          <button class="btn block" data-tab="controls">Controls</button>
          <div style="flex:1"></div>
          <button class="btn block in-match" data-act="exit">Main menu</button>
        </nav>
        <div class="pause-body"></div>
      </div>
    </div>`);
    const acts: Record<string, () => void> = handlers;
    this.root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => b.addEventListener('click', () => acts[b.dataset.act!]()));
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        this.tab = b.dataset.tab as Tab;
        this.render();
      }),
    );
    this.render();
  }

  get open() {
    return !this.root.classList.contains('hidden');
  }

  /** `menu` mode hides in-match actions (opened from the title screen). */
  show(v: boolean, mode: 'pause' | 'menu' = 'pause', tab?: Tab) {
    this.root.classList.toggle('hidden', !v);
    this.root.classList.toggle('menu-mode', mode === 'menu');
    $(this.root, 'h2').textContent = mode === 'menu' ? 'OPTIONS' : 'PAUSED';
    if (tab) this.tab = tab;
    if (v) {
      this.render();
      $<HTMLButtonElement>(this.root, '[data-act="resume"]').focus();
    }
  }

  private render() {
    const body = $(this.root, '.pause-body');
    if (this.tab === 'controls') {
      body.innerHTML = `<h3>Controls</h3><div class="help-inline">${controlsTable()}</div>`;
      return;
    }
    const s = settings.get();
    body.innerHTML = `<h3>Driving & display</h3>
      <div class="setting"><div><div class="name">Drive mode</div><div class="desc">Field-relative is how most swerve teams drive</div></div>
        <select data-key="driveMode">
          <option value="field">Field-relative (driver station)</option>
          <option value="robot">Robot-relative</option>
          <option value="camera">Camera-relative</option>
        </select></div>
      ${SLIDERS.map(
        (sp) => `<div class="setting"><div><div class="name">${sp.name}</div><div class="desc">${sp.desc}</div></div>
          <input type="range" data-key="${sp.key}" min="${sp.min}" max="${sp.max}" step="${sp.step}" value="${s[sp.key]}">
          <output data-out="${sp.key}">${sp.fmt(s[sp.key] as number)}</output></div>`,
      ).join('')}
      <div class="setting"><div><div class="name">Shadows</div><div class="desc">Lower this if the frame rate drops</div></div>
        <select data-key="shadows"><option value="high">High</option><option value="medium">Medium</option><option value="off">Off</option></select></div>
      <div class="setting"><div><div class="name">Lighting effects</div><div class="desc">Ambient occlusion and glow; turn off if the frame rate drops</div></div>
        <select data-key="effects"><option value="on">On</option><option value="off">Off</option></select></div>
      <div class="setting"><div><div class="name">Swerve module overlay</div><div class="desc">Live wheel headings and speeds in the HUD</div></div>
        <input type="checkbox" data-key="showModuleOverlay" ${s.showModuleOverlay ? 'checked' : ''}></div>
      <div style="margin-top:18px"><button class="btn" data-reset>Restore defaults</button></div>`;

    body.querySelectorAll<HTMLSelectElement>('select[data-key]').forEach((sel) => {
      const key = sel.dataset.key as 'driveMode' | 'shadows' | 'effects';
      sel.value = String(s[key]);
      sel.addEventListener('change', () => settings.set(key, sel.value as never));
    });
    body.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((inp) => {
      const sp = SLIDERS.find((x) => x.key === inp.dataset.key)!;
      inp.addEventListener('input', () => {
        const v = Number(inp.value);
        settings.set(sp.key, v as never);
        $(body, `[data-out="${sp.key}"]`).textContent = sp.fmt(v);
      });
    });
    $<HTMLInputElement>(body, 'input[type=checkbox]').addEventListener('change', (e) =>
      settings.set('showModuleOverlay', (e.target as HTMLInputElement).checked),
    );
    $(body, '[data-reset]').addEventListener('click', () => {
      settings.reset();
      this.render();
    });
  }
}
