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

  constructor(handlers: { again: () => void; free: () => void; menu: () => void }) {
    this.root = el(`<div class="overlay hidden"><div class="results cut"></div></div>`);
    this.root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act === 'again') handlers.again();
      if (act === 'free') handlers.free();
      if (act === 'menu') handlers.menu();
    });
  }

  get open() {
    return !this.root.classList.contains('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  show(alliance: 'blue' | 'red', blue: AllianceScore, red: AllianceScore, stats: MatchStats, title: string) {
    const mine = alliance === 'blue' ? blue : red;
    const theirs = alliance === 'blue' ? red : blue;
    const verdict = mine.total > theirs.total ? 'VICTORY' : mine.total === theirs.total ? 'TIE' : 'DEFEAT';
    const acc = stats.shots ? Math.round((stats.scored / stats.shots) * 100) : 0;
    $(this.root, '.results').innerHTML = `
      <h2>MATCH RESULTS · ${esc(title)}</h2>
      <div class="final">
        <div class="side blue"><span>BLUE</span><b>${blue.total}</b></div>
        <div class="vs">VS</div>
        <div class="side red"><span>RED</span><b>${red.total}</b></div>
      </div>
      <div class="verdict">${verdict}</div>
      <div class="stats-row">
        <div><b>${stats.scored}</b><span>Notes scored</span></div>
        <div><b>${acc}%</b><span>Shot accuracy (${stats.shots})</span></div>
        <div><b>${stats.intakes}</b><span>Intakes</span></div>
        <div><b>${stats.topSpeed.toFixed(2)}</b><span>Top speed m/s</span></div>
      </div>
      <table class="breakdown">
        <tr><th>${alliance.toUpperCase()} ALLIANCE</th><th class="n">COUNT</th><th class="n">POINTS</th></tr>
        ${mine.lines.map((l) => `<tr class="${l.count ? '' : 'zero'}"><td>${esc(l.label)}</td><td class="n">${l.count}</td><td class="n">${l.points}</td></tr>`).join('')}
        <tr class="total"><td>Total</td><td></td><td class="n">${mine.total}</td></tr>
      </table>
      <div class="results-actions">
        <button class="btn" data-act="menu">Main menu</button>
        <button class="btn" data-act="free">Free drive</button>
        <button class="btn primary" data-act="again">Play again <span class="kbd">Enter</span></button>
      </div>`;
    this.root.classList.remove('hidden');
  }
}
