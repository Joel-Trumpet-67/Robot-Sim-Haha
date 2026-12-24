import * as THREE from 'three';
import type { Carried } from './storage';

/*
 * Physical FUEL in a hopper: loose balls that fall, pile, roll and bounce on the hopper's own
 * surfaces (floor, rotor disc, funnels, walls, net, the kicker tube and the turret housing) and slide
 * when the robot accelerates or turns. It runs in the robot frame (x forward, y up, z right), so the
 * robot's motion enters as pseudo-forces. Contacts are position-based: each iteration moves
 * overlapping balls apart and removes the velocity that drives them together (a little bounce, a
 * little friction). Balls are drawn at their positions; nothing teleports into slots.
 *
 * Every surface is continuous, so a ball rolls over an edge instead of stepping up a cliff: a funnel's
 * outer edge and sector ends sink into the floor, and a column is a solid that a ball is pushed out of
 * through its nearest face.
 */

/**
 * A funnel: a sloped surface around a vertical axis at (x, z) that rises from radius r0 at height y0 to
 * radius r1 at height y1, over the angles a0..a1 (rad, 0..2π). It stands on the floor (see PileSpec.floor).
 */
export interface PileRamp {
  x: number;
  z: number;
  r0: number;
  y0: number;
  r1: number;
  y1: number;
  a0: number;
  a1: number;
}

/** A vertical solid cylinder balls cannot enter (kicker tube, turret housing). A ball rests on its top, rolls off its edge and can sit under an overhang. */
export interface PileColumn {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
}

/**
 * A driven floor zone: FUEL resting on the floor with x in [x0, x1] (and z in [z0, z1] if given) is driven along x
 * (or along z with `alongZ`, e.g. a singulator belt sweeping FUEL sideways) at `speed` (m/s, signed) times the belt value.
 */
export interface PileConveyor {
  x0: number;
  x1: number;
  z0?: number;
  z1?: number;
  speed: number;
  alongZ?: boolean;
}

/** A round-ended bar across the hopper, in side view: from (ax, ay) to (bx, by), radius r. A roller is one with both ends equal. */
export type PileBar = [ax: number, ay: number, bx: number, by: number, r: number];

export interface PileSpec {
  /** Back wall x and front wall x (the front moves: x + dx · the value of `frontRide.key`), robot frame. */
  back: number;
  front: number;
  frontRide?: { key: string; dx: number };
  /** The back wall moves too (a second intake facing back): x + dx · the value of `backRide.key`. */
  backRide?: { key: string; dx: number };
  /** Side walls at z = ±halfW, the deck (floor) height, and the ceiling (the net above the walls). */
  halfW: number;
  deck: number;
  top: number;
  /** Dye rotor disc: balls on it are dragged round by its spin, and its fins (pitch, rad) pull them toward its center. */
  disc?: { x: number; z: number; r: number; y: number; pitch: number };
  /** Funnels standing on the floor (see PileRamp). */
  ramps: PileRamp[];
  /**
   * The floor: flat at `deck` within r0 of (x, z), then rising outward at `slope` (m per m), so FUEL rolls
   * in toward the rotor. The funnels share its axis.
   */
  floor?: { x: number; z: number; r0: number; slope: number };
  /**
   * Raised floors toward the front (e.g. the bumper top ahead of the frame, the top of an intake
   * roller): from x0 forward the floor is at least y, reached by a ramp `run` long behind x0 (FUEL
   * on it rolls back into the hopper). Both may move with a mechanism value (offset · value).
   */
  ledges?: {
    x0: number;
    y: number;
    run: number;
    /** The ramp never starts behind this x (e.g. the frame front). */
    from?: number;
    ride?: { key: string; dx: number; dy?: number };
    /** A ledge at the back (a back-facing intake): given in the mirrored frame (x → −x). */
    back?: boolean;
  }[];
  /**
   * The whole floor as moving parts that span the hopper (a pivoting belt floor, intake rollers), at the current
   * mechanism values. A ball rests on the upper outline of all of them. Replaces deck, disc, ramps, floor and ledges.
   */
  profile?: (values: Record<string, number>) => PileBar[];
  /** Fixed rollers and rods across the hopper that balls press against from any side. */
  rods?: { x: number; y: number; r: number }[];
  /** Solid boxes inside the hopper (e.g. intake motors), optionally moving with a mechanism value. */
  blocks?: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; ride?: { key: string; dx: number; dy?: number } }[];
  /** Lower ceilings over parts of the hopper (e.g. under a shooter hood): from x0 to x1 the ceiling is y. */
  roofs?: { x0: number; x1: number; y: number }[];
  /**
   * Roller-floor conveyor: FUEL resting on the floor between x0 and x1 is driven along x at `speed`
   * (m/s, signed) times the belt value (PileEnv.belt, 0..1).
   */
  conveyor?: PileConveyor | PileConveyor[];
  columns: PileColumn[];
  /**
   * The feeder's inlet: a ball on the floor within (inlet radius + ball radius) of (x, z) can be taken.
   * With halfW it is a line across the hopper (z from −halfW to +halfW), e.g. a wide drum's feed. `xAt` replaces x
   * where it moves with the mechanism.
   */
  inlet: { x: number; xAt?: (values: Record<string, number>) => number; z: number; r: number; halfW?: number };
  /** Where preloaded FUEL starts (robot frame); it settles at the nearest free spot at or above this point. */
  spawn: [number, number, number];
  /** Exact places for the first preloaded FUEL, used while they are free (instead of `spawn`). */
  rows?: [number, number, number][];
  /** Contact spacing as a fraction of the diameter (< 1: foam FUEL squeezes together). */
  pack?: number;
}

/** What the hopper feels this step, in the robot frame (x forward, z right) and the yaw rate about up. */
export interface PileEnv {
  /** Mechanism values (for walls that move with the intake). */
  values: Record<string, number>;
  /** Dye rotor spin (rad/s). */
  rotorW: number;
  /** Roller-floor conveyor drive, 0..1 (see PileSpec.conveyor). */
  belt?: number;
  /** Robot acceleration (m/s², forward and right) and yaw rate and yaw acceleration (rad/s, rad/s²). */
  ax: number;
  az: number;
  omega: number;
  alpha: number;
}

const G = 9.81;
/** Ball-ball and ball-wall bounce (foam). */
const E_BALL = 0.15;
const E_WALL = 0.2;
/** Position-based iterations per step: a dense heap needs this many to keep balls from overlapping visibly. */
const ITER = 14;
/** Speed cap (m/s): a safety net against a bad contact throwing a ball out of the hopper. */
const MAX_V = 6;
/**
 * Sliding friction between touching balls: the fraction of their tangential slip removed per iteration
 * (six per step). Kept small: at 0.05 touching balls lock together and the pile holds steep spikes.
 */
const MU_BALL = 0.005;
/** Rolling resistance on a surface (1/s): balls settle instead of creeping forever. */
const ROLL_DAMP = 4;
/**
 * How fast a ball on the dye rotor takes on the disc's motion (1/s). It has to be well above the
 * rotor's spin rate: a slower follow lags the moving surface and the ball drifts outward, not inward.
 */
const DRIVE_RATE = 30;
/** Radial width (m) over which a funnel's outer edge sinks into the floor. */
const FILLET = 0.04;
/** Angular width (rad) over which a funnel's sector ends sink into the floor. */
const TAPER = 0.2;
/** Spots tried by place(), in units of the ball spacing, nearest first. */
const SPOTS: [number, number][] = [];
// Half-spacing steps out to three spacings: a coarse grid anchored at the spawn packs a short hopper badly.
for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) SPOTS.push([i / 2, j / 2]);
SPOTS.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));

/** Smoothstep: 0 at t ≤ 0, 1 at t ≥ 1, and a smooth S-curve between (the window a funnel's edges fade with). */
function smooth(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * (3 - 2 * t);
}

/** Derivative of smooth(). */
function smoothD(t: number) {
  return t <= 0 || t >= 1 ? 0 : 6 * t * (1 - t);
}

/** The surface under a ball: its height h and its slope (dh/dx, dh/dz). */
interface Support {
  h: number;
  gx: number;
  gz: number;
}

export class Pile {
  /** Contact radius between balls: foam squeezes, so the spacing is pack · the diameter. */
  readonly rc: number;
  private readonly sup: Support = { h: 0, gx: 0, gz: 0 };

  constructor(
    readonly spec: PileSpec,
    /** Ball radius (m). */
    readonly r: number,
  ) {
    this.rc = r * (spec.pack ?? 0.93);
    // A roof is a solid slab from its underside up past the net: its edge is rounded by the sphere-box
    // contact, so a ball drifting under it is pushed down smoothly instead of snapped to a ceiling.
    this.solids = [
      ...(spec.blocks ?? []),
      ...(spec.roofs ?? []).map((f) => ({ x0: f.x0, x1: f.x1, y0: f.y, y1: spec.top + 1, z0: -10, z1: 10 })),
    ];
  }

  /** The blocks and roof slabs. */
  private readonly solids: NonNullable<PileSpec['blocks']>;
  private get hasSolids() {
    return this.solids.length > 0 || !!this.spec.rods?.length;
  }
  /** The floor's moving parts at the mechanism values last seen (see PileSpec.profile). */
  private bars: PileBar[] = [];

  /** Ball positions at the start of the current step (speed cap). */
  private start: THREE.Vector3[] = [];
  /** Mechanism values last seen (for ledges that move with the intake). */
  private vals: Record<string, number> = {};

  frontX(values: Record<string, number>) {
    this.vals = values;
    if (this.spec.profile) this.bars = this.spec.profile(values);
    const f = this.spec.frontRide;
    return this.spec.front + (f ? f.dx * (values[f.key] ?? 0) : 0);
  }

  backX(values: Record<string, number> = this.vals) {
    const b = this.spec.backRide;
    return this.spec.back + (b ? b.dx * (values[b.key] ?? 0) : 0);
  }

  /** A block's box at the current mechanism values. */
  private blockAt(k: NonNullable<PileSpec['blocks']>[number]) {
    const v = k.ride ? this.vals[k.ride.key] ?? 0 : 0;
    const ox = k.ride ? k.ride.dx * v : 0;
    const oy = k.ride?.dy ? k.ride.dy * v : 0;
    return { x0: k.x0 + ox, x1: k.x1 + ox, y0: k.y0 + oy, y1: k.y1 + oy, z0: k.z0, z1: k.z1 };
  }

  /** Push a ball center at p (with velocity v, may be null) out of the blocks and rods; true if it touched one. */
  private offBlocks(p: THREE.Vector3, v: THREE.Vector3 | null) {
    let hit = false;
    for (const k of this.spec.rods ?? []) {
      const dx = p.x - k.x;
      const dy = p.y - k.y;
      const d = Math.hypot(dx, dy);
      const reach = this.r + k.r;
      if (d >= reach) continue;
      hit = true;
      const nx = d > 1e-9 ? dx / d : 1;
      const ny = d > 1e-9 ? dy / d : 0;
      p.x += nx * (reach - d);
      p.y += ny * (reach - d);
      const vn = v ? v.x * nx + v.y * ny : 0;
      if (v && vn < 0) {
        v.x -= (1 + E_WALL) * vn * nx;
        v.y -= (1 + E_WALL) * vn * ny;
      }
    }
    for (const k of this.solids) {
      const b = this.blockAt(k);
      const cx = Math.min(Math.max(p.x, b.x0), b.x1);
      const cy = Math.min(Math.max(p.y, b.y0), b.y1);
      const cz = Math.min(Math.max(p.z, b.z0), b.z1);
      let nx = p.x - cx;
      let ny = p.y - cy;
      let nz = p.z - cz;
      let d = Math.hypot(nx, ny, nz);
      let push: number;
      if (d < 1e-9) {
        // Center inside: out through the nearest face.
        const f = [p.x - b.x0, b.x1 - p.x, p.y - b.y0, b.y1 - p.y, p.z - b.z0, b.z1 - p.z];
        const i = f.indexOf(Math.min(...f));
        nx = i === 0 ? -1 : i === 1 ? 1 : 0;
        ny = i === 2 ? -1 : i === 3 ? 1 : 0;
        nz = i === 4 ? -1 : i === 5 ? 1 : 0;
        push = f[i] + this.r;
        d = 1;
      } else {
        if (d >= this.r) continue;
        nx /= d;
        ny /= d;
        nz /= d;
        push = this.r - d;
      }
      hit = true;
      p.x += nx * push;
      p.y += ny * push;
      p.z += nz * push;
      if (v) {
        const vn = v.x * nx + v.y * ny + v.z * nz;
        if (vn < 0) {
          const j = (1 + E_WALL) * vn;
          v.x -= j * nx;
          v.y -= j * ny;
          v.z -= j * nz;
        }
      }
    }
    return hit;
  }

  /** Ceiling: the net (roofs are solid slabs, see `solids`). */
  topAt(_x: number) {
    return this.spec.top;
  }

  /**
   * The surface under (x, z): the floor, the rotor disc, or a funnel (the highest of them), with its slope.
   * A funnel adds its height above the floor times a window that fades to zero over FILLET at its outer
   * edge and TAPER at its sector ends, so it blends into the floor and a ball never steps up it.
   */
  private surface(x: number, z: number): Support {
    const s = this.spec;
    const o = this.sup;
    if (s.profile) return this.outline(x);
    const f = s.floor;
    let h = s.deck;
    let gx = 0;
    let gz = 0;
    if (f) {
      const dx = x - f.x;
      const dz = z - f.z;
      const rf = Math.hypot(dx, dz);
      if (rf > f.r0) {
        h += f.slope * (rf - f.r0);
        gx = (f.slope * dx) / rf;
        gz = (f.slope * dz) / rf;
      }
    }
    const base = h;
    o.h = h;
    o.gx = gx;
    o.gz = gz;
    for (const l of s.ledges ?? []) {
      const v = l.ride ? this.vals[l.ride.key] ?? 0 : 0;
      const x0 = l.x0 + (l.ride ? l.ride.dx * v : 0);
      const y = l.y + (l.ride?.dy ? l.ride.dy * v : 0);
      const start = Math.max(x0 - l.run, l.from ?? -Infinity);
      const run = Math.max(1e-3, x0 - start);
      const lx = l.back ? -x : x;
      if (lx <= start || y <= base) continue;
      const t = Math.min(1, (lx - start) / run);
      const hl = base + (y - base) * t;
      if (hl <= o.h) continue;
      o.h = hl;
      o.gx = t < 1 ? ((l.back ? -1 : 1) * (y - base)) / run : 0;
      o.gz = 0;
    }
    const d = s.disc;
    if (d && d.y > o.h && Math.hypot(x - d.x, z - d.z) <= d.r) {
      o.h = d.y;
      o.gx = 0;
      o.gz = 0;
    }
    for (const k of s.ramps) {
      const kx = x - k.x;
      const kz = z - k.z;
      const kr = Math.hypot(kx, kz);
      if (kr <= k.r0 || kr < 1e-9) continue;
      let a = Math.atan2(kz, kx);
      if (a < 0) a += 2 * Math.PI;
      const ua = (a - k.a0) / TAPER;
      const va = (k.a1 - a) / TAPER;
      const ur = (k.r1 - kr) / FILLET;
      const wa = smooth(ua) * smooth(va);
      const wr = smooth(ur);
      const W = wa * wr;
      if (W <= 0) continue;
      const slope = (k.y1 - k.y0) / (k.r1 - k.r0);
      const D = k.y0 + (kr - k.r0) * slope - base; // the funnel's height above the floor
      const hk = base + W * D;
      if (hk <= o.h) continue;
      // h = base + W·D on the funnel's axis (the floor and the funnel share it): its slope is radial (cr) and
      // round the axis (ca). Derivatives: ∂W/∂kr = wa·dwr, ∂W/∂angle = wr·dwa.
      const fs = f ? f.slope : 0;
      const dwr = -smoothD(ur) / FILLET;
      const dwa = (smoothD(ua) * smooth(va) - smooth(ua) * smoothD(va)) / TAPER;
      const cr = fs * (1 - W) + W * slope + D * wa * dwr;
      const ca = D * wr * dwa;
      o.h = hk;
      o.gx = cr * (kx / kr) - ca * (kz / (kr * kr));
      o.gz = cr * (kz / kr) + ca * (kx / (kr * kr));
    }
    return o;
  }

  /**
   * The upper outline of the floor's moving parts under x. It is the height a ball's CENTER has when it touches them
   * (each part grown by the ball), given as the plane under that ball: every caller measures along the slope.
   */
  private outline(x: number): Support {
    const o = this.sup;
    let y = this.spec.deck + this.r;
    let g = 0;
    const round = (cx: number, cy: number, reach: number) => {
      const dx = x - cx;
      if (Math.abs(dx) >= reach * 0.98) return;
      const up = Math.sqrt(reach * reach - dx * dx);
      if (cy + up <= y) return;
      y = cy + up;
      g = -dx / up;
    };
    for (const [ax, ay, bx, by, br] of this.bars) {
      const reach = br + this.r;
      round(ax, ay, reach);
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 1e-9) continue;
      round(bx, by, reach);
      // The straight run between the ends, moved out by the ball (parts run toward +x).
      const c = (bx - ax) / len;
      const s = (by - ay) / len;
      const t = (x - (ax - s * reach)) / c;
      if (t < 0 || t > len) continue;
      const h = ay + c * reach + s * t;
      if (h <= y) continue;
      y = h;
      g = s / c;
    }
    o.h = y - this.r * Math.hypot(1, g);
    o.gx = g;
    o.gz = 0;
    return o;
  }

  /** Height of the surface under (x, z): the floor, the rotor disc or a funnel. */
  floorAt(x: number, z: number) {
    return this.surface(x, z).h;
  }

  /** Distance from a ball center to a column's solid (0 when the center is inside it). */
  private columnDist(p: THREE.Vector3, c: PileColumn) {
    const dd = Math.hypot(p.x - c.x, p.z - c.z);
    if (dd <= c.r && p.y >= c.y0 && p.y <= c.y1) return 0;
    const ex = Math.max(0, dd - c.r);
    const ey = p.y - Math.min(Math.max(p.y, c.y0), c.y1);
    return Math.hypot(ex, ey);
  }

  /** A ball center at p is free: inside the walls and ceiling, clear of columns, the surfaces and the other balls. */
  private free(p: THREE.Vector3, balls: Carried[], front: number) {
    const s = this.spec;
    const r = this.r;
    if (p.x < this.backX() + r || p.x > front - r || Math.abs(p.z) > s.halfW - r || p.y > this.topAt(p.x) - r) return false;
    const sf = this.surface(p.x, p.z);
    if ((p.y - sf.h) / Math.hypot(1, sf.gx, sf.gz) < r) return false;
    for (const c of s.columns) if (this.columnDist(p, c) < r) return false;
    if (this.hasSolids && this.offBlocks(p.clone(), null)) return false;
    return this.apart(p, balls);
  }

  /**
   * Whether a loose ball may join the heap at p: inside the walls and under the ceiling (5 mm of slack: an entry a few
   * mm past a wall is pushed in by within()), at or above every surface (floor, rotor disc, funnels) and clear of the
   * columns. A ball joins only from there, so it never starts inside a surface or a column and gets pushed out of it.
   */
  joinable(p: THREE.Vector3, values: Record<string, number>) {
    const s = this.spec;
    const r = this.r;
    const slack = 0.005;
    if (p.x > this.frontX(values) - r + slack || p.x < this.backX(values) + r - slack || Math.abs(p.z) > s.halfW - r + slack || p.y > this.topAt(p.x) - r + slack) return false;
    const sf = this.surface(p.x, p.z);
    if ((p.y - sf.h) / Math.hypot(1, sf.gx, sf.gz) < r) return false;
    for (const c of s.columns) if (this.columnDist(p, c) < r) return false;
    if (this.hasSolids && this.offBlocks(p.clone(), null)) return false;
    return true;
  }

  /**
   * The point nearest `at` where a ball center can sit inside the walls and under the ceiling (written to
   * `out`). An intake's entry can sit a few mm past a wall's ball-center limit (its roller is wider than the
   * hopper's free width): the ball is pushed in to the limit.
   */
  within(at: THREE.Vector3, values: Record<string, number>, out: THREE.Vector3) {
    const s = this.spec;
    const lim = s.halfW - this.r;
    return out.set(
      Math.min(Math.max(at.x, this.backX(values) + this.r), this.frontX(values) - this.r),
      Math.min(at.y, this.topAt(at.x) - this.r),
      Math.min(Math.max(at.z, -lim), lim),
    );
  }

  /**
   * Whether a ball center at p is at least a ball spacing (2·rc) from every other ball in `balls`. A `margin` (m) lets
   * it sit that much closer: a deeper overlap would be shoved apart in one step, so callers keep it small.
   */
  apart(p: THREE.Vector3, balls: Iterable<Carried>, self?: Carried, margin = 0) {
    const min2 = (2 * this.rc - margin) ** 2;
    for (const b of balls) if (b !== self && b.pos.distanceToSquared(p) < min2) return false;
    return true;
  }

  /** How hard the heap is squeezed: the deepest overlap of two balls (m, by their true diameter; 0 when none). */
  squeeze(balls: readonly Carried[]) {
    const d0 = 2 * this.r;
    let worst = 0;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i].pos;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j].pos;
        if (Math.abs(a.x - b.x) > d0 || Math.abs(a.y - b.y) > d0 || Math.abs(a.z - b.z) > d0) continue;
        worst = Math.max(worst, d0 - a.distanceTo(b));
      }
    }
    return worst;
  }

  /** Whether a ball can sit with its center at `at` right now (no search, no move). */
  fits(at: THREE.Vector3, balls: Carried[], values: Record<string, number>) {
    return this.free(at, balls, this.frontX(values));
  }

  /**
   * A free spot for a new ball near `at`: the nearest at `at`'s height, else higher up, else lower down;
   * null when there is no room. A ball spills in a little off `at` (a deterministic offset per ball): one that lands
   * dead-centre on the last ball stacks into a tower, one that lands off-centre rolls off the heap.
   */
  place(at: THREE.Vector3, balls: Carried[], values: Record<string, number>): THREE.Vector3 | null {
    const front = this.frontX(values);
    if (this.spec.rows && this.free(at, balls, front)) return at.clone();
    const top = this.spec.top - this.r;
    const hs = 2 * this.rc;
    const vs = this.rc / 2;
    const n = balls.length;
    const ang = 2 * Math.PI * ((n * 0.618034) % 1);
    const spill = this.rc * 0.8 * ((n * 0.381966) % 1);
    const ox = spill * Math.cos(ang);
    const oz = spill * Math.sin(ang);
    const p = new THREE.Vector3();
    for (let y = at.y; y <= top + 1e-9; y += vs) {
      for (const [i, j] of SPOTS) {
        p.set(at.x + ox + i * hs, y, at.z + oz + j * hs);
        if (this.free(p, balls, front)) return p.clone();
      }
    }
    // Nothing free at or above `at` (e.g. under a housing at the top): the ball drops into a lower gap.
    for (let y = Math.min(at.y, top) - vs; y >= this.spec.deck + this.r - 1e-9; y -= vs) {
      for (const [i, j] of SPOTS) {
        p.set(at.x + ox + i * hs, y, at.z + oz + j * hs);
        if (this.free(p, balls, front)) return p.clone();
      }
    }
    return null;
  }

  /** Index of the ball the feeder can take now (the one nearest the inlet, if it is at the inlet), or −1. */
  inletIndex(balls: Carried[], nearZ?: number) {
    const s = this.spec;
    const inletX = s.inlet.xAt?.(this.vals) ?? s.inlet.x;
    const reach = s.inlet.r + this.r + 0.03;
    const top = (s.profile ? this.floorAt(inletX, s.inlet.z) : s.disc?.y ?? s.deck) + 2 * this.r + 0.03;
    let best = -1;
    let bestD = reach;
    balls.forEach((b, i) => {
      const dz = s.inlet.halfW !== undefined ? Math.max(0, Math.abs(b.pos.z - s.inlet.z) - s.inlet.halfW) : b.pos.z - s.inlet.z;
      // A line inlet prefers the ball nearest `nearZ` (the lane asking for it).
      const d = Math.hypot(b.pos.x - inletX, dz) + (nearZ !== undefined ? Math.abs(b.pos.z - nearZ) * 0.01 : 0);
      if (d < bestD && b.pos.y <= top) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** Advance the loose balls by `dt` (one fixed step). */
  step(balls: Carried[], dt: number, env: PileEnv, obstacles: readonly THREE.Vector3[] = []) {
    if (!balls.length) return;
    const front = this.frontX(env.values);
    const back = this.backX(env.values);
    const w2 = env.omega * env.omega;
    while (this.start.length < balls.length) this.start.push(new THREE.Vector3());
    balls.forEach((b, i) => this.start[i].copy(b.pos));
    for (const b of balls) {
      if (!b.vel) b.vel = new THREE.Vector3();
      // Gravity, plus the pseudo-forces of the robot's motion: translation, centrifugal, Euler and Coriolis.
      const p = b.pos;
      const v = b.vel;
      const ax = -env.ax + w2 * p.x - env.alpha * p.z - 2 * env.omega * v.z;
      const az = -env.az + w2 * p.z + env.alpha * p.x + 2 * env.omega * v.x;
      v.x += ax * dt;
      v.z += az * dt;
      v.y -= G * dt;
      p.addScaledVector(v, dt);
    }
    if (this.spec.disc) this.drive(balls, dt, env.rotorW);
    const cvs = this.spec.conveyor;
    if (cvs && env.belt) {
      const k = Math.min(1, DRIVE_RATE * dt);
      for (const cv of Array.isArray(cvs) ? cvs : [cvs]) {
        const want = cv.speed * env.belt;
        for (const b of balls) {
          if (b.pos.x < cv.x0 || b.pos.x > cv.x1) continue;
          if ((cv.z0 !== undefined && b.pos.z < cv.z0) || (cv.z1 !== undefined && b.pos.z > cv.z1)) continue;
          const sf = this.surface(b.pos.x, b.pos.z);
          if (this.spec.profile) {
            // Driven along the slope it lies on.
            const n = Math.hypot(1, sf.gx);
            if ((b.pos.y - sf.h) / n > this.r + 0.006) continue;
            b.vel!.x += (want / n - b.vel!.x) * k;
            b.vel!.y += ((want * sf.gx) / n - b.vel!.y) * k;
            continue;
          }
          if (b.pos.y - this.r > sf.h + 0.006) continue;
          if (cv.alongZ) b.vel!.z += (want - b.vel!.z) * k;
          else b.vel!.x += (want - b.vel!.x) * k;
        }
      }
    }
    for (let it = 0; it < ITER; it++) this.contacts(balls, front, obstacles, back);
    // No ball moves faster than the speed cap, contact corrections included: where a squeezed heap would shove a
    // ball further in one step (a deep overlap from a ball coming in under it), it moves the rest over the next
    // steps. Then the walls and ceiling again.
    const cap = MAX_V * dt;
    const zw = this.spec.halfW - this.r;
    balls.forEach((b, i) => {
      const p = b.pos;
      const d = p.distanceTo(this.start[i]);
      if (d <= cap) return;
      p.lerpVectors(this.start[i], p, cap / d);
      p.x = Math.min(Math.max(p.x, back + this.r), front - this.r);
      p.z = Math.min(Math.max(p.z, -zw), zw);
      p.y = Math.min(p.y, this.topAt(p.x) - this.r);
    });
    const damp = Math.max(0, 1 - ROLL_DAMP * dt);
    for (const b of balls) {
      const v = b.vel!;
      const sf = this.surface(b.pos.x, b.pos.z);
      const resting = (b.pos.y - sf.h) / Math.hypot(1, sf.gx, sf.gz) - this.r < 0.003;
      if (resting && v.y <= 1e-3) {
        v.x *= damp;
        v.z *= damp;
      }
      if (v.lengthSq() > MAX_V * MAX_V) v.setLength(MAX_V);
    }
  }

  /** Balls on the dye rotor are carried round by its spin; its fins pull them toward the center. */
  private drive(balls: Carried[], dt: number, w: number) {
    const d = this.spec.disc!;
    const k = Math.min(1, DRIVE_RATE * dt);
    const cb = Math.cos(d.pitch);
    const sb = Math.sin(d.pitch) * Math.abs(w);
    for (const b of balls) {
      const dx = b.pos.x - d.x;
      const dz = b.pos.z - d.z;
      if (Math.hypot(dx, dz) > d.r || b.pos.y - this.r > d.y + 0.006) continue;
      const v = b.vel!;
      // Tangential drag from the spin, plus the fins' inward pull (the same for either spin direction).
      v.x += (w * cb * -dz - sb * dx - v.x) * k;
      v.z += (w * cb * dx - sb * dz - v.z) * k;
    }
  }

  /** One position-based pass: ball-ball contacts, walls, ceiling, surfaces and columns. */
  private contacts(balls: Carried[], front: number, obstacles: readonly THREE.Vector3[], back: number) {
    const s = this.spec;
    const r = this.r;
    const min = 2 * this.rc;
    const n = balls.length;
    for (let i = 0; i < n; i++) {
      const a = balls[i];
      for (let j = i + 1; j < n; j++) {
        const b = balls[j];
        let dx = b.pos.x - a.pos.x;
        if (dx > min || dx < -min) continue;
        let dy = b.pos.y - a.pos.y;
        if (dy > min || dy < -min) continue;
        let dz = b.pos.z - a.pos.z;
        if (dz > min || dz < -min) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= min * min) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-9) {
          dx = 1;
          dy = 0;
          dz = 0;
          d = 1;
        }
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const o = (min - d) / 2;
        a.pos.x -= nx * o;
        a.pos.y -= ny * o;
        a.pos.z -= nz * o;
        b.pos.x += nx * o;
        b.pos.y += ny * o;
        b.pos.z += nz * o;
        const va = a.vel!;
        const vb = b.vel!;
        const vn = (vb.x - va.x) * nx + (vb.y - va.y) * ny + (vb.z - va.z) * nz;
        if (vn < 0) {
          const k = ((1 + E_BALL) * vn) / 2;
          va.x += k * nx;
          va.y += k * ny;
          va.z += k * nz;
          vb.x -= k * nx;
          vb.y -= k * ny;
          vb.z -= k * nz;
        }
        // Sliding friction: remove a little of the tangential part of the relative velocity.
        const relX = vb.x - va.x;
        const relY = vb.y - va.y;
        const relZ = vb.z - va.z;
        const relN = relX * nx + relY * ny + relZ * nz;
        const tx = (relX - relN * nx) * MU_BALL * 0.5;
        const ty = (relY - relN * ny) * MU_BALL * 0.5;
        const tz = (relZ - relN * nz) * MU_BALL * 0.5;
        va.x += tx;
        va.y += ty;
        va.z += tz;
        vb.x -= tx;
        vb.y -= ty;
        vb.z -= tz;
      }
    }
    // Balls outside the pile (riding the intake, or staged in the feeder) are fixed, solid obstacles: a
    // loose ball is pushed off them with the ball spacing and bounces with the ball restitution.
    for (const o of obstacles) {
      for (const a of balls) {
        const dx = a.pos.x - o.x;
        const dy = a.pos.y - o.y;
        const dz = a.pos.z - o.z;
        if (dx > min || dx < -min || dy > min || dy < -min || dz > min || dz < -min) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= min * min || d2 < 1e-18) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const push = min - d;
        a.pos.x += nx * push;
        a.pos.y += ny * push;
        a.pos.z += nz * push;
        const v = a.vel!;
        const vn = v.x * nx + v.y * ny + v.z * nz;
        if (vn < 0) {
          const j = (1 + E_BALL) * vn;
          v.x -= j * nx;
          v.y -= j * ny;
          v.z -= j * nz;
        }
      }
    }
    for (const b of balls) {
      const p = b.pos;
      const v = b.vel!;
      // Walls and ceiling (the net).
      const xlo = back + r;
      if (p.x < xlo) {
        p.x = xlo;
        if (v.x < 0) v.x = -E_WALL * v.x;
      }
      const xhi = front - r;
      if (p.x > xhi) {
        p.x = xhi;
        if (v.x > 0) v.x = -E_WALL * v.x;
      }
      const zw = s.halfW - r;
      if (p.z > zw) {
        p.z = zw;
        if (v.z > 0) v.z = -E_WALL * v.z;
      } else if (p.z < -zw) {
        p.z = -zw;
        if (v.z < 0) v.z = -E_WALL * v.z;
      }
      const ct = this.topAt(p.x) - r;
      if (p.y > ct) {
        p.y = ct;
        if (v.y > 0) v.y = -E_WALL * v.y;
      }
      if (this.hasSolids) this.offBlocks(p, v);
      // Surfaces: floor, rotor disc and funnels. The push is along the surface normal, so a ball on a
      // funnel is pushed off it and slides down it (the downhill part of gravity stays in v).
      const sf = this.surface(p.x, p.z);
      const kk = Math.hypot(1, sf.gx, sf.gz);
      const gap = (p.y - sf.h) / kk;
      if (gap < r) {
        const pen = r - gap;
        const nx = -sf.gx / kk;
        const ny = 1 / kk;
        const nz = -sf.gz / kk;
        p.x += nx * pen;
        p.y += ny * pen;
        p.z += nz * pen;
        const vn = v.x * nx + v.y * ny + v.z * nz;
        if (vn < 0) {
          const j = (1 + E_WALL) * vn;
          v.x -= j * nx;
          v.y -= j * ny;
          v.z -= j * nz;
        }
      }
      // Columns (kicker tube, turret housing): solid cylinders. A ball inside one is pushed out through its
      // nearest face; a ball outside it within one radius is pushed off the nearest point of its solid (its
      // side, its top edge, or the underside of an overhang). No band, so no snap as a ball changes height.
      for (const c of s.columns) {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        const dd = Math.hypot(dx, dz);
        const ux = dd > 1e-9 ? dx / dd : 1;
        const uz = dd > 1e-9 ? dz / dd : 0;
        let nx: number;
        let ny: number;
        let nz: number;
        let push: number;
        if (dd <= c.r && p.y >= c.y0 && p.y <= c.y1) {
          const side = c.r - dd;
          const top = c.y1 - p.y;
          const base = p.y - c.y0;
          if (side <= top && side <= base) {
            nx = ux;
            ny = 0;
            nz = uz;
            push = side + r;
          } else if (top <= base) {
            nx = 0;
            ny = 1;
            nz = 0;
            push = top + r;
          } else {
            nx = 0;
            ny = -1;
            nz = 0;
            push = base + r;
          }
        } else {
          const ex = Math.max(0, dd - c.r);
          const ey = p.y - Math.min(Math.max(p.y, c.y0), c.y1);
          const d = Math.hypot(ex, ey);
          if (d >= r) continue;
          if (d > 1e-9) {
            nx = (ex * ux) / d;
            ny = ey / d;
            nz = (ex * uz) / d;
          } else {
            nx = ux;
            ny = 0;
            nz = uz;
          }
          push = r - d;
        }
        p.x += nx * push;
        p.y += ny * push;
        p.z += nz * push;
        const vn = v.x * nx + v.y * ny + v.z * nz;
        if (vn < 0) {
          const j = (1 + E_WALL) * vn;
          v.x -= j * nx;
          v.y -= j * ny;
          v.z -= j * nz;
        }
      }
      // The walls last: a surface or column push can have a sideways part (a funnel's rounded outer edge), and
      // under a squeezed heap it must not carry a ball through a wall.
      const lo = back + r;
      if (p.x < lo) p.x = lo;
      if (p.x > xhi) p.x = xhi;
      if (p.z > zw) p.z = zw;
      else if (p.z < -zw) p.z = -zw;
    }
  }
}
