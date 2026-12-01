import type { Alliance, AllianceScore, MatchPhase, Pose2d, RobotView, RulesContext, SeasonRules, ShotTarget } from '../types';
import * as C from './constants';
import { stageLegs } from './field';

/**
 * 2024 CRESCENDO scoring (Game Manual section 6.4), single-robot practice subset:
 *   LEAVE 2 · AMP NOTE 2 auto / 1 teleop · SPEAKER NOTE 5 auto / 2 teleop / 5 amplified
 *   PARK 1 · ONSTAGE 3 · NOTE in TRAP 5
 * AMPLIFICATION: 2 banked AMP NOTES → 10 s (or 4 SPEAKER NOTES) of amplified SPEAKER scoring.
 * The human player presses the amplify button automatically as soon as 2 NOTES are banked.
 * Not modeled (need more robots / a human player throw): HARMONY, SPOTLIT, COOPERTITION, fouls.
 */

const POINTS = {
  leave: 2,
  ampAuto: 2,
  ampTeleop: 1,
  speakerAuto: 5,
  speakerTeleop: 2,
  speakerAmplified: 5,
  park: 1,
  onstage: 3,
  trap: 5,
};
type Key = keyof typeof POINTS;
const LABELS: Record<Key, string> = {
  leave: 'Leave',
  ampAuto: 'Amp (auto)',
  ampTeleop: 'Amp',
  speakerAuto: 'Speaker (auto)',
  speakerTeleop: 'Speaker',
  speakerAmplified: 'Speaker (amplified)',
  park: 'Park',
  onstage: 'Onstage',
  trap: 'Trap',
};

const AMPLIFY_TIME = 10;
const AMPLIFY_NOTES = 4;
const ROBOT_HALF = 0.43;

const wallX = (a: Alliance) => (a === 'blue' ? 0 : C.FIELD_LENGTH);
const into = (a: Alliance) => (a === 'blue' ? 1 : -1);
/** AMP faces belong to the alliance on that side of the field. */
const ampX = (a: Alliance) => (a === 'blue' ? C.AMP_X : C.mirrorX(C.AMP_X));
const AMP_FACE_Y = C.FIELD_WIDTH - 0.18;
/** Height of the inclined SPEAKER opening plane at depth dx from the wall. */
const windowH = (dx: number) => C.SPEAKER_OPENING_LOW + (dx / C.SPEAKER_HOOD_DEPTH) * (C.SPEAKER_OPENING_HIGH - C.SPEAKER_OPENING_LOW);

/** Point-in-triangle test. */
function inTri(px: number, py: number, t: [number, number][]) {
  const s = (a: [number, number], b: [number, number]) => (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
  const d1 = s(t[0], t[1]);
  const d2 = s(t[1], t[2]);
  const d3 = s(t[2], t[0]);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

interface AllianceState {
  counts: Record<Key, number>;
  banked: number;
  amplifiedFor: number;
  amplifiedNotes: number;
  feedCooldown: number;
  traps: number;
}

export class CrescendoRules implements SeasonRules {
  private s: Record<Alliance, AllianceState> = { blue: this.fresh(), red: this.fresh() };
  private phase: MatchPhase = 'free';

  private fresh(): AllianceState {
    return {
      counts: Object.fromEntries(Object.keys(POINTS).map((k) => [k, 0])) as Record<Key, number>,
      banked: 0,
      amplifiedFor: 0,
      amplifiedNotes: 0,
      feedCooldown: 0,
      traps: 0,
    };
  }

  reset() {
    this.s = { blue: this.fresh(), red: this.fresh() };
  }

  private add(ctx: RulesContext, a: Alliance, k: Key) {
    this.s[a].counts[k]++;
    ctx.emit({ type: 'score', alliance: a, points: POINTS[k], label: LABELS[k] });
  }

  private get isAuto() {
    return this.phase === 'auto';
  }

  step(ctx: RulesContext, dt: number) {
    this.phase = ctx.phase;
    const scoring = ctx.phase === 'auto' || ctx.phase === 'teleop' || ctx.phase === 'free' || ctx.phase === 'transition';

    for (const p of ctx.pieces) {
      if (!p.active || p.type.id !== 'note') continue;
      const f = p.fieldPos();
      for (const a of ['blue', 'red'] as Alliance[]) {
        // SPEAKER: volume just behind the opening
        const dx = (f.x - wallX(a)) * into(a);
        if (dx > 0 && dx < C.SPEAKER_HOOD_DEPTH && Math.abs(f.y - C.SPEAKER_Y) < C.SPEAKER_OPENING_WIDTH / 2 && f.h > windowH(dx) && f.h < C.SPEAKER_TOP) {
          p.deactivate();
          if (scoring) this.scoreSpeaker(ctx, a);
          break;
        }
        // AMP: in front of the opening on the AMP face
        if (Math.abs(f.x - ampX(a)) < C.AMP_WIDTH * 0.42 && f.y > AMP_FACE_Y - 0.2 && f.h > 0.55 && f.h < 1.1) {
          p.deactivate();
          if (scoring) this.scoreAmp(ctx, a);
          break;
        }
      }
    }

    for (const a of ['blue', 'red'] as Alliance[]) {
      const st = this.s[a];
      if (st.amplifiedFor > 0) {
        st.amplifiedFor = Math.max(0, st.amplifiedFor - dt);
        if (st.amplifiedFor === 0) ctx.emit({ type: 'amplify', alliance: a, on: false });
      }
      // Human player: auto-amplify in TELEOP with 2 banked NOTES.
      if ((ctx.phase === 'teleop' || ctx.phase === 'free') && st.banked >= 2 && st.amplifiedFor === 0) {
        st.banked = 0;
        st.amplifiedFor = AMPLIFY_TIME;
        st.amplifiedNotes = 0;
        ctx.emit({ type: 'amplify', alliance: a, on: true });
      }
      st.feedCooldown = Math.max(0, st.feedCooldown - dt);
    }

    // Human player SOURCE feeding: drop a NOTE when one of your robots waits in the SOURCE zone.
    if (ctx.phase !== 'auto' && ctx.phase !== 'pre' && ctx.phase !== 'post') {
      for (const r of ctx.robots) this.maybeFeed(ctx, r);
    }
  }

  private sourceGeometry(a: Alliance) {
    // Blue's SOURCE is in the x = L corner; red's in the x = 0 corner.
    const pA = a === 'blue' ? [C.FIELD_LENGTH - C.SOURCE_CUT_X, 0] : [C.SOURCE_CUT_X, 0];
    const pB = a === 'blue' ? [C.FIELD_LENGTH, C.SOURCE_CUT_Y] : [0, C.SOURCE_CUT_Y];
    const mx = (pA[0] + pB[0]) / 2;
    const my = (pA[1] + pB[1]) / 2;
    const len = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
    // Inward normal (into the field)
    let nx = -(pB[1] - pA[1]) / len;
    let ny = (pB[0] - pA[0]) / len;
    if (nx * (C.FIELD_LENGTH / 2 - mx) + ny * (C.FIELD_WIDTH / 2 - my) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return { mx, my, nx, ny };
  }

  private maybeFeed(ctx: RulesContext, r: RobotView) {
    const st = this.s[r.alliance];
    if (st.feedCooldown > 0) return;
    const g = this.sourceGeometry(r.alliance);
    const d = (r.pose.x - g.mx) * g.nx + (r.pose.y - g.my) * g.ny;
    const lateral = Math.abs(-(r.pose.x - g.mx) * g.ny + (r.pose.y - g.my) * g.nx);
    if (d > 2.2 || lateral > 1.1) return;
    // Don't drop another while one is still waiting near the chute.
    const sx = g.mx + g.nx * 0.5;
    const sy = g.my + g.ny * 0.5;
    for (const p of ctx.pieces) {
      if (!p.active) continue;
      const f = p.fieldPos();
      if (Math.hypot(f.x - sx, f.y - sy) < 1.0) return;
    }
    if (ctx.spawnPiece('note', { x: g.mx + g.nx * 0.35, y: g.my + g.ny * 0.35, h: 0.95 }, { x: g.nx * 2.2, y: g.ny * 2.2, h: 0.4 })) {
      st.feedCooldown = 1.2;
      ctx.emit({ type: 'feed', alliance: r.alliance });
    }
  }

  private scoreSpeaker(ctx: RulesContext, a: Alliance) {
    const st = this.s[a];
    if (this.isAuto) return this.add(ctx, a, 'speakerAuto');
    if (st.amplifiedFor > 0) {
      this.add(ctx, a, 'speakerAmplified');
      if (++st.amplifiedNotes >= AMPLIFY_NOTES) {
        st.amplifiedFor = 0;
        ctx.emit({ type: 'amplify', alliance: a, on: false });
      }
      return;
    }
    this.add(ctx, a, 'speakerTeleop');
  }

  private scoreAmp(ctx: RulesContext, a: Alliance) {
    const st = this.s[a];
    this.add(ctx, a, this.isAuto ? 'ampAuto' : 'ampTeleop');
    if (st.amplifiedFor === 0) st.banked = Math.min(2, st.banked + 1);
  }

  onPhase(phase: MatchPhase, ctx: RulesContext) {
    // LEAVE: evaluated at the end of AUTO — bumpers fully past the robot starting line.
    if (phase === 'transition') {
      for (const r of ctx.robots) {
        const dx = (r.pose.x - wallX(r.alliance)) * into(r.alliance);
        if (dx - ROBOT_HALF > C.STARTING_LINE_X) this.add(ctx, r.alliance, 'leave');
      }
    }
    // Endgame: ONSTAGE or PARK, evaluated when the match ends.
    if (phase === 'post') {
      for (const r of ctx.robots) {
        if (r.climbed) this.add(ctx, r.alliance, 'onstage');
        else if (this.inStageZone(r.alliance, r.pose)) this.add(ctx, r.alliance, 'park');
      }
    }
    this.phase = phase;
  }

  onRobotAction(action: 'trap', robot: RobotView, ctx: RulesContext): boolean {
    if (action !== 'trap') return false;
    const st = this.s[robot.alliance];
    if (st.traps >= 3 || this.phase === 'auto') return false;
    st.traps++;
    this.add(ctx, robot.alliance, 'trap');
    return true;
  }

  private inStageZone(a: Alliance, pose: Pose2d) {
    return inTri(pose.x, pose.y, stageLegs(a));
  }

  score(a: Alliance): AllianceScore {
    const c = this.s[a].counts;
    const lines = (Object.keys(POINTS) as Key[]).map((k) => ({ label: LABELS[k], count: c[k], points: c[k] * POINTS[k] }));
    return { total: lines.reduce((t, l) => t + l.points, 0), lines };
  }

  status(a: Alliance): string[] {
    const st = this.s[a];
    const out: string[] = [];
    if (st.amplifiedFor > 0) out.push(`AMPLIFIED ${Math.ceil(st.amplifiedFor)}s · ${AMPLIFY_NOTES - st.amplifiedNotes} left`);
    else out.push(`AMP BANK ${st.banked}/2`);
    return out;
  }

  planShot(a: Alliance, pose: Pose2d): ShotTarget {
    // Near your AMP (backed up to it) → gentle AMP shot; otherwise SPEAKER.
    const ax = ampX(a);
    if (Math.abs(pose.x - ax) < 0.7 && pose.y > C.FIELD_WIDTH - 1.1) {
      return { kind: 'amp', label: 'AMP', target: { x: ax, y: AMP_FACE_Y + 0.05, h: 0.8 }, speed: 3.2, tolerance: 0.12 };
    }
    return {
      kind: 'speaker',
      label: 'SPEAKER',
      // Just above the middle of the inclined opening: works for steep subwoofer shots (entering
      // from below) and flat long shots (sliding in under the hood's front edge).
      target: { x: wallX(a) + into(a) * (C.SPEAKER_HOOD_DEPTH / 2), y: C.SPEAKER_Y, h: windowH(C.SPEAKER_HOOD_DEPTH / 2) + 0.025 },
      speed: 13.5,
      tolerance: 0.035,
    };
  }

  canClimb(a: Alliance, pose: Pose2d): boolean {
    // Must be under one of your STAGE's chains: within 0.35 m of a chain line, between the legs.
    const legs = stageLegs(a);
    for (let i = 0; i < 3; i++) {
      const p = legs[i];
      const q = legs[(i + 1) % 3];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const len2 = dx * dx + dy * dy;
      const t = ((pose.x - p[0]) * dx + (pose.y - p[1]) * dy) / len2;
      if (t < 0.2 || t > 0.8) continue;
      const dist = Math.abs((pose.x - p[0]) * dy - (pose.y - p[1]) * dx) / Math.sqrt(len2);
      if (dist < 0.35) return true;
    }
    return false;
  }
}
