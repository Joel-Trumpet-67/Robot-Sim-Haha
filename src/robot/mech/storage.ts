import * as THREE from 'three';
import type { GamePiece } from '../../game/GamePiece';
import { approach, Polyline } from './motion';

/** A game piece inside a robot, positioned in the robot frame (x forward, y up, z right). */
export interface Carried {
  piece: GamePiece;
  pos: THREE.Vector3;
  /** Position at the previous physics step (render interpolation). */
  prev: THREE.Vector3;
}

export function carried(piece: GamePiece, pos: THREE.Vector3): Carried {
  return { piece, pos: pos.clone(), prev: pos.clone() };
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
  bins: Bin[];
  /** Robot-frame point where balls leave for the feeder; slots near it are used first. */
  feed: [number, number, number];
  capacity: number;
  /** Speed balls settle toward their slot / flow along the floor (m/s). */
  flow: number;
  /** Ball spacing as a fraction of the diameter (< 1: foam FUEL squeezes together; default 0.97). */
  pack?: number;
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
 * Hopper storage. Each stored ball targets slot k (k = its order); taking the ball nearest the
 * feed shifts every other ball one slot forward, so the whole load visibly flows toward the
 * shooter the way a roller floor or dye rotor moves it.
 */
export class Hopper {
  readonly slots: Slot[] = [];
  readonly items: Carried[] = [];
  readonly capacity: number;
  private readonly cur: THREE.Vector3[];
  constructor(
    readonly spec: HopperSpec,
    readonly r: number,
  ) {
    // Body-centred stacking: odd layers sit in the hollows of the layer below (offset s/2, s/2),
    // so layers are only s/√2 apart — close to how loose foam balls settle in a hopper.
    const s = 2 * r * (spec.pack ?? 0.97);
    spec.bins.forEach((b, bi) => {
      if (b.kind === 'box') {
        const fit = (lo: number, hi: number, off: number) => {
          const span = hi - lo - 2 * r - off;
          if (span < -1e-6) return [] as number[];
          const n = Math.floor(span / s + 1e-6) + 1;
          const slack = span - (n - 1) * s;
          return Array.from({ length: n }, (_, i) => lo + r + off + slack / 2 + i * s);
        };
        // Odd layers nest in the hollows of the layer below where the bin is wide enough; the
        // layer pitch follows from the offset actually used (s/√2 for a full hollow).
        const ox = b.x1 - b.x0 >= 2 * r + s ? s / 2 : 0;
        const oz = b.z1 - b.z0 >= 2 * r + s ? s / 2 : 0;
        const dy = Math.sqrt(Math.max(0, s * s - ox * ox - oz * oz));
        for (let layer = 0; layer < 16; layer++) {
          const odd = layer % 2 === 1;
          const xs = fit(b.x0, b.x1, odd ? ox : 0);
          const zs = fit(b.z0, b.z1, odd ? oz : 0);
          let any = false;
          for (const x of xs) {
            const f = b.floor0 + ((b.floor1 - b.floor0) * (x - b.x0)) / (b.x1 - b.x0 || 1);
            const y = f + r + layer * dy;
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

  /** Recompute slot positions for the current mechanism state. */
  layout(values: Record<string, number>, rotorAngle = 0) {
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

  add(c: Carried) {
    if (this.full) return false;
    this.items.push(c);
    return true;
  }

  /** Remove the ball nearest the feed (the rest flow forward one slot). */
  take(): Carried | undefined {
    return this.items.shift();
  }

  step(dt: number) {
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
    /** Distance short of the exit where a staged ball waits. */
    readonly stageBack: number,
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
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const path = pathFor(it.start, it.lane);
      const limit = run ? path.length : Math.max(0, path.length - this.stageBack);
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
