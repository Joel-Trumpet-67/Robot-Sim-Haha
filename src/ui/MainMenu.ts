import type { RobotDefinition } from '../robot/types';
import type { Alliance } from '../seasons/types';
import type { SeasonInfo } from '../seasons';
import { robotStats } from '../robot/stats';
import { $, el, esc } from './dom';

export interface MenuSelection {
  seasonId: string;
  robotId: string;
  alliance: Alliance;
  station: number;
  mode: 'match' | 'free';
}

export class MainMenu {
  readonly root: HTMLElement;
  private sel: MenuSelection;

  constructor(
    private readonly seasons: SeasonInfo[],
    public robots: RobotDefinition[],
    initial: MenuSelection,
    private readonly onChange: (s: MenuSelection) => void,
    private readonly onStart: (s: MenuSelection) => void,
  ) {
    this.sel = { ...initial };
    this.root = el(`<div class="menu">
      <section class="menu-left">
        <div>
          <div class="wordmark">FIELD<span>/</span>ORIENTED<small>FRC DRIVING SIMULATOR</small></div>
          <div class="phase-tag">SINGLE-PLAYER PRACTICE</div>
        </div>
        <div class="step">
          <div class="step-head"><span class="step-num">01</span><span class="label">Season</span></div>
          <div class="season-list"></div>
          <div class="note-text">More seasons are planned; each one plugs in as a self-contained module.</div>
        </div>
        <div class="step">
          <div class="step-head"><span class="step-num">02</span><span class="label">Alliance</span></div>
          <div class="seg alliance-seg">
            <button class="blue" data-alliance="blue">BLUE</button>
            <button class="red" data-alliance="red">RED</button>
          </div>
        </div>
        <div class="step">
          <div class="step-head"><span class="step-num">03</span><span class="label">Driver station</span></div>
          <div class="seg station-seg">
            <button data-station="0">1</button><button data-station="1">2</button><button data-station="2">3</button>
          </div>
        </div>
        <div class="step">
          <div class="step-head"><span class="step-num">04</span><span class="label">Mode</span></div>
          <div class="seg mode-seg">
            <button data-mode="match">PRACTICE MATCH</button>
            <button data-mode="free">FREE DRIVE</button>
          </div>
          <div class="note-text mode-note"></div>
        </div>
        <div class="start-row">
          <button class="btn primary block start-btn"><span class="start-label">Start</span> <span>▶</span></button>
          <div class="start-hint"><span class="kbd">Enter</span> or controller <span class="kbd">A</span> to start</div>
        </div>
      </section>
      <div></div>
      <aside class="menu-right"><div class="label">Robot</div><div class="seg robot-seg"></div><div class="robot-slot"></div></aside>
    </div>`);

    $(this.root, '.start-btn').addEventListener('click', () => this.onStart(this.sel));
    this.root.querySelectorAll<HTMLButtonElement>('[data-alliance]').forEach((b) =>
      b.addEventListener('click', () => this.update({ alliance: b.dataset.alliance as Alliance })),
    );
    this.root.querySelectorAll<HTMLButtonElement>('[data-station]').forEach((b) =>
      b.addEventListener('click', () => this.update({ station: Number(b.dataset.station) })),
    );
    this.root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => this.update({ mode: b.dataset.mode as 'match' | 'free' })),
    );
    this.render();
  }

  get selection() {
    return this.sel;
  }

  private update(patch: Partial<MenuSelection>) {
    this.sel = { ...this.sel, ...patch };
    this.render();
    this.onChange(this.sel);
  }

  private render() {
    const list = $(this.root, '.season-list');
    list.innerHTML = '';
    for (const s of this.seasons) {
      const card = el<HTMLButtonElement>(`<button class="season-card cut ${s.id === this.sel.seasonId ? 'active' : ''}">
        <div class="season-year">${s.year}</div>
        <div><div class="season-name">${esc(s.name)}</div><div class="season-tag">${esc(s.tagline)}</div></div>
      </button>`);
      card.addEventListener('click', () => this.update({ seasonId: s.id }));
      list.appendChild(card);
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-alliance]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.alliance === this.sel.alliance)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-station]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.station) === this.sel.station)));

    this.root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === this.sel.mode)));
    const season = this.seasons.find((x) => x.id === this.sel.seasonId) ?? this.seasons[0];
    $(this.root, '.mode-note').textContent =
      this.sel.mode === 'match'
        ? `Full match with AUTO, TELEOP and ENDGAME, scored by the ${season.year} rules`
        : 'No clock. Practice driving, intaking and shooting; scoring still counts.';
    $(this.root, '.start-label').textContent = this.sel.mode === 'match' ? 'Start practice match' : 'Start free drive';
    const seg = $(this.root, '.robot-seg');
    seg.innerHTML = '';
    for (const r of this.robots) {
      const b = el<HTMLButtonElement>(`<button aria-pressed="${r.id === this.sel.robotId}">${esc(r.teamNumber)}</button>`);
      b.addEventListener('click', () => this.update({ robotId: r.id }));
      seg.appendChild(b);
    }
    const robot = this.robots.find((r) => r.id === this.sel.robotId) ?? this.robots[0];
    const st = robotStats(robot);
    const bar = (label: string, frac: number, val: string) =>
      `<div class="stat"><span>${label}</span><span class="bar"><i style="width:${Math.round(Math.min(1, frac) * 100)}%"></i></span><span class="val">${val}</span></div>`;
    $(this.root, '.robot-slot').innerHTML = `<div class="robot-card cut">
      <div class="robot-team"><b>${esc(robot.teamNumber)}</b><span>${esc(robot.teamName)}</span></div>
      <div class="robot-name">${esc(robot.robotName)}</div>
      <p class="robot-summary">${esc(robot.summary)}</p>
      <div>
        ${bar('Top speed', st.topSpeed / 5.5, `${st.topSpeed.toFixed(2)} m/s`)}
        ${bar('Acceleration', st.accel / 12, `${st.accel.toFixed(1)} m/s²`)}
        ${bar('Turn rate', st.maxOmegaDeg / 720, `${Math.round(st.maxOmegaDeg)}°/s`)}
      </div>
      <div class="spec-grid">
        <div><span class="k">Drivetrain</span><span>${esc(st.drivetrain)}</span></div>
        <div><span class="k">Gearing</span><span>${esc(st.gearing)}</span></div>
        <div><span class="k">Weight</span><span>${Math.round(st.massLb)} lb w/ bumpers</span></div>
        <div><span class="k">Height</span><span>${(robot.height / 0.0254).toFixed(0)}" stowed</span></div>
      </div>
      <div class="mech">
        ${robot.mechanisms
          .map(
            (m) => `<div class="mech-row"><span>${esc(m.name)}</span><small>${esc(m.description)}</small></div>`,
          )
          .join('')}
      </div>
    </div>`;
  }
}
