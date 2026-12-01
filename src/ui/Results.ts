import type { AllianceScore } from '../seasons/types';
import { $, el, esc } from './dom';

export interface MatchStats {
  shots: number;
  scored: number;
  intakes: number;
  topSpeed: number;
}

export class Results {
  readonly root: HTMLElement;

  constructor(handlers: { again: () => void; robot: () => void; menu: () => void }) {
    this.root = el(`<div class="overlay hidden"><div class="results cut"></div></div>`);
    this.root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act === 'again') handlers.again();
      if (act === 'robot') handlers.robot();
      if (act === 'menu') handlers.menu();
    });
  }

  get open() {
    return !this.root.classList.contains('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  show(o: {
    alliance: 'blue' | 'red';
    blue: AllianceScore;
    red: AllianceScore;
    stats: MatchStats;
    title: string;
    robot: string;
    rps: { label: string; earned: boolean; detail: string }[];
  }) {
    const mine = o.alliance === 'blue' ? o.blue : o.red;
    const theirs = o.alliance === 'blue' ? o.red : o.blue;
    const verdict = mine.total > theirs.total ? 'VICTORY' : mine.total === theirs.total ? 'TIE' : 'DEFEAT';
    const acc = o.stats.shots ? Math.round((o.stats.scored / o.stats.shots) * 100) : 0;
    const rows = mine.lines.filter((l) => l.count > 0);
    $(this.root, '.results').innerHTML = `
      <h2>MATCH RESULTS · ${esc(o.title)}</h2>
      <div class="final">
        <div class="side blue"><span>BLUE</span><b>${o.blue.total}</b></div>
        <div class="vs">VS</div>
        <div class="side red"><span>RED</span><b>${o.red.total}</b></div>
      </div>
      <div class="verdict">${verdict} <small>${esc(o.robot)}</small></div>
      <div class="stats-row">
        <div><b>${o.stats.scored}</b><span>Game pieces scored</span></div>
        <div><b>${acc}%</b><span>Accuracy (${o.stats.shots} attempts)</span></div>
        <div><b>${o.stats.intakes}</b><span>Intakes</span></div>
        <div><b>${o.stats.topSpeed.toFixed(2)}</b><span>Top speed m/s</span></div>
      </div>
      ${o.rps.length ? `<div class="rps">${o.rps.map((r) => `<span class="rp ${r.earned ? 'on' : ''}"><b>${r.earned ? '✓' : '·'} ${esc(r.label)} RP</b><small>${esc(r.detail)}</small></span>`).join('')}</div>` : ''}
      <table class="breakdown">
        <tr><th>${o.alliance.toUpperCase()} ALLIANCE</th><th class="n">COUNT</th><th class="n">POINTS</th></tr>
        ${rows.length ? rows.map((l) => `<tr><td>${esc(l.label)}</td><td class="n">${l.count}</td><td class="n">${l.points}</td></tr>`).join('') : '<tr class="zero"><td>No points scored</td><td></td><td class="n">0</td></tr>'}
        <tr class="total"><td>Total</td><td></td><td class="n">${mine.total}</td></tr>
      </table>
      <div class="results-actions">
        <button class="btn" data-act="menu">Main menu</button>
        <button class="btn" data-act="robot">Change robot</button>
        <button class="btn primary" data-act="again">Play again <span class="kbd">Enter</span></button>
      </div>`;
    this.root.classList.remove('hidden');
  }
}
