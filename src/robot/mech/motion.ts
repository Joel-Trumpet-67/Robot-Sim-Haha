import * as THREE from 'three';
import { clamp } from '../../util/math';

/**
 * One actuated degree of freedom (intake pivot, slide extension, turret yaw, hood angle, climber)
 * moving toward a target with a trapezoidal velocity profile, like a Motion Magic controlled FRC
 * mechanism: limited speed and acceleration, never a jump.
 */
export class Axis {
  pos: number;
  vel = 0;
  target: number;

  constructor(
    readonly min: number,
    readonly max: number,
    /** Max speed (units/s). */
    readonly maxVel: number,
    /** Max acceleration (units/s²). */
    readonly maxAcc = maxVel * 10,
    initial = min,
  ) {
    this.pos = this.target = clamp(initial, min, max);
  }

  set(t: number) {
    this.target = clamp(t, this.min, this.max);
  }

  reset(v = this.min) {
    this.pos = this.target = clamp(v, this.min, this.max);
    this.vel = 0;
  }

  step(dt: number) {
    const err = this.target - this.pos;
    if (Math.abs(err) < 1e-7 && Math.abs(this.vel) < 1e-4) {
      this.pos = this.target;
      this.vel = 0;
      return;
    }
    // Fastest speed that can still stop at the target.
    const vDes = Math.sign(err) * Math.min(this.maxVel, Math.sqrt(2 * this.maxAcc * Math.abs(err)));
    this.vel += clamp(vDes - this.vel, -this.maxAcc * dt, this.maxAcc * dt);
    const move = this.vel * dt;
    if (Math.sign(move) === Math.sign(err) && Math.abs(move) >= Math.abs(err)) {
      this.pos = this.target;
      this.vel = 0;
    } else this.pos += move;
    if (this.pos <= this.min) {
      this.pos = this.min;
      if (this.vel < 0) this.vel = 0;
    }
    if (this.pos >= this.max) {
      this.pos = this.max;
      if (this.vel > 0) this.vel = 0;
    }
  }

  near(tol: number) {
    return Math.abs(this.target - this.pos) <= tol;
  }

  /** Position as a 0..1 fraction of the range. */
  get frac() {
    return (this.pos - this.min) / (this.max - this.min || 1);
  }
}

/**
 * Point a turret axis at `want` (rad): picks the equivalent angle (mod 2π) inside the travel range
 * nearest the current yaw, so a 640° turret unwinds instead of snapping across. Returns false
 * when no equivalent angle is reachable (the axis parks at the closer limit).
 */
export function aimTurret(axis: Axis, want: number): boolean {
  let best: number | null = null;
  for (let k = -3; k <= 3; k++) {
    const c = want + k * 2 * Math.PI;
    if (c < axis.min - 1e-9 || c > axis.max + 1e-9) continue;
    if (best === null || Math.abs(c - axis.pos) < Math.abs(best - axis.pos)) best = c;
  }
  if (best !== null) {
    axis.set(best);
    return true;
  }
  const d = (a: number) => Math.abs(Math.atan2(Math.sin(want - a), Math.cos(want - a)));
  axis.set(d(axis.min) < d(axis.max) ? axis.min : axis.max);
  return false;
}

/** Polyline through robot-frame points, sampled by distance travelled along it. */
export class Polyline {
  readonly pts: THREE.Vector3[];
  readonly cum: number[] = [0];
  readonly length: number;

  constructor(pts: THREE.Vector3[]) {
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }

  at(s: number, out: THREE.Vector3): THREE.Vector3 {
    const n = this.pts.length;
    if (n === 1 || s <= 0) return out.copy(this.pts[0]);
    if (s >= this.length) return out.copy(this.pts[n - 1]);
    let i = 1;
    while (i < n - 1 && this.cum[i] < s) i++;
    const seg = this.cum[i] - this.cum[i - 1];
    const t = seg > 1e-9 ? (s - this.cum[i - 1]) / seg : 1;
    return out.lerpVectors(this.pts[i - 1], this.pts[i], t);
  }
}

/** Points on an arc in a vertical (x/y) plane at depth z, from angle a0 to a1 (rad). */
export function arcPoints(cx: number, cy: number, z: number, r: number, a0: number, a1: number, n = 5): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
  }
  return out;
}

/** Move `p` toward `target` by at most `maxStep` (continuous motion, no snapping). */
export function approach(p: THREE.Vector3, target: THREE.Vector3, maxStep: number) {
  const d = p.distanceTo(target);
  if (d <= maxStep || d < 1e-9) p.copy(target);
  else p.lerp(target, maxStep / d);
}
