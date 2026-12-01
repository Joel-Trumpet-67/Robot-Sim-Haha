import type { MatchPhase, MatchTiming } from '../seasons/types';

const PRE_MATCH = 3;

/** FRC match clock: countdown → AUTO → transition → TELEOP → post. Season-agnostic. */
export class Match {
  phase: MatchPhase = 'free';
  /** Seconds elapsed in the current phase. */
  t = 0;
  private listeners: ((p: MatchPhase) => void)[] = [];

  constructor(readonly timing: MatchTiming) {}

  onPhase(fn: (p: MatchPhase) => void) {
    this.listeners.push(fn);
  }

  start(practice: boolean) {
    this.set(practice ? 'free' : 'pre');
  }

  private set(p: MatchPhase) {
    this.phase = p;
    this.t = 0;
    for (const l of this.listeners) l(p);
  }

  get duration(): number {
    switch (this.phase) {
      case 'pre':
        return PRE_MATCH;
      case 'auto':
        return this.timing.auto;
      case 'transition':
        return this.timing.transition;
      case 'teleop':
        return this.timing.teleop;
      default:
        return Infinity;
    }
  }

  get remaining(): number {
    return Math.max(0, this.duration - this.t);
  }

  /** Robots may move and score. */
  get enabled(): boolean {
    return this.phase === 'free' || this.phase === 'auto' || this.phase === 'teleop';
  }

  get endgame(): boolean {
    return this.phase === 'teleop' && this.remaining <= this.timing.endgame;
  }

  /** Field-display clock value in seconds. */
  get clock(): number {
    if (this.phase === 'free') return this.t;
    if (this.phase === 'post') return 0;
    return Math.ceil(this.remaining - 1e-6);
  }

  step(dt: number) {
    this.t += dt;
    if (this.t < this.duration) return;
    const next: Partial<Record<MatchPhase, MatchPhase>> = { pre: 'auto', auto: 'transition', transition: 'teleop', teleop: 'post' };
    const n = next[this.phase];
    if (n) this.set(n);
  }
}
