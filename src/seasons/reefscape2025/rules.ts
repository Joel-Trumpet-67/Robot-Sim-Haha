import type { Alliance, AllianceScore, MatchPhase, RobotView, RulesContext, SeasonRules } from '../types';
import * as C from './constants';
import { coralStations, inBargeZone, processor } from './geometry';

/**
 * 2025 REEFSCAPE scoring (Game Manual 6.4), single-robot subset:
 *   LEAVE 3 · CORAL L1 3/2, L2 4/3, L3 6/4, L4 7/5 (AUTO/TELEOP) · ALGAE PROCESSOR 6, NET 4
 *   PARK 2 · SHALLOW CAGE 6 · DEEP CAGE 12
 * CORAL points are awarded when the CORAL is seated (AUTO value if seated during AUTO).
 * ALGAE scored in a PROCESSOR leaves play (it goes to the opposing HUMAN PLAYER).
 */
const POINTS = {
  leave: 3,
  l1a: 3,
  l2a: 4,
  l3a: 6,
  l4a: 7,
  l1: 2,
  l2: 3,
  l3: 4,
  l4: 5,
  processor: 6,
  net: 4,
  park: 2,
  shallow: 6,
  deep: 12,
};
type Key = keyof typeof POINTS;
const LABELS: Record<Key, string> = {
  leave: 'Leave',
  l1a: 'Coral L1 (auto)',
  l2a: 'Coral L2 (auto)',
  l3a: 'Coral L3 (auto)',
  l4a: 'Coral L4 (auto)',
  l1: 'Coral L1',
  l2: 'Coral L2',
  l3: 'Coral L3',
  l4: 'Coral L4',
  processor: 'Algae processor',
  net: 'Algae net',
  park: 'Park',
  shallow: 'Shallow cage',
  deep: 'Deep cage',
};
const ROBOT_HALF = 0.45;

interface AllianceState {
  counts: Record<Key, number>;
  feedCooldown: number;
}

export class ReefscapeRules implements SeasonRules {
  private s: Record<Alliance, AllianceState> = { blue: this.fresh(), red: this.fresh() };
  private phase: MatchPhase = 'free';
  /** Occupied branch slots (keys from geometry.slot). */
  readonly occupied = new Set<string>();

  private fresh(): AllianceState {
    return { counts: Object.fromEntries(Object.keys(POINTS).map((k) => [k, 0])) as Record<Key, number>, feedCooldown: 0 };
  }

  reset() {
    this.s = { blue: this.fresh(), red: this.fresh() };
    this.occupied.clear();
  }

  private add(ctx: RulesContext, a: Alliance, k: Key) {
    this.s[a].counts[k]++;
    ctx.emit({ type: 'score', alliance: a, points: POINTS[k], label: LABELS[k] });
  }

  step(ctx: RulesContext, dt: number) {
    this.phase = ctx.phase;
    const scoring = ctx.phase !== 'pre' && ctx.phase !== 'post';
    for (const p of ctx.pieces) {
      if (!p.active || p.pinned || p.type.id !== 'algae') continue;
      const f = p.fieldPos();
      for (const a of ['blue', 'red'] as Alliance[]) {
        // PROCESSOR: through the opening into the pocket in the side wall
        const pr = processor(a);
        const into = (f.y - pr.y) * pr.ny;
        if (Math.abs(f.x - pr.x) < C.PROCESSOR_W / 2 && into < -0.12 && f.h < C.PROCESSOR_OPEN_HIGH + 0.1) {
          p.deactivate();
          if (scoring) this.add(ctx, a, 'processor');
          break;
        }
        // NET: dropped into this alliance's NET (below the rails, inside the BARGE)
        const inNetY = a === 'blue' ? f.y > C.CENTER_Y && f.y < C.CENTER_Y + C.NET_LENGTH + 0.1 : f.y < C.CENTER_Y && f.y > C.CENTER_Y - C.NET_LENGTH - 0.1;
        if (inNetY && Math.abs(f.x - C.CENTER_X) < C.BARGE_DEPTH / 2 && f.h > C.NET_LOW - 0.02 && f.h < C.BARGE_TOP) {
          p.deactivate();
          if (scoring) this.add(ctx, a, 'net');
          break;
        }
      }
    }
    for (const a of ['blue', 'red'] as Alliance[]) this.s[a].feedCooldown = Math.max(0, this.s[a].feedCooldown - dt);
    // HUMAN PLAYER: drop CORAL down the chute when your robot waits empty at a CORAL STATION.
    if (ctx.phase !== 'pre' && ctx.phase !== 'post') for (const r of ctx.robots) this.maybeFeed(ctx, r);
  }

  private maybeFeed(ctx: RulesContext, r: RobotView) {
    const st = this.s[r.alliance];
    if (st.feedCooldown > 0 || r.held.includes('CORAL')) return;
    for (const s of coralStations(r.alliance)) {
      if (Math.hypot(r.pose.x - s.x, r.pose.y - s.y) > 1.6) continue;
      const sx = s.x + s.nx * 0.25;
      const sy = s.y + s.ny * 0.25;
      for (const p of ctx.pieces) {
        if (!p.active || p.pinned) continue;
        const f = p.fieldPos();
        if (Math.hypot(f.x - sx, f.y - sy) < 0.9) return;
      }
      if (ctx.spawnPiece('coral', { x: sx, y: sy, h: C.STATION_OPENING_H + 0.05 }, { x: s.nx * 1.6, y: s.ny * 1.6, h: -0.6 })) {
        st.feedCooldown = 1.4;
        ctx.emit({ type: 'feed', alliance: r.alliance });
      }
      return;
    }
  }

  onPhase(phase: MatchPhase, ctx: RulesContext) {
    if (phase === 'transition') {
      for (const r of ctx.robots) {
        const line = r.alliance === 'blue' ? C.STARTING_LINE_X : C.FIELD_LENGTH - C.STARTING_LINE_X;
        const towardReef = r.alliance === 'blue' ? line - r.pose.x : r.pose.x - line;
        if (towardReef > ROBOT_HALF + 0.05) this.add(ctx, r.alliance, 'leave');
      }
    }
    if (phase === 'post') {
      for (const r of ctx.robots) {
        if (r.climbLevel === 'deep') this.add(ctx, r.alliance, 'deep');
        else if (r.climbLevel === 'shallow') this.add(ctx, r.alliance, 'shallow');
        else if (inBargeZone(r.alliance, r.pose.x, r.pose.y)) this.add(ctx, r.alliance, 'park');
      }
    }
    this.phase = phase;
  }

  onRobotAction(action: string, robot: RobotView, ctx: RulesContext, data?: unknown): boolean {
    const d = data as { key: string; level: number } | undefined;
    if (!d) return false;
    if (action === 'canPlace') return !this.occupied.has(d.key);
    if (action === 'place') {
      if (this.occupied.has(d.key)) return false;
      this.occupied.add(d.key);
      const auto = this.phase === 'auto';
      const k = (`l${d.level}${auto ? 'a' : ''}`) as Key;
      this.add(ctx, robot.alliance, k);
      return true;
    }
    return false;
  }

  score(a: Alliance): AllianceScore {
    const c = this.s[a].counts;
    const lines = (Object.keys(POINTS) as Key[]).map((k) => ({ label: LABELS[k], count: c[k], points: c[k] * POINTS[k] }));
    return { total: lines.reduce((t, l) => t + l.points, 0), lines };
  }

  private levelCount(a: Alliance, lv: number) {
    const c = this.s[a].counts as Record<string, number>;
    return c[`l${lv}`] + c[`l${lv}a`];
  }

  status(a: Alliance): string[] {
    return [`CORAL L4 ${this.levelCount(a, 4)} · L3 ${this.levelCount(a, 3)} · L2 ${this.levelCount(a, 2)} · L1 ${this.levelCount(a, 1)}`, `ALGAE P${this.s[a].counts.processor} · N${this.s[a].counts.net}`];
  }

  rankingPoints(a: Alliance) {
    const c = this.s[a].counts;
    const autoCoral = c.l1a + c.l2a + c.l3a + c.l4a;
    const levels = [1, 2, 3, 4].map((l) => this.levelCount(a, l));
    const barge = c.park * 2 + c.shallow * 6 + c.deep * 12;
    return [
      { label: 'AUTO', earned: c.leave > 0 && autoCoral > 0, detail: `leave ${c.leave ? '✓' : '✗'} · ${autoCoral} auto coral` },
      { label: 'CORAL', earned: levels.every((n) => n >= 7), detail: `L1–L4: ${levels.join(' / ')} (7 each)` },
      { label: 'BARGE', earned: barge >= 16, detail: `${barge}/16 barge pts` },
    ];
  }
}
