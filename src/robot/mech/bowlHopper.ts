import * as THREE from 'three';
import { clamp } from '../../util/math';
import { G } from '../../util/units';
import { approach } from './motion';
import type { PileEnv } from './pile';
import type { Carried, PieceStore } from './storage';
import type { BallSurface } from './surface';

/*
 * Hopper around a dye rotor: a round bowl with a rotor turning in the middle, and balls heaped in and
 * around it.
 *
 *  - RING: the balls lying on the bowl floor, one ball wide between the rotor and the bowl wall. The
 *    floor doesn't turn, so they stay where they are until the rotor's scoop reaches them (feeding)
 *    or the back of its fin pushes them along (agitating the other way). Only a ball at the scoop's
 *    mouth can leave the hopper.
 *  - PILE: every other ball, loose, under gravity: resting on the robot's own geometry (BallSurface),
 *    the walls, the moving front and each other (position-based dynamics in the robot frame). A
 *    loose ball that finds room in the bowl drops into the ring.
 */

export interface HopperWall {
  /** Plan-view half-space nx·x + nz·z ≤ d (unit normal; with the hopper's front stowed). */
  n: [number, number];
  d: number;
  /** Moves with the hopper's front. */
  slides?: boolean;
  /** The wall only exists ahead of this x (with the front stowed). */
  from?: number;
}

export interface BowlHopperSpec {
  bowl: {
    /** Rotor axis (x, z). */
    axis: [number, number];
    /** Balls on the bowl floor: radius and height of their centers. */
    r: number;
    y: number;
    /**
     * Rotor angles where a ball can lie, from the scoop's mouth to the back of the fin (rad, measured
     * in the rotor's frame from +x toward +z).
     */
    free: [number, number];
    /** Top of the rotor's scoop and fin: loose balls ride over them. */
    hookTop: number;
    /** Radius of the rotor tower: loose balls stay outside. */
    column: number;
  };
  walls: HopperWall[];
  /** Bars across the hopper that move with its front: [x, y, radius] (front stowed). The first is the intake roller. */
  bars: [number, number, number][];
  /** Travel of the front from stowed to deployed (x, y), and the intake it belongs to. */
  travel: [number, number];
  front: string;
  /** Where ball centers can go: above the robot's parts, and below what covers the hopper. */
  surfaces: () => { floor: BallSurface; ceiling: BallSurface };
  /** Height the top of the heap stays under. */
  lid: number;
  capacity: number;
  /** Ball spacing as a fraction of the diameter (foam squeezes together). */
  pack: number;
}

interface Loose {
  c: Carried;
  v: THREE.Vector3;
  /** Position being solved for this step. */
  p: THREE.Vector3;
  touching: boolean;
}

interface Lying {
  c: Carried;
  /** Angle in the rotor's frame. */
  a: number;
}

const TAU = Math.PI * 2;
/** Fastest a stored ball moves (m/s), solver passes per step, and speed lost per second to rubbing. */
const TOP_SPEED = 3.6;
const PASSES = 5;
const RUB = 11;
/** Pull toward the bowl on resting balls (m/s²): sloped shelves and agitation keep the load moving. */
const FUNNEL = 2.2;
/** Surface speed the running intake roller gives a ball it touches (m/s). */
const LIFT = 1.4;

export class BowlHopper implements PieceStore {
  readonly items: Carried[] = [];
  readonly capacity: number;
  /** Robot acceleration the load feels (m/s², robot frame), smoothed and capped. */
  private readonly accel = new THREE.Vector3();
  /** The intake roller is running (it lifts balls behind it back over the bumper). */
  rolling = false;
  private readonly ring: Lying[] = [];
  private readonly heap: Loose[] = [];
  private readonly floor: BallSurface;
  private readonly ceiling: BallSurface;
  /** Center distance of touching balls, and the angle between neighbors in the ring. */
  private readonly gap: number;
  private readonly ringGap: number;
  private open = 0;
  private rotor = 0;
  private turn = 0;
  private readonly slope = { x: 0, z: 0 };
  private readonly tmp = new THREE.Vector3();
  private readonly pairs: number[] = [];

  constructor(
    readonly spec: BowlHopperSpec,
    readonly r: number,
  ) {
    const { floor, ceiling } = spec.surfaces();
    this.floor = floor;
    this.ceiling = ceiling;
    this.capacity = spec.capacity;
    this.gap = 2 * r * spec.pack;
    this.ringGap = 2 * Math.asin(this.gap / 2 / spec.bowl.r);
  }

  get count() {
    return this.items.length;
  }

  get full() {
    return this.items.length >= this.capacity;
  }

  /** Balls lying in the bowl, where the rotor reaches them. */
  get inBowl() {
    return this.ring.length;
  }

  /** Mechanism positions for this step: how far the front is out, and the rotor angle. */
  layout(values: Record<string, number>, rotorAngle = 0) {
    this.open = values[this.spec.front] ?? 0;
    this.turn = rotorAngle - this.rotor;
    this.rotor = rotorAngle;
  }

  private ringPos(a: number, out: THREE.Vector3) {
    const { axis, r, y } = this.spec.bowl;
    return out.set(axis[0] + Math.cos(a + this.rotor) * r, y, axis[1] + Math.sin(a + this.rotor) * r);
  }

  /** Rotor-frame angle of a point, counted from the scoop's mouth. */
  private rotorAngleOf(p: THREE.Vector3) {
    const { axis, free } = this.spec.bowl;
    const a = Math.atan2(p.z - axis[1], p.x - axis[0]) - this.rotor - free[0];
    return free[0] + (((a % TAU) + TAU) % TAU);
  }

  private get ringRoom() {
    const { free } = this.spec.bowl;
    return this.ring.length * this.ringGap <= free[1] - free[0] + 1e-6;
  }

  /** Free place for a preloaded ball: around the bowl from the scoop's mouth, then heaped above it. */
  spawnPoint(): THREE.Vector3 {
    const { free } = this.spec.bowl;
    const n = Math.floor((free[1] - free[0]) / this.ringGap + 1e-6);
    const clear = (p: THREE.Vector3, d: number) => this.items.every((c) => c.pos.distanceTo(p) > d);
    const out = new THREE.Vector3();
    if (this.ringRoom) for (let k = 0; k <= n; k++) if (clear(this.ringPos(free[0] + ((free[1] - free[0]) * k) / n, out), this.gap * 0.99)) return out;
    let best = Infinity;
    const at = new THREE.Vector3();
    const top = this.spec.lid - this.r;
    for (const y of [top - 0.175, top - 0.09, top]) {
      for (let x = -0.4; x < 0.7; x += this.gap / 3) for (let z = -0.45; z <= 0.45; z += this.gap / 3) {
        const cost = Math.hypot(x, z) + (y - top) * 8;
        if (cost >= best) continue;
        at.set(x, y, z);
        this.constrain(at);
        if (Math.abs(at.x - x) + Math.abs(at.y - y) + Math.abs(at.z - z) > 0.004 || !clear(at, this.gap * 0.97)) continue;
        best = cost;
        out.copy(at);
      }
    }
    return out;
  }

  settle(c: Carried) {
    return this.add(c);
  }

  enter(c: Carried) {
    return this.add(c);
  }

  /** The intake carries a ball to the end of its path, where the bowl begins. */
  joinable() {
    return true;
  }

  /** A ball arrives (from the intake, or preloaded) where it is, keeping part of its speed. */
  private add(c: Carried) {
    if (this.full) return false;
    this.items.push(c);
    const { r, y, axis } = this.spec.bowl;
    if (Math.abs(c.pos.y - y) < 0.003 && Math.abs(Math.hypot(c.pos.x - axis[0], c.pos.z - axis[1]) - r) < 0.003 && this.lieDown(c)) return true;
    const v = c.pos.clone().sub(c.prev).multiplyScalar(60);
    this.heap.push({ c, v: v.clampLength(0, TOP_SPEED * 0.7), p: c.pos.clone(), touching: false });
    return true;
  }

  /** The ball at the scoop's mouth, if the rotor is turning onto it. */
  take(): Carried | undefined {
    const b = this.ring[0];
    if (!b || this.turn <= 0 || b.a > this.spec.bowl.free[0] + 1e-4 || b.c.pos.distanceTo(this.ringPos(b.a, this.tmp)) > 0.004) return undefined;
    this.ring.shift();
    this.items.splice(this.items.indexOf(b.c), 1);
    return b.c;
  }

  /** `incoming`: balls the intake is driving in; the pile makes way for them. */
  step(dt: number, env?: PileEnv, incoming: readonly THREE.Vector3[] = []) {
    // A crash shouldn't fling the load about: at most 6 m/s², eased in over a few steps.
    if (env) this.accel.lerp(this.tmp.set(env.ax, 0, env.az).clampLength(0, 6), 1 - Math.exp(-dt / 0.05));
    this.stepRing(dt);
    this.stepPile(dt, incoming);
    for (let i = this.heap.length - 1; i >= 0; i--) if (this.lieDown(this.heap[i].c)) this.heap.splice(i, 1);
  }

  clear() {
    this.items.length = this.ring.length = this.heap.length = 0;
    this.turn = 0;
    this.accel.set(0, 0, 0);
  }

  /** Put a ball that has sunk to the bowl floor into the ring, if there is room between its neighbors. */
  private lieDown(c: Carried): boolean {
    const { r, y, axis, free } = this.spec.bowl;
    if (!this.ringRoom || c.pos.y > y + 0.03 || Math.abs(Math.hypot(c.pos.x - axis[0], c.pos.z - axis[1]) - r) > 0.045) return false;
    const a = this.rotorAngleOf(c.pos);
    if (a > free[1] + 0.03) return false;
    let k = this.ring.findIndex((b) => b.a > a);
    if (k < 0) k = this.ring.length;
    const lo = k > 0 ? this.ring[k - 1].a + this.ringGap : free[0];
    const hi = k < this.ring.length ? this.ring[k].a - this.ringGap : free[1];
    if (hi < lo - this.ringGap * 0.2) return false;
    this.ring.splice(k, 0, { c, a: hi < lo ? (lo + hi) / 2 : clamp(a, lo, hi) });
    return true;
  }

  private stepRing(dt: number) {
    const { free } = this.spec.bowl;
    // The bowl floor stands still, so in the turning rotor's frame its balls move back.
    for (const b of this.ring) b.a -= this.turn;
    // The scoop, or the back of the fin, pushes the balls it reaches; they push each other along.
    let lo = free[0];
    for (const b of this.ring) lo = (b.a = Math.max(b.a, lo)) + this.ringGap;
    let hi = free[1];
    for (let i = this.ring.length - 1; i >= 0; i--) hi = (this.ring[i].a = Math.min(this.ring[i].a, hi)) - this.ringGap;
    for (const b of this.ring) approach(b.c.pos, this.ringPos(b.a, this.tmp), TOP_SPEED * dt);
  }

  private stepPile(dt: number, incoming: readonly THREE.Vector3[]) {
    const { heap: pile, pairs, gap } = this;
    if (!pile.length) return;
    const [ax, az] = this.spec.bowl.axis;
    for (const b of pile) {
      b.v.x -= this.accel.x * dt;
      b.v.y -= G * dt;
      b.v.z -= this.accel.z * dt;
      if (b.touching) {
        const dx = ax - b.c.pos.x;
        const dz = az - b.c.pos.z;
        const d = Math.max(0.05, Math.hypot(dx, dz));
        b.v.x += (dx / d) * FUNNEL * dt;
        b.v.z += (dz / d) * FUNNEL * dt;
      }
      b.v.clampLength(0, TOP_SPEED);
      b.p.copy(b.c.pos).addScaledVector(b.v, dt);
      b.touching = false;
    }
    // Neighbors worth checking this step.
    pairs.length = 0;
    const near = (gap + 0.035) ** 2;
    for (let i = 0; i < pile.length; i++) for (let j = i + 1; j < pile.length; j++) if (pile[i].p.distanceToSquared(pile[j].p) < near) pairs.push(i, j);
    // Balls the pile can't push: those in the bowl, and those the intake is driving in.
    const firm = [...this.ring.map((b) => b.c.pos), ...incoming];

    const d = this.tmp;
    for (let pass = 0; pass < PASSES; pass++) {
      for (let k = 0; k < pairs.length; k += 2) {
        const a = pile[pairs[k]];
        const b = pile[pairs[k + 1]];
        const l = d.subVectors(b.p, a.p).length();
        if (l >= gap) continue;
        // Ease deep overlaps apart instead of popping them.
        const push = Math.min((gap - l) / 2, 0.006);
        if (l < 1e-6) d.set(0, 1, 0);
        else d.divideScalar(l);
        a.p.addScaledVector(d, -push);
        b.p.addScaledVector(d, push);
        a.touching = b.touching = true;
      }
      for (const b of pile) {
        for (const f of firm) {
          const l = d.subVectors(b.p, f).length();
          if (l >= gap || l < 1e-6) continue;
          b.p.addScaledVector(d.divideScalar(l), Math.min(gap - l, 0.01));
          b.touching = true;
        }
        if (this.constrain(b.p, this.rolling ? dt / PASSES : 0)) b.touching = true;
      }
    }
    for (const b of pile) {
      d.subVectors(b.p, b.c.pos).clampLength(0, TOP_SPEED * dt);
      b.c.pos.add(d);
      b.v.copy(d).divideScalar(dt);
      if (b.touching) b.v.multiplyScalar(Math.exp(-RUB * dt));
    }
  }

  /** Keep a ball center inside the hopper; returns whether it touches anything. `roll` > 0: the intake roller runs. */
  private constrain(p: THREE.Vector3, roll = 0): boolean {
    const { bowl, walls, bars, travel, lid } = this.spec;
    const { r, slope } = this;
    const dx = travel[0] * this.open;
    const dy = travel[1] * this.open;
    let touch = false;

    // The rotor tower.
    const rx = p.x - bowl.axis[0];
    const rz = p.z - bowl.axis[1];
    const rho = Math.hypot(rx, rz);
    if (rho < bowl.column + r) {
      const k = (bowl.column + r) / Math.max(rho, 1e-6);
      p.x = bowl.axis[0] + (rho < 1e-6 ? bowl.column + r : rx * k);
      p.z = bowl.axis[1] + rz * k;
      touch = true;
    }
    // The intake roller and the bars that move with the hopper's front.
    bars.forEach(([bx, by, br], i) => {
      const ex = p.x - bx - dx;
      const ey = p.y - by - dy;
      const l = Math.hypot(ex, ey);
      if (l >= br + r || l < 1e-6) return;
      p.x += (ex / l) * (br + r - l);
      p.y += (ey / l) * (br + r - l);
      touch = true;
      // Running, the roller's back side moves up and carries a low ball over the bumper with it. (Any
      // higher on the roller it would push the ball forward again and hold it out of the bowl.)
      if (i === 0 && roll > 0 && ex < 0 && ey < 0.45 * l) {
        p.x += (ey / l) * LIFT * roll;
        p.y += (-ex / l) * LIFT * roll;
      }
    });
    // The robot's own parts below the ball (pushed out along their slope), and the rotor's scoop and fin.
    const h = this.floor.at(p.x, p.z, slope);
    if (p.y < h) {
      const k = (h - p.y) / (1 + slope.x * slope.x + slope.z * slope.z);
      p.x -= slope.x * k;
      p.z -= slope.z * k;
      p.y += k;
      touch = true;
    }
    if (rho < bowl.r + r && p.y < bowl.hookTop + r) {
      const past = this.rotorAngleOf(p) - bowl.free[1];
      if (past > 0) {
        // Arc distance to the scoop and fin, which start one ball radius inside the closed sector.
        const edge = Math.max(0, r - Math.min(past, TAU - (bowl.free[1] - bowl.free[0]) - past) * bowl.r);
        const top = bowl.hookTop + Math.sqrt(Math.max(0, r * r - edge * edge));
        if (p.y < top) {
          p.y = top;
          touch = true;
        }
      }
    }
    // Walls last: whatever pushes, nothing leaves the hopper.
    for (const w of walls) {
      const shift = w.slides ? dx : 0;
      if (w.from !== undefined && p.x < w.from + shift) continue;
      const over = w.n[0] * (p.x - shift) + w.n[1] * p.z - (w.d - r);
      if (over <= 0) continue;
      // Ease in over the leading edge of a wall that starts partway.
      const k = w.from === undefined ? 1 : Math.min(1, (p.x - w.from - shift) / 0.06);
      p.x -= w.n[0] * over * k;
      p.z -= w.n[1] * over * k;
      touch = true;
    }
    const top = Math.min(this.ceiling.at(p.x, p.z), lid - r);
    if (p.y > top) {
      p.y = top;
      touch = true;
    }
    return touch;
  }
}
