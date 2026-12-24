import * as THREE from 'three';
import type { GamePiece } from '../../game/GamePiece';
import { approach, Polyline } from './motion';
import { Pile, type PileEnv, type PileSpec } from './pile';

/** Pile steps (at 120 Hz) a preloaded ball settles for before the next one drops in. */
const SETTLE_STEPS = 30;

/** A game piece inside a robot, positioned in the robot frame (x forward, y up, z right). */
export interface Carried {
  piece: GamePiece;
  pos: THREE.Vector3;
  /** Position at the previous physics step (render interpolation). */
  prev: THREE.Vector3;
  /** Velocity of a ball lying in a physical pile (robot frame). */
  vel?: THREE.Vector3;
}

export function carried(piece: GamePiece, pos: THREE.Vector3): Carried {
  return { piece, pos: pos.clone(), prev: pos.clone() };
}

/** Where a robot keeps its game pieces: every one of them stays a visible object with a position. */
export interface PieceStore {
  readonly items: Carried[];
  readonly count: number;
  readonly full: boolean;
  /** How many pieces fit. */
  readonly capacity: number;
  /** Physical pile, for hoppers that use one (see pile.ts). */
  readonly pile?: Pile;
  /** Take over the mechanism positions for this step. */
  layout(values: Record<string, number>, rotorAngle?: number): void;
  /** Where the k-th preloaded piece starts, and putting it there. */
  spawnPoint(k: number): THREE.Vector3;
  settle(c: Carried, values: Record<string, number>): boolean;
  /** A piece arrives from the intake at `at`, moving at `vel`. False: no room. */
  enter(c: Carried, at: THREE.Vector3, values: Record<string, number>, vel?: THREE.Vector3): boolean;
  joinable(p: THREE.Vector3, values: Record<string, number>): boolean;
  /** The next piece for the feeder, if one is within its reach. */
  take(nearZ?: number): Carried | undefined;
  /** `outside`: carried pieces that are not in the hopper; it keeps off them. */
  step(dt: number, env?: PileEnv, outside?: readonly THREE.Vector3[]): void;
  clear(): void;
}

/**
 * Hopper volume as boxes (with optional sloped floors) and rotating rings (dye rotors). Balls
 * stack in a close-packed lattice of slots that fills from the floor up, nearest the feed first.
 */
export interface BoxBin {
  kind: 'box';
  /** Robot-frame extent (x0 < x1, z0 < z1). */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Floor height at x0 and at x1 (sloped roller floors). */
  floor0: number;
  floor1: number;
  /** Highest ball-top height (wall top, or the net above it). */
  top: number;
  /** Bin rides on a mechanism value (e.g. an extending intake): offset = (dx, dy) · value. */
  ride?: { key: string; dx: number; dy?: number };
  /** Floor lifts with a mechanism value: extra height = lift · value · (fraction toward x0..x1). */
  lift?: { key: string; at0: number; at1: number };
  /**
   * Parts inside the volume at the sides (e.g. intake racks): no ball may reach past |z| = halfW
   * while its bottom is below `below` (slots there are left out).
   */
  keepOut?: { halfW: number; below: number };
}

export interface RingBin {
  kind: 'ring';
  /** Rotor center and the annulus the balls ride in. */
  x: number;
  z: number;
  r0: number;
  r1: number;
  floor: number;
  top: number;
}

export type Bin = BoxBin | RingBin;

export interface HopperSpec {
  /** Lattice volume (boxes and rings). Not used when `pile` is set. */
  bins: Bin[];
  /** Robot-frame point where balls leave for the feeder; slots near it are used first. */
  feed: [number, number, number];
  capacity: number;
  /** Speed balls settle toward their slot / flow along the floor (m/s). */
  flow: number;
  /** Ball spacing as a fraction of the diameter (< 1: foam FUEL squeezes together; default 0.97). */
  pack?: number;
  /** Physical FUEL: loose balls that fall and settle on the hopper's surfaces, instead of lattice slots. */
  pile?: PileSpec;
}

interface Slot {
  bin: number;
  layer: number;
  base: THREE.Vector3;
  /** Polar coordinates for ring slots. */
  ang?: number;
  rad?: number;
}

/**
 * Hopper storage. Lattice mode: each stored ball targets slot k (k = its order); taking the ball
 * nearest the feed shifts every other ball one slot forward. Pile mode: balls are physical (see
 * pile.ts): they drop in, settle, roll to the dye rotor's inlet and are taken from there.
 */
export class Hopper implements PieceStore {
  readonly slots: Slot[] = [];
  readonly items: Carried[] = [];
  /** Physical pile (absent for the lattice). */
  readonly pile?: Pile;
  readonly capacity: number;
  private readonly cur: THREE.Vector3[];
  private readonly entry = new THREE.Vector3();
  constructor(
    readonly spec: HopperSpec,
    readonly r: number,
  ) {
    if (spec.pile) {
      this.pile = new Pile(spec.pile, r);
      // A physical pile holds what fits: no set number (spec.capacity is ignored).
      this.capacity = Infinity;
      this.cur = [];
      return;
    }
    // Body-centred stacking: odd layers sit in the hollows of the layer below (offset s/2, s/2),
    // so layers are only s/√2 apart — close to how loose foam balls settle in a hopper.
    // Minimum center spacing: foam FUEL squeezes a little (pack < 1).
    const s = 2 * r * (spec.pack ?? 0.95);
    spec.bins.forEach((b, bi) => {
      if (b.kind === 'box') {
        // Spread n balls evenly across each span (as many as fit at the minimum spacing), and
        // nest odd layers in the hollows: the layer pitch follows from the actual spacing.
        const spread = (lo: number, hi: number) => {
          const span = hi - lo - 2 * r;
          if (span < -1e-6) return { pts: [] as number[], gap: 0 };
          const n = Math.floor(Math.max(0, span) / s + 1e-6) + 1;
          const gap = n > 1 ? span / (n - 1) : 0;
          return { pts: Array.from({ length: n }, (_, i) => (n > 1 ? lo + r + i * gap : (lo + hi) / 2)), gap };
        };
        const X = spread(b.x0, b.x1);
        const Z = spread(b.z0, b.z1);
        // Layers that reach down past keepOut.below are narrowed to |z| ≤ keepOut.halfW.
        const k = b.keepOut;
        const NZ = k ? spread(Math.max(b.z0, -k.halfW), Math.min(b.z1, k.halfW)) : Z;
        const half = (S: { pts: number[]; gap: number }) => (S.pts.length > 1 ? S.gap / 2 : 0);
        const hx = half(X);
        const odd = (pts: number[], h: number) => (h > 0 ? pts.slice(0, -1).map((v) => v + h) : pts);
        const fMin = Math.min(b.floor0, b.floor1);
        let lift = 0;
        let prev: { xs: number[]; zs: number[] } | null = null;
        for (let layer = 0; layer < 18; layer++) {
          const xs = layer % 2 ? odd(X.pts, hx) : X.pts;
          const narrowAt = (h: number) => !!k && fMin + h < k.below;
          const zsAt = (h: number) => {
            const S = narrowAt(h) ? NZ : Z;
            return layer % 2 ? odd(S.pts, half(S)) : S.pts;
          };
          // Layer pitch: the next layer sits as low as it can with every ball at least s from the
          // layer below (nested in its hollows, as before; more where the narrow lower layers meet
          // the full-width ones).
          if (prev) {
            const p = prev;
            const step = (zs: number[]) => {
              let dh = Infinity;
              for (const xa of p.xs) for (const za of p.zs) for (const xb of xs) for (const zb of zs) dh = Math.min(dh, Math.hypot(xa - xb, za - zb));
              return Math.sqrt(Math.max(s * s * 0.25, s * s - dh * dh));
            };
            // A narrow layer must stay below the threshold T; a full-width one sits at or above it.
            const T = k ? k.below - fMin : -Infinity;
            const n = step(layer % 2 ? odd(NZ.pts, half(NZ)) : NZ.pts);
            lift = lift + n < T ? lift + n : Math.max(lift + step(layer % 2 ? odd(Z.pts, half(Z)) : Z.pts), T);
          }
          const zs = zsAt(lift);
          prev = { xs, zs };
          let any = false;
          for (const x of xs) {
            const f = b.floor0 + ((b.floor1 - b.floor0) * (x - b.x0)) / (b.x1 - b.x0 || 1);
            const y = f + r + lift;
            if (y > b.top - r + 1e-6) continue;
            for (const z of zs) {
              this.slots.push({ bin: bi, layer, base: new THREE.Vector3(x, y, z) });
              any = true;
            }
          }
          if (!any && layer > 1) break;
        }
      } else {
        for (let layer = 0; layer < 16; layer++) {
          const y = b.floor + r + layer * s * 0.87;
          if (y > b.top - r + 1e-6) break;
          for (let rad = b.r0 + r; rad <= b.r1 - r + 1e-6; rad += s) {
            const n = Math.max(1, Math.floor((2 * Math.PI * rad) / s));
            for (let i = 0; i < n; i++) {
              const ang = ((i + (layer % 2) * 0.5) / n) * Math.PI * 2;
              this.slots.push({ bin: bi, layer, ang, rad, base: new THREE.Vector3(b.x + Math.cos(ang) * rad, y, b.z + Math.sin(ang) * rad) });
            }
          }
        }
      }
    });
    const [fx, , fz] = spec.feed;
    const key = (sl: Slot) => sl.layer * 100 + Math.hypot(sl.base.x - fx, sl.base.z - fz);
    this.slots.sort((a, b) => key(a) - key(b));
    this.capacity = this.slots.length;
    this.cur = this.slots.map((sl) => sl.base.clone());
  }

  get count() {
    return this.items.length;
  }

  get full() {
    return this.items.length >= this.capacity;
  }

  /** Recompute slot positions for the current mechanism state (lattice only; a pile moves by itself). */
  layout(values: Record<string, number>, rotorAngle = 0) {
    if (this.pile) return;
    this.slots.forEach((sl, k) => {
      const b = this.spec.bins[sl.bin];
      const p = this.cur[k].copy(sl.base);
      if (b.kind === 'ring') {
        const a = (sl.ang ?? 0) + rotorAngle;
        p.set(b.x + Math.cos(a) * (sl.rad ?? 0), sl.base.y, b.z + Math.sin(a) * (sl.rad ?? 0));
        return;
      }
      if (b.ride) {
        const v = values[b.ride.key] ?? 0;
        p.x += b.ride.dx * v;
        p.y += (b.ride.dy ?? 0) * v;
      }
      if (b.lift) {
        const v = values[b.lift.key] ?? 0;
        const t = (sl.base.x - b.x0) / (b.x1 - b.x0 || 1);
        p.y += v * (b.lift.at0 + (b.lift.at1 - b.lift.at0) * t);
      }
    });
  }

  slotPos(k: number) {
    return this.cur[Math.min(k, this.cur.length - 1)];
  }

  /** Where the k-th ball of a preload starts: its lattice slot, or the pile's spawn point. */
  spawnPoint(k: number): THREE.Vector3 {
    if (this.pile) {
      const [x, y, z] = this.pile.spec.rows?.[k] ?? this.pile.spec.spawn;
      return new THREE.Vector3(x, y, z);
    }
    return this.slotPos(k).clone();
  }

  /** Lattice: the ball takes the next slot. */
  add(c: Carried) {
    if (this.full) return false;
    this.items.push(c);
    return true;
  }

  /**
   * A ball arrives from the intake at `at` (robot frame), moving at `vel`. Lattice: it joins the load (slots
   * move to make room; a full lattice makes it wait at the entry). Pile: it joins the loose FUEL where it is,
   * at its speed, and the pile's contacts push the heap aside; nothing is refused while the hopper has room.
   */
  enter(c: Carried, at: THREE.Vector3, values: Record<string, number>, vel?: THREE.Vector3): boolean {
    if (this.full) return false;
    if (!this.pile) return this.add(c);
    // The entry can sit a few mm past a wall's ball-center limit: the ball is pushed in to the limit.
    const p = this.pile.within(at, values, this.entry);
    c.pos.copy(p);
    c.prev.copy(p);
    c.vel = vel ? vel.clone() : new THREE.Vector3();
    this.items.push(c);
    return true;
  }

  /** Pile: whether a ball at p may join the loose FUEL now (see Pile.joinable). The caller then joins it with enter(). */
  joinable(p: THREE.Vector3, values: Record<string, number>): boolean {
    return this.pile ? this.pile.joinable(p, values) : true;
  }

  /**
   * A ball already in the hopper at the start (a preload): it drops in at the nearest free spot at or above
   * its start, and the pile then settles for a moment (as if poured in one at a time), so the next preload
   * finds the room a real heap leaves instead of a loose stack around the spawn point.
   */
  settle(c: Carried, values: Record<string, number>): boolean {
    if (this.full) return false;
    if (!this.pile) return this.add(c);
    const p = this.pile.place(c.pos, this.items, values);
    if (!p) return false;
    c.pos.copy(p);
    c.prev.copy(p);
    c.vel = new THREE.Vector3();
    this.items.push(c);
    const still: PileEnv = { values, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0 };
    for (let i = 0; i < SETTLE_STEPS; i++) this.pile.step(this.items, 1 / 120, still);
    for (const b of this.items) {
      b.prev.copy(b.pos);
      b.vel?.set(0, 0, 0);
    }
    return true;
  }

  /** Remove the ball the feeder takes: the one nearest the feed (lattice), or the one at the pile's inlet (none if no ball is there). */
  take(nearZ?: number): Carried | undefined {
    if (!this.pile) return this.items.shift();
    const i = this.pile.inletIndex(this.items, nearZ);
    return i < 0 ? undefined : this.items.splice(i, 1)[0];
  }

  /** `outside`: carried balls that are not in the pile (the intake's queue, the feeder); the pile keeps off them. */
  step(dt: number, env?: PileEnv, outside: readonly THREE.Vector3[] = []) {
    if (this.pile) {
      if (env) this.pile.step(this.items, dt, env, outside);
      return;
    }
    const d = this.spec.flow * dt;
    this.items.forEach((c, k) => approach(c.pos, this.slotPos(k), d));
  }

  clear() {
    this.items.length = 0;
  }
}

/** A ball travelling a path inside the robot (intake → hopper, or hopper → shooter). */
export interface Transit {
  c: Carried;
  /** Distance travelled along the path. */
  s: number;
  lane: number;
  /** Start point (robot frame) — where the ball was when it entered this path. */
  start: THREE.Vector3;
  /** Fixed path (intake transit); feeder paths are rebuilt each step from the shooter state. */
  path?: Polyline;
}

/**
 * Feeder / indexer lanes. Balls leave the hopper into a lane, keep at least `gap` apart and move at
 * `speed`; the shooter decides whether the feeder runs. When it doesn't, one ball per lane is
 * staged just short of the flywheel (as real robots pre-load their feeder).
 */
export class Feeder {
  readonly items: Transit[] = [];

  constructor(
    readonly lanes: number,
    readonly gap: number,
    readonly speed: number,
    /** Distance short of the exit where a staged ball waits (a function where the path's last part changes length). */
    readonly stageBack: number | (() => number),
  ) {}

  laneFree(lane: number) {
    for (const it of this.items) if (it.lane === lane && it.s < this.gap) return false;
    return true;
  }

  inLane(lane: number) {
    let n = 0;
    for (const it of this.items) if (it.lane === lane) n++;
    return n;
  }

  add(c: Carried, lane: number) {
    this.items.push({ c, s: 0, lane, start: c.pos.clone() });
  }

  /**
   * Advance balls along `pathFor(start, lane)`; balls reaching the end while `run` is true are
   * handed to `onExit` (and removed).
   */
  step(dt: number, run: boolean, pathFor: (start: THREE.Vector3, lane: number) => Polyline, onExit: (t: Transit, path: Polyline) => void) {
    // Front-most first so followers respect the spacing to the ball ahead.
    this.items.sort((a, b) => b.s - a.s);
    const lead = new Map<number, number>();
    const back = typeof this.stageBack === 'number' ? this.stageBack : this.stageBack();
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const path = pathFor(it.start, it.lane);
      const limit = run ? path.length : Math.max(0, path.length - back);
      const ahead = lead.get(it.lane);
      let next = Math.min(it.s + this.speed * dt, limit);
      if (ahead !== undefined) next = Math.min(next, Math.max(it.s, ahead - this.gap));
      it.s = next;
      lead.set(it.lane, it.s);
      path.at(it.s, it.c.pos);
      if (run && it.s >= path.length - 1e-6) {
        onExit(it, path);
        this.items.splice(i, 1);
        i--;
      }
    }
  }

  clear() {
    this.items.length = 0;
  }
}
