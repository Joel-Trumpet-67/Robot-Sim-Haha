import { robotStats } from '../robot/stats';
import type { RobotDefinition } from '../robot/types';
import type { SeasonInfo } from '../seasons';
import type { Alliance, SeasonDefinition } from '../seasons/types';
import { CAMERA_LABELS, CAMERA_MODES, type CameraMode } from '../render/CameraRig';
import { seasonArt } from './art';
import { $, el, esc } from './dom';

export type MenuScreen = 'title' | 'season' | 'robot' | 'setup';

export interface MatchSetup {
  mode: 'match' | 'free';
  alliance: Alliance;
  station: number;
  autoId: string | null;
  camera: CameraMode;
}

export interface MenuCallbacks {
  /** Load a season and rebuild the field; resolves with the definition. */
  chooseSeason(id: string): Promise<SeasonDefinition>;
  /** Show this robot in the 3D preview. */
  previewRobot(def: RobotDefinition): void;
  start(robot: RobotDefinition, setup: MatchSetup): void;
  openSettings(tab: 'settings' | 'controls'): void;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const RATING_LABELS: [keyof RobotDefinition['ratings'], string][] = [
  ['speed', 'Speed'],
  ['scoring', 'Scoring'],
  ['auto', 'Autonomous'],
  ['endgame', 'Endgame'],
  ['defense', 'Defense'],
];

/** Multi-screen front end: title → season → robot → match setup. Keyboard, mouse and pad. */
export class Menus {
  readonly root: HTMLElement;
  screen: MenuScreen = 'title';
  season: SeasonDefinition | null = null;
  robot: RobotDefinition | null = null;
  setup: MatchSetup = { mode: 'match', alliance: 'blue', station: 1, autoId: null, camera: 'driver' };
  private busy = false;

  constructor(
    private readonly seasons: SeasonInfo[],
    private readonly cb: MenuCallbacks,
  ) {
    this.root = el(`<div class="menus"></div>`);
    this.root.addEventListener('keydown', (e) => this.onKey(e));
    this.render();
  }

  get visible() {
    return !this.root.classList.contains('hidden');
  }

  show(screen: MenuScreen) {
    this.screen = screen;
    this.root.classList.remove('hidden');
    this.render();
  }

  hide() {
    this.root.classList.add('hidden');
  }

  /** Gamepad / external navigation. */
  nav(dir: 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back') {
    if (!this.visible) return;
    if (dir === 'back') return this.back();
    if (dir === 'confirm') {
      (document.activeElement as HTMLElement | null)?.click();
      return;
    }
    this.moveFocus(dir === 'up' || dir === 'left' ? -1 : 1);
  }

  private onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      this.back();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.moveFocus(1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      this.moveFocus(-1);
    }
  }

  private moveFocus(d: number) {
    const items = [...this.root.querySelectorAll<HTMLElement>('[data-nav]:not([disabled])')];
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = items[(i + d + items.length) % items.length] ?? items[0];
    next.focus();
  }

  private back() {
    if (this.screen === 'setup') this.show('robot');
    else if (this.screen === 'robot') this.show('season');
    else if (this.screen === 'season') this.show('title');
  }

  private focusFirst(sel = '[data-nav]') {
    requestAnimationFrame(() => this.root.querySelector<HTMLElement>(sel)?.focus());
  }

  private head(title: string, step: string) {
    return `<header class="scr-head"><button class="back" data-back data-nav>‹ BACK</button><h1>${title}</h1><span class="step">${step}</span></header>`;
  }

  private render() {
    const r = this.root;
    switch (this.screen) {
      case 'title':
        r.innerHTML = `<section class="scr scr-title">
          <div class="title-mark">FIELD<span>/</span>ORIENTED<small>FRC DRIVING SIMULATOR</small></div>
          <nav class="title-nav">
            <button class="tbtn primary" data-go="season" data-nav>PLAY</button>
            <button class="tbtn" data-settings="settings" data-nav>SETTINGS</button>
            <button class="tbtn" data-settings="controls" data-nav>CONTROLS</button>
          </nav>
          <div class="title-foot">${this.seasons.length} seasons · single-player practice · fan-made, not affiliated with <i>FIRST</i>®</div>
        </section>`;
        this.focusFirst();
        break;
      case 'season':
        r.innerHTML = `<section class="scr scr-season">${this.head('SELECT SEASON', 'STEP 1 / 3')}
          <div class="season-grid">${this.seasons
            .map(
              (s) => `<button class="scard ${this.season?.id === s.id ? 'active' : ''}" data-season="${s.id}" data-nav style="--c1:${s.colors[0]};--c2:${s.colors[1]}">
                <div class="scard-art">${seasonArt(s.id)}</div>
                <div class="scard-body">
                  <div class="scard-year">${s.year}</div>
                  <div class="scard-name">${esc(s.name)}</div>
                  <div class="scard-tag">${esc(s.tagline)}</div>
                  <ul>${s.objective.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
                </div>
              </button>`,
            )
            .join('')}</div>
          <div class="scr-hint"><span class="kbd">←</span><span class="kbd">→</span> choose · <span class="kbd">Enter</span> select · <span class="kbd">Esc</span> back</div>
        </section>`;
        this.focusFirst(this.season ? `[data-season="${this.season.id}"]` : '[data-season]');
        break;
      case 'robot':
        this.renderRobot();
        break;
      case 'setup':
        this.renderSetup();
        break;
    }
    this.bind();
  }

  private renderRobot() {
    const s = this.season!;
    if (!this.robot || this.robot.season !== s.id) this.robot = s.robots[0];
    const list = s.robots
      .map(
        (rb) => `<button class="rtile ${rb.id === this.robot!.id ? 'active' : ''}" data-robot="${rb.id}" data-nav style="--rc:${hex(rb.colors.primary)}">
          <span class="rt-num">${esc(rb.teamNumber)}</span>
          <span class="rt-meta"><b>${esc(rb.teamName)}</b><small>${esc(rb.robotName)}</small></span>
          <span class="rt-arch">${esc(rb.archetype)}</span>
        </button>`,
      )
      .join('');
    this.root.innerHTML = `<section class="scr scr-robot">${this.head(`SELECT ROBOT · ${s.year} ${esc(s.name)}`, 'STEP 2 / 3')}
      <div class="robot-layout">
        <div class="roster">${list}</div>
        <div class="preview-gap"><div class="preview-tag">LIVE PREVIEW</div></div>
        <div class="details cut"></div>
      </div>
    </section>`;
    this.renderDetails();
    this.focusFirst(`[data-robot="${this.robot.id}"]`);
  }

  private renderDetails() {
    const rb = this.robot!;
    const st = robotStats(rb);
    const bars = RATING_LABELS.map(
      ([k, label]) => `<div class="rbar"><span>${label}</span><span class="track"><i style="width:${rb.ratings[k] * 10}%"></i></span><b>${rb.ratings[k]}</b></div>`,
    ).join('');
    $(this.root, '.details').innerHTML = `
      <div class="d-team" style="--rc:${hex(rb.colors.primary)}"><b>${esc(rb.teamNumber)}</b><span>${esc(rb.teamName)}<small>${esc(rb.location ?? '')}</small></span></div>
      <div class="d-name">${esc(rb.robotName)}</div>
      <div class="d-arch">${esc(rb.archetype)}</div>
      <p class="d-sum">${esc(rb.summary)}</p>
      <div class="d-bars">${bars}</div>
      <div class="spec-grid">
        <div><span class="k">Top speed</span><span>${st.topSpeed.toFixed(2)} m/s</span></div>
        <div><span class="k">Acceleration</span><span>${st.accel.toFixed(1)} m/s²</span></div>
        <div><span class="k">Drivetrain</span><span>${esc(st.drivetrain)}</span></div>
        <div><span class="k">Gearing</span><span>${esc(st.gearing)}</span></div>
        <div><span class="k">Weight</span><span>${Math.round(st.massLb)} lb</span></div>
        <div><span class="k">Height</span><span>${(rb.height / 0.0254).toFixed(0)}"</span></div>
      </div>
      <div class="mech">${rb.mechanisms.map((m) => `<div class="mech-row"><span>${esc(m.name)}</span><small>${esc(m.description)}</small></div>`).join('')}</div>
      ${rb.inspiredBy ? `<p class="d-note">${esc(rb.inspiredBy)}</p>` : ''}
      <button class="btn primary block" data-go="setup" data-nav>Select ${esc(rb.teamNumber)} <span>▶</span></button>`;
    this.bindIn($(this.root, '.details'));
  }

  private renderSetup() {
    const s = this.season!;
    const rb = this.robot!;
    const autos = s.autos.filter((a) => !a.requires || a.requires(rb));
    if (this.setup.autoId && !autos.some((a) => a.id === this.setup.autoId)) this.setup.autoId = null;
    const seg = (key: string, opts: [string, string][], cur: string) =>
      `<div class="seg">${opts.map(([v, l]) => `<button data-set="${key}" data-val="${v}" aria-pressed="${v === cur}" data-nav ${key === 'alliance' ? `class="${v}"` : ''}>${l}</button>`).join('')}</div>`;
    const t = s.timing;
    const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    this.root.innerHTML = `<section class="scr scr-setup">${this.head('MATCH SETUP', 'STEP 3 / 3')}
      <div class="setup-layout">
        <div class="setup-col cut">
          <div class="field-row"><div class="label">Mode</div>${seg('mode', [['match', 'PRACTICE MATCH'], ['free', 'FREE DRIVE']], this.setup.mode)}</div>
          <div class="field-row"><div class="label">Alliance</div>${seg('alliance', [['blue', 'BLUE'], ['red', 'RED']], this.setup.alliance)}</div>
          <div class="field-row"><div class="label">Driver station</div>${seg('station', [['0', '1'], ['1', '2'], ['2', '3']], String(this.setup.station))}</div>
          <div class="field-row"><div class="label">Camera</div>${seg('camera', CAMERA_MODES.map((c) => [c, CAMERA_LABELS[c].toUpperCase()]), this.setup.camera)}</div>
          <div class="field-row ${this.setup.mode === 'free' ? 'dim' : ''}"><div class="label">Autonomous</div>
            <div class="autos">
              <button class="auto ${this.setup.autoId === null ? 'active' : ''}" data-auto="" data-nav><b>Manual</b><small>Drive the AUTO period yourself.</small></button>
              ${autos.map((a) => `<button class="auto ${this.setup.autoId === a.id ? 'active' : ''}" data-auto="${a.id}" data-nav><b>${esc(a.name)}</b><small>${esc(a.description)}</small></button>`).join('')}
            </div>
          </div>
        </div>
        <div class="setup-side">
          <div class="sum-robot cut" style="--rc:${hex(rb.colors.primary)}"><b>${esc(rb.teamNumber)}</b><span>${esc(rb.robotName)}<small>${esc(rb.teamName)} · ${esc(rb.archetype)}</small></span></div>
          <div class="sum-format cut">
            <div class="label">${s.year} ${esc(s.name)} match</div>
            <div class="fmt"><span><b>${t.auto}s</b>AUTO</span><span><b>${t.transition}s</b>DELAY</span><span><b>${fmt(t.teleop)}</b>TELEOP</span><span><b>${t.endgame}s</b>ENDGAME</span></div>
          </div>
          <div class="sum-controls cut"><div class="label">Controls</div>${(s.controls ?? []).map(([k, l]) => `<div class="ctl"><span class="kbd">${esc(k)}</span>${esc(l)}</div>`).join('')}</div>
          <button class="btn primary block start" data-start data-nav>${this.setup.mode === 'match' ? 'START MATCH' : 'START FREE DRIVE'} <span>▶</span></button>
        </div>
      </div>
    </section>`;
    this.focusFirst('[data-start]');
  }

  private bind() {
    this.bindIn(this.root);
  }

  private bindIn(scope: HTMLElement) {
    scope.querySelectorAll<HTMLElement>('[data-back]').forEach((b) => (b.onclick = () => this.back()));
    scope.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => (b.onclick = () => this.show(b.dataset.go as MenuScreen)));
    scope.querySelectorAll<HTMLElement>('[data-settings]').forEach((b) => (b.onclick = () => this.cb.openSettings(b.dataset.settings as 'settings' | 'controls')));
    scope.querySelectorAll<HTMLElement>('[data-season]').forEach(
      (b) =>
        (b.onclick = async () => {
          if (this.busy) return;
          this.busy = true;
          b.classList.add('loading');
          try {
            this.season = await this.cb.chooseSeason(b.dataset.season!);
            this.robot = this.season.robots[0];
            this.cb.previewRobot(this.robot);
            this.show('robot');
          } finally {
            this.busy = false;
            b.classList.remove('loading');
          }
        }),
    );
    scope.querySelectorAll<HTMLElement>('[data-robot]').forEach((b) => {
      const pick = () => {
        const rb = this.season!.robots.find((x) => x.id === b.dataset.robot)!;
        if (rb.id === this.robot?.id) return;
        this.robot = rb;
        this.root.querySelectorAll('.rtile').forEach((t) => t.classList.toggle('active', t === b));
        this.cb.previewRobot(rb);
        this.renderDetails();
      };
      // Focus (keyboard/pad browsing) previews; a click on the already-selected tile confirms.
      let selectedBeforePress = false;
      b.onpointerdown = () => (selectedBeforePress = this.robot?.id === b.dataset.robot);
      b.onfocus = pick;
      b.onclick = (e) => {
        const keyboard = e.detail === 0;
        if ((keyboard || selectedBeforePress) && this.robot?.id === b.dataset.robot) this.show('setup');
        else pick();
        selectedBeforePress = false;
      };
    });
    scope.querySelectorAll<HTMLElement>('[data-set]').forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.set as keyof MatchSetup;
          const v = b.dataset.val!;
          (this.setup as unknown as Record<string, unknown>)[k] = k === 'station' ? Number(v) : v;
          this.renderSetup();
          this.bind();
          this.root.querySelector<HTMLElement>(`[data-set="${k}"][data-val="${v}"]`)?.focus();
        }),
    );
    scope.querySelectorAll<HTMLElement>('[data-auto]').forEach(
      (b) =>
        (b.onclick = () => {
          this.setup.autoId = b.dataset.auto || null;
          this.renderSetup();
          this.bind();
          this.root.querySelector<HTMLElement>(`[data-auto="${b.dataset.auto}"]`)?.focus();
        }),
    );
    scope.querySelectorAll<HTMLElement>('[data-start]').forEach((b) => (b.onclick = () => this.cb.start(this.robot!, { ...this.setup })));
  }
}
