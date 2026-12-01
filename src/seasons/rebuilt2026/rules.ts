import type { Alliance, AllianceScore, MatchPhase, RobotView, RulesContext, SeasonRules } from '../types';
import * as C from './constants';
import { hubLights } from './field';

/**
 * 2026 REBUILT scoring (Game Manual 6.4–6.5), single-robot subset:
 *   FUEL 1 pt in an ACTIVE HUB (0 when inactive) · TOWER: AUTO L1 15; TELEOP L1 10 / L2 20 / L3 30
 * HUB activity (6.4.1): both active in AUTO, TRANSITION SHIFT (first 10 s of TELEOP) and END GAME
 * (last 30 s). In SHIFTS 1–4 (25 s each) only one HUB is active: the alliance that scored more
 * FUEL in AUTO (tie: random) is INACTIVE in SHIFTS 1 and 3. FUEL still counts for 3 s after a
 * HUB deactivates. Scored FUEL leaves the HUB through its base exits into the NEUTRAL ZONE.
 */
const POINTS = { fuelAuto: 1, fuel: 1, wasted: 0, towerAuto: 15, l1: 10, l2: 20, l3: 30 };
type Key = keyof typeof POINTS;
const LABELS: Record<Key, string> = {
  fuelAuto: 'Fuel (auto)',
  fuel: 'Fuel',
  wasted: 'Fuel in inactive hub',
  towerAuto: 'Tower L1 (auto)',
  l1: 'Tower L1',
  l2: 'Tower L2',
  l3: 'Tower L3',
};
const GRACE = 3;

interface AllianceState {
  counts: Record<Key, number>;
  feedCd: number;
  outpostLeft: number;
  wasActive: boolean;
  inactiveSince: number;
}

export function hubCenter(a: Alliance) {
  return a === 'blue' ? { x: C.HUB_X, y: C.CENTER_Y } : { x: C.FIELD_LENGTH - C.HUB_X, y: C.CENTER_Y };
}

export class RebuiltRules implements SeasonRules {
  private s: Record<Alliance, AllianceState> = { blue: this.fresh(), red: this.fresh() };
  private phase: MatchPhase = 'free';
  private elapsed = 0;
  private remaining = 0;
  private time = 0;
  autoWinner: Alliance | null = null;

  private fresh(): AllianceState {
    return { counts: Object.fromEntries(Object.keys(POINTS).map((k) => [k, 0])) as Record<Key, number>, feedCd: 0, outpostLeft: 24, wasActive: true, inactiveSince: -99 };
  }

  reset() {
    this.s = { blue: this.fresh(), red: this.fresh() };
    this.autoWinner = null;
    this.time = 0;
  }

  private add(ctx: RulesContext, a: Alliance, k: Key, silent = false) {
    this.s[a].counts[k]++;
    if (!silent) ctx.emit({ type: 'score', alliance: a, points: POINTS[k], label: LABELS[k] });
  }

  /** Is this alliance's HUB active right now (ignoring the grace period)? */
  hubActive(a: Alliance): boolean {
    if (this.phase !== 'teleop') return true;
    const t = this.elapsed;
    if (t < 10 || t >= 110) return true;
    const shift = Math.floor((t - 10) / 25) + 1;
    const winnerOff = shift === 1 || shift === 3;
    return a === this.autoWinner ? !winnerOff : winnerOff;
  }

  /** Seconds until this HUB changes state (teleop shifts only), or null. */
  private untilChange(): number | null {
    if (this.phase !== 'teleop') return null;
    const t = this.elapsed;
    if (t >= 110) return null;
    const edge = t < 10 ? 10 : 10 + Math.ceil((t - 10 + 1e-6) / 25) * 25;
    return Math.max(0, edge - t);
  }

  private counts(a: Alliance) {
    const st = this.s[a];
    return this.hubActive(a) || this.time - st.inactiveSince < GRACE || (this.phase === 'post' && this.elapsed < GRACE) || this.phase === 'transition';
  }

  step(ctx: RulesContext, dt: number) {
    this.phase = ctx.phase;
    this.elapsed = ctx.phaseElapsed;
    this.remaining = ctx.phaseRemaining;
    this.time += dt;
    for (const a of ['blue', 'red'] as Alliance[]) {
      const st = this.s[a];
      const act = this.hubActive(a);
      if (st.wasActive && !act) st.inactiveSince = this.time;
      st.wasActive = act;
      st.feedCd = Math.max(0, st.feedCd - dt);
      const light = hubLights[a];
      if (light) {
        const u = this.untilChange();
        const warn = act && u !== null && u < 3;
        light.emissiveIntensity = !act ? 0.08 : warn ? 0.4 + 1.4 * (0.5 + 0.5 * Math.sin(this.time * 18)) : 1.8;
      }
    }
    const scoring = ctx.phase !== 'pre';
    const half = C.HUB_SIZE / 2 - 0.06;
    for (const p of ctx.pieces) {
      if (!p.active || p.type.id !== 'fuel') continue;
      const f = p.fieldPos();
      if (f.h > C.HUB_OPEN_H - 0.15 || f.h < 0.25) continue;
      for (const a of ['blue', 'red'] as Alliance[]) {
        const hc = hubCenter(a);
        if (Math.abs(f.x - hc.x) > half || Math.abs(f.y - hc.y) > half) continue;
        if (scoring) {
          if (this.counts(a)) this.add(ctx, a, ctx.phase === 'auto' || (ctx.phase === 'transition' && this.elapsed < GRACE) ? 'fuelAuto' : 'fuel', true);
          else this.add(ctx, a, 'wasted', true);
        }
        // Exit through the base toward the NEUTRAL ZONE.
        const out = a === 'blue' ? 1 : -1;
        p.deactivate();
        this.pendingExits.push({ a, x: hc.x + out * (C.HUB_SIZE / 2 + 0.12), y: hc.y + (Math.random() - 0.5) * 0.8, vx: out * (1.2 + Math.random() * 0.8), vy: (Math.random() - 0.5) * 1.2 });
        break;
      }
    }
    // Re-release scored FUEL from the HUB exits (uses the pooled pieces).
    while (this.pendingExits.length) {
      const e = this.pendingExits.shift()!;
      ctx.spawnPiece('fuel', { x: e.x, y: e.y, h: C.FUEL_R + 0.02 }, { x: e.vx, y: e.vy, h: 0 });
    }
    // Human player: release FUEL from the OUTPOST chute when your robot waits there.
    if (ctx.phase !== 'pre' && ctx.phase !== 'post') {
      for (const r of ctx.robots) {
        const st = this.s[r.alliance];
        if (st.feedCd > 0 || st.outpostLeft <= 0) continue;
        const [ox, oy] = r.alliance === 'blue' ? [0.15, C.OUTPOST_Y] : C.rot(0.15, C.OUTPOST_Y);
        if (Math.hypot(r.pose.x - ox, r.pose.y - oy) > 1.7) continue;
        const dir = r.alliance === 'blue' ? 1 : -1;
        if (ctx.spawnPiece('fuel', { x: ox, y: oy + (Math.random() - 0.5) * 0.5, h: C.OUTPOST_FEED_H }, { x: dir * 1.8, y: (Math.random() - 0.5) * 0.4, h: 0 })) {
          st.outpostLeft--;
          st.feedCd = 0.22;
        }
      }
    }
  }

  private pendingExits: { a: Alliance; x: number; y: number; vx: number; vy: number }[] = [];

  onPhase(phase: MatchPhase, ctx: RulesContext) {
    if (phase === 'transition') {
      // AUTO TOWER points (LEVEL 1 only) and the AUTO winner for the shift schedule.
      for (const r of ctx.robots) if (r.climbLevel) this.add(ctx, r.alliance, 'towerAuto');
      const b = this.s.blue.counts.fuelAuto;
      const rd = this.s.red.counts.fuelAuto;
      this.autoWinner = b > rd ? 'blue' : rd > b ? 'red' : Math.random() < 0.5 ? 'blue' : 'red';
      ctx.emit({ type: 'banner', text: `${this.autoWinner.toUpperCase()} WON AUTO`, tone: this.autoWinner === 'blue' ? 'blue' : 'red' });
    }
    if (phase === 'post') {
      for (const r of ctx.robots) {
        if (r.climbLevel === 'L3') this.add(ctx, r.alliance, 'l3');
        else if (r.climbLevel === 'L2') this.add(ctx, r.alliance, 'l2');
        else if (r.climbLevel === 'L1') this.add(ctx, r.alliance, 'l1');
      }
    }
    this.phase = phase;
  }

  onRobotAction(): boolean {
    return false;
  }

  score(a: Alliance): AllianceScore {
    const c = this.s[a].counts;
    const lines = (Object.keys(POINTS) as Key[]).map((k) => ({ label: LABELS[k], count: c[k], points: c[k] * POINTS[k] }));
    return { total: lines.reduce((t, l) => t + l.points, 0), lines };
  }

  status(a: Alliance): string[] {
    const c = this.s[a].counts;
    const act = this.hubActive(a);
    const u = this.untilChange();
    const shiftLabel =
      this.phase !== 'teleop' ? (this.phase === 'auto' ? 'AUTO' : 'FREE') : this.elapsed < 10 ? 'TRANSITION SHIFT' : this.elapsed >= 110 ? 'END GAME' : `SHIFT ${Math.floor((this.elapsed - 10) / 25) + 1}`;
    return [`HUB ${act ? 'ACTIVE' : 'INACTIVE'}${u !== null ? ` · ${Math.ceil(u)}s` : ''}`, shiftLabel, `FUEL ${c.fuel + c.fuelAuto}`];
  }

  rankingPoints(a: Alliance) {
    const c = this.s[a].counts;
    const fuel = c.fuel + c.fuelAuto;
    const tower = c.towerAuto * 15 + c.l1 * 10 + c.l2 * 20 + c.l3 * 30;
    return [
      { label: 'ENERGIZED', earned: fuel >= 100, detail: `${fuel}/100 FUEL` },
      { label: 'SUPERCHARGED', earned: fuel >= 360, detail: `${fuel}/360 FUEL` },
      { label: 'TRAVERSAL', earned: tower >= 50, detail: `${tower}/50 TOWER pts` },
    ];
  }

  /** Remaining time in the match phase (for HUD consumers). */
  get phaseRemaining() {
    return this.remaining;
  }
}
