import * as THREE from 'three';
import { circle, M, motor, plate, zCylinder, type P2 } from '../../../robot/parts';
import type { RobotModel } from '../../../robot/RobotModel';
import type { IntakeSpec } from '../../../robot/mech/intake';
import type { Bin, BoxBin } from '../../../robot/mech/storage';
import { IN, linear } from './common';

/*
 * The 4414 HighTide RIPCURRENT intake as a shared, fitted system (owner: every REBUILT robot except
 * 1678, 2910 and 6329 uses HighTide's intake). Geometry is the owner's side-view drawing measured
 * from the 4414 CAD and the binder's "Intake." page; see docs/ROBOT_REFERENCES.md (4414).
 *
 *   Per side, two 1/4" polycarbonate 10DP racks laminated together (leaf springs), one Kraken X44
 *   per side at a 10T pinion. The racks are tilted 5° nose-down and carry the head with the
 *   roller drive (Kraken X60, belt to a 2.25" clear roller). A 1/4" L-shaped scoop plate per side
 *   holds a low bar and a high bar. The scoop hangs on its front mount hole and drops until it
 *   rests on the bumper: on top while the slide is in, against the face when it is out, so its bars
 *   sit low under the back of the roller and push FUEL up into it (compression intake: FUEL is
 *   squeezed under the roller, then lifted over the bumper into the hopper).
 *
 * Everything is drawn in the DRAWING FRAME (4414's robot frame, mm, x toward the intake, intake
 * fully out). Another robot uses the same parts placed so its bumper face is where 4414's is in
 * the drawing (`HightideFit.face`), so the roller, scoop and bars sit in the same place relative to
 * the bumper on every robot. Fitted per robot (assumed, listed in the manifest): the rack spacing
 * (`rackZ`, the roller length follows), the stroke (`stroke`, when 4414's full 306 mm stroke would
 * run the stowed racks into the robot's own shooter), and the end of the ball path in its hopper.
 */
export const MM = (v: number) => v / 1000;
const DEG5 = (5 * Math.PI) / 180;
export const T5 = Math.tan(DEG5);
export const C5 = Math.cos(DEG5);
export const S5 = Math.sin(DEG5);

// ---- Measured from the 4414 CAD drawing (mm, drawing frame, intake fully out) ----------------
/** 4414's bumper face in the drawing frame (frame edge 317.5 + 24.5 backing + 96 foam). */
export const DRAWING_FACE = 438;
/** Full stroke along the rack (4414). */
export const STROKE = 306.1;
export const ROLLER: P2 = [588, 175];
export const ROLLER_R = 28.6;
export const LOW_BAR: P2 = [620.6, 148.5];
export const HIGH_BAR: P2 = [637.2, 189.7];
export const BAR_R = 6.35; // 1/2" bars
/** Scoop plate: 17.5 mm wide L with full-round ends, rear end on the rear mount hole. */
const SCOOP_REAR: P2 = [501, 169.5];
const SCOOP_HW = 8.75;
const SCOOP_HOLES: P2[] = [
  [502, 170.1],
  [514.4, 167.3],
];
// Rack-arm edges. All are parallel to the 5° slide, so they stay put in space while it moves.
export const tipY = (x: number) => 156.2 + (500 - x) * T5; // tooth tips = bottom edge of the arm
export const topY = (x: number) => 258.4 + (500 - x) * T5; // top of the rack strip
const headY = (x: number) => 279.9 + (530 - x) * T5; // top of the head
const slotY = (x: number) => 208.1 + (484.8 - x) * T5; // guide slot centerline (12.6 wide)
const TEETH_END = 459.5;
export const HEAD_X0 = 514; // step up from the strip to the head
export const HEAD_X1 = 643.5; // front edge of the head
const NOTCH: P2 = [617, 203]; // clearance cut for the scoop's short leg and the high bar
/** Front edge of 4414's impact guards = front of the extending shell (drawing frame). */
export const FRONT_X = 643.5 + 30;
/** Top of the roller: 4414's shell front panel stops here (owner), so FUEL passes under it. */
export const ROLLER_TOP = 175 + 28.6;
export const MOTOR_BORE: P2 = [586.6, 238.1]; // Kraken X60 (bolt circle r 25.4)
const HEAD_HOLES: P2[] = [
  [529.3, 273.6],
  [554.6, 271.3],
  [579.9, 269.4],
  [605.2, 267.0],
  [630.6, 264.7],
  [630.6, 240.0],
  [630.6, 227.3],
  [630.6, 214.7],
  [561.7, 210.6],
  [537.7, 172.8],
];
// ---- Assumed (4414): where the slide is held (must clear the stroke: teeth end at 459.5) ------
// For a shorter stroke the fixed drive moves forward by the stroke saved, so the pinion stays in
// the teeth and the guide pin in the slot over the whole stroke.
const RACK_REAR = 80; // rear end of the racks when deployed (stowed: -225)
const PINION_X = 121; // 10T 10DP pinion under the racks
const PIN_X = 160; // guide pin riding in the slot
const SLOT_REAR = 140;
const SLOT_FRONT = 479;
export const RACK_PLATE = 6.35;
export const STACK = RACK_PLATE + 0.15; // half the doubled rack's thickness
const SCOOP_T = 6.35;
export const GEAR_PLATE = 4.76;
/** The scoop's front mount hole, the only one that lines up with the rack arm. */
const PIVOT: P2 = SCOOP_HOLES[1];
/** Folded-up limit: the low bar meets the rack arm's rounded corner (≈ 0.9° past the drawing). */
const SCOOP_UP = -0.0153;
const SCOOP_DOWN = (130 * Math.PI) / 180;

// ---------------------------------------------------------------------------------------------
// Outline helpers (mm in, meters out)

export type Corner = [number, number, number];

/** Polygon with filleted corners [x, y, r] (r = 0: sharp); convex and concave corners alike. */
export function rounded(corners: Corner[], seg = 4): P2[] {
  const out: P2[] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [px, py, r] = corners[i];
    if (!r) {
      out.push([px, py]);
      continue;
    }
    const [ax, ay] = corners[(i + n - 1) % n];
    const [bx, by] = corners[(i + 1) % n];
    const ul = Math.hypot(ax - px, ay - py);
    const vl = Math.hypot(bx - px, by - py);
    const ux = (ax - px) / ul;
    const uy = (ay - py) / ul;
    const vx = (bx - px) / vl;
    const vy = (by - py) / vl;
    const half = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy))) / 2;
    if (half > Math.PI / 2 - 1e-3) {
      out.push([px, py]);
      continue;
    }
    const d = Math.min(r / Math.tan(half), ul * 0.5, vl * 0.5);
    const rr = d * Math.tan(half);
    const bl = Math.hypot(ux + vx, uy + vy);
    const cx = px + ((ux + vx) / bl) * (rr / Math.sin(half));
    const cy = py + ((uy + vy) / bl) * (rr / Math.sin(half));
    const a0 = Math.atan2(py + uy * d - cy, px + ux * d - cx);
    let da = Math.atan2(py + vy * d - cy, px + vx * d - cx) - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= seg; k++) out.push([cx + Math.cos(a0 + (da * k) / seg) * rr, cy + Math.sin(a0 + (da * k) / seg) * rr]);
  }
  return out;
}

export const toM = (pts: P2[]): P2[] => pts.map(([x, y]) => [MM(x), MM(y)]);
export const hole = (c: P2, r: number, n = 12) => circle(MM(c[0]), MM(c[1]), MM(r), n);

/** Stadium hole (clockwise) from a to b with radius r (mm in, meters out). */
export function stadium(a: P2, b: P2, r: number): P2[] {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const pts: P2[] = [];
  for (let k = 0; k <= 8; k++) {
    const t = ang - Math.PI / 2 + (k / 8) * Math.PI;
    pts.push([b[0] + Math.cos(t) * r, b[1] + Math.sin(t) * r]);
  }
  for (let k = 0; k <= 8; k++) {
    const t = ang + Math.PI / 2 + (k / 8) * Math.PI;
    pts.push([a[0] + Math.cos(t) * r, a[1] + Math.sin(t) * r]);
  }
  return toM(pts.reverse());
}

/** Belt loop around two pulleys in the x/y plane (mm), as a thin ring. */
export function belt(a: P2, ra: number, b: P2, rb: number, t: number, width: number, mat: THREE.Material): THREE.Mesh {
  const hull = (r1: number, r2: number) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const phi = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const al = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / d)));
    const pts: P2[] = [];
    for (let k = 0; k <= 12; k++) {
      const q = phi + al + ((2 * Math.PI - 2 * al) * k) / 12;
      pts.push([a[0] + Math.cos(q) * r1, a[1] + Math.sin(q) * r1]);
    }
    for (let k = 0; k <= 12; k++) {
      const q = phi - al + (2 * al * k) / 12;
      pts.push([b[0] + Math.cos(q) * r2, b[1] + Math.sin(q) * r2]);
    }
    return toM(pts);
  };
  return plate(hull(ra + t, rb + t), [hull(ra, rb).reverse()], MM(width), mat, 0);
}

/** Spur gear outline (CCW, mm in, meters out): n teeth on pitch radius rp. */
export function gear(n: number, rp: number, add: number, ded: number): P2[] {
  const pts: P2[] = [];
  const pol = (r: number, a: number): P2 => [Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const s = (2 * Math.PI) / n;
    pts.push(pol(rp - ded, a), pol(rp - ded, a + s * 0.16), pol(rp + add, a + s * 0.34), pol(rp + add, a + s * 0.56), pol(rp - ded, a + s * 0.74));
  }
  return toM(pts);
}

const rotAbout = (p: P2, c: P2, a: number): P2 => {
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return [c[0] + dx * ca - dy * sa, c[1] + dx * sa + dy * ca];
};

// ---------------------------------------------------------------------------------------------
// The fitted intake

export interface HightideLook {
  /** Rack color (4414: black polycarbonate). */
  rack?: number;
  /** Scoop plate color. */
  scoop?: number;
  /** Fixed gearbox plates on the frame rails (4414: teal). */
  gearbox?: number;
}

export interface HightideFit {
  /** Bumper face along the intake axis (mm from the robot center) and bumper top (mm). */
  face: number;
  bumperTop: number;
  /** Center of each side's doubled rack (mm from the robot centerline); the roller ends just inside. */
  rackZ: number;
  /** Rack stroke (mm along the 5° slide); default 4414's 306.1. */
  stroke?: number;
  side?: 1 | -1;
  /**
   * Where the ball path ends in this robot's hopper (intake frame, mm from the robot center),
   * after the scoop lifts it over the bumper. Default: 4414's last entry point.
   */
  entryEnd?: P2[];
  look?: HightideLook;
  /** Seconds for a full deploy or retract (4414: 0.6). */
  deployTime?: number;
}

export interface HightideIntake {
  spec: IntakeSpec;
  fit: Required<Omit<HightideFit, 'entryEnd' | 'look' | 'side'>> & { side: 1 | -1 };
  /** Drawing-frame x → this robot's intake frame (mm). */
  dx: number;
  /** Stowed = deployed + shift (mm, drawing frame: back and up along the 5° rack). */
  shift: P2;
  /** Highest point of the racks over the stroke (m above the carpet). */
  rackTop: number;
  /** Inner face of the racks (m from the centerline): FUEL stays inside it. */
  rackInner: number;
  /** Rear end of the stowed racks along the intake axis (m from the robot center, intake frame). */
  rackRear: number;
  /** Scoop fall angle (rad, front end down) at slide position u. */
  scoopFall: (u: number) => number;
  /** Scoop point (drawing pose, deployed, mm) with the scoop fallen by `fall` and the slide at u (drawing frame). */
  scoopPt: (p: P2, fall: number, u: number) => P2;
  /** Builds the model (driver `intake{index}`). Returns the sliding group (drawing frame) for parts that ride on it. */
  build: (m: RobotModel, index: number) => { slide: THREE.Group; wrap: THREE.Group };
}

export function hightideIntake(fit: HightideFit): HightideIntake {
  const stroke = fit.stroke ?? STROKE;
  const side = fit.side ?? 1;
  const dx = fit.face - DRAWING_FACE;
  const shift: P2 = [-stroke * C5, stroke * S5];
  // Stroke saved vs 4414: the fixed drive and the rack's rear end move forward by it.
  const fwd = (STROKE - stroke) * C5;
  const rackRear = RACK_REAR + fwd;
  const pinionX = PINION_X + fwd;
  const pinX = PIN_X + fwd;
  const slotRear = SLOT_REAR + fwd;
  const rackZ = fit.rackZ;
  const scoopZ = rackZ + STACK + 0.2 + SCOOP_T / 2;
  const gearZIn = rackZ - STACK - 1.5 - GEAR_PLATE / 2;
  const gearZOut = rackZ + STACK + 1.5 + GEAR_PLATE / 2;
  const rollerHalf = rackZ - STACK - 3;
  const outZ = scoopZ + SCOOP_T / 2 + 5;
  const face = DRAWING_FACE;
  const bumperTop = fit.bumperTop;

  const scoopPt = (p: P2, fall: number, u: number): P2 => {
    const q = rotAbout(p, PIVOT, -fall);
    return [q[0] + shift[0] * (1 - u), q[1] + shift[1] * (1 - u)];
  };
  /** Do the scoop plates (capsules rear→low bar→high bar) dig into the bumper (x ≤ face, y ≤ top)? */
  const scoopHitsBumper = (fall: number, u: number) => {
    const [a, b, c] = [SCOOP_REAR, LOW_BAR, HIGH_BAR].map((p) => scoopPt(p, fall, u));
    const out = (x: number, y: number) => Math.hypot(Math.max(0, x - face), Math.max(0, y - bumperTop));
    // Distance to a convex region is convex along a segment: ternary search for its minimum.
    const seg = (p: P2, q: P2) => {
      const f = (t: number) => out(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t);
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 30; i++) {
        const m1 = lo + (hi - lo) / 3;
        const m2 = hi - (hi - lo) / 3;
        if (f(m1) < f(m2)) hi = m2;
        else lo = m1;
      }
      return f((lo + hi) / 2);
    };
    return Math.min(seg(a, b), seg(b, c)) < SCOOP_HW;
  };
  /** Where the scoop comes to rest at slide position u: dropping from folded up until it touches the bumper. */
  const restFall = (u: number) => {
    const step = Math.PI / 180;
    let a = SCOOP_UP;
    if (scoopHitsBumper(a, u)) return a;
    while (a + step <= SCOOP_DOWN && !scoopHitsBumper(a + step, u)) a += step;
    if (a + step > SCOOP_DOWN) return SCOOP_DOWN;
    let hi = a + step;
    for (let i = 0; i < 30; i++) {
      const mid = (a + hi) / 2;
      if (scoopHitsBumper(mid, u)) hi = mid;
      else a = mid;
    }
    return a;
  };
  const FALL_N = 120;
  let fallTable: number[] | null = null;
  const scoopFall = (u: number) => {
    fallTable ??= Array.from({ length: FALL_N + 1 }, (_, i) => restFall(i / FALL_N));
    const x = Math.max(0, Math.min(1, u)) * FALL_N;
    const i = Math.min(FALL_N - 1, Math.floor(x));
    return fallTable[i] + (fallTable[i + 1] - fallTable[i]) * (x - i);
  };

  // ---- Mechanism spec (meters, intake frame) -------------------------------------------------
  const at = (p: P2): P2 => [MM(p[0] + dx), MM(p[1])];
  const deployed = at(ROLLER);
  const stowed = at([ROLLER[0] + shift[0], ROLLER[1] + shift[1]]);
  const entry: P2[] = [
    [MM(-78), MM(30)],
    [MM(-158), MM(90)],
    ...(fit.entryEnd ?? [[ROLLER[0] - 288 + dx, ROLLER[1] + 125] as P2]).map(([x, y]): P2 => [MM(x - ROLLER[0] - dx), MM(y - ROLLER[1])]),
  ];
  const spec: IntakeSpec = {
    side,
    motion: linear(stowed, deployed),
    width: MM(2 * rollerHalf),
    rollerR: MM(ROLLER_R),
    deployTime: fit.deployTime ?? 0.6,
    speed: 3.5,
    // Compression intake: the roller rides on top of the FUEL and squeezes it under itself; the
    // scoop then lifts it up behind the roller and over the bumper into the hopper.
    under: true,
    entry,
    // The rack slides are held where they stop: they stay out after the intake button is
    // released until the driver brings them in (V / controller L3), as on 4414 (owner).
    stayOut: true,
    holdTime: 0.5,
    // The scoop's bars push FUEL (with the scoop resting against the bumper, up into the roller).
    // The roller is not a pusher: it spins and pulls FUEL under itself.
    bars: (u) => {
      const fall = scoopFall(u);
      return [LOW_BAR, HIGH_BAR].map((b) => ({ at: at(scoopPt(b, fall, u)), r: MM(BAR_R) }));
    },
    front: MM(HEAD_X1 - ROLLER[0]),
  };

  // ---- Outlines (drawing frame, mm) ----------------------------------------------------------
  /** Rack arm outline (deployed): 10DP teeth along the bottom, slot, raised head with the notch. */
  const rackOutline = (): P2[] => {
    // Local frame along the rack: origin at the rear end on the tip line, u forward, v up.
    const oy = tipY(rackRear);
    const pt = (u: number, v: number, r = 0): Corner => [rackRear + u * C5 + v * S5, oy - u * S5 + v * C5, r];
    const H = (topY(0) - tipY(0)) * C5; // strip height across the rack (≈ 101.8)
    const pitch = Math.PI * 2.54; // 10 DP circular pitch (7.98)
    const root = 5.72; // whole depth (addendum 2.54 + dedendum 3.18)
    const flank = 2.08; // 20° flank run
    const tip = 2.14;
    const gap = pitch - 2 * flank - tip;
    const uEnd = (TEETH_END - rackRear) / C5;
    const pts: Corner[] = [pt(0, 0, 3)];
    let u = 5;
    pts.push(pt(u, 0));
    while (u + pitch <= uEnd) {
      pts.push(pt(u + flank, root), pt(u + flank + gap, root), pt(u + 2 * flank + gap, 0), pt(u + pitch, 0));
      u += pitch;
    }
    pts.push(
      [NOTCH[0], tipY(NOTCH[0]), 14],
      [NOTCH[0], NOTCH[1], 4],
      [HEAD_X1, NOTCH[1], 4],
      [HEAD_X1, headY(HEAD_X1), 6],
      [HEAD_X0, headY(HEAD_X0), 7],
      [HEAD_X0, topY(HEAD_X0), 9],
      pt(0, H, 4),
    );
    return toM(rounded(pts));
  };
  const rackHoles = (): P2[][] => {
    const holes: P2[][] = [stadium([slotRear, slotY(slotRear)], [SLOT_FRONT, slotY(SLOT_FRONT)], 6.3), hole(MOTOR_BORE, 17.7, 28), hole(ROLLER, 14.3, 20)];
    for (const a of [25, 145, 205, 325]) {
      const q = (a * Math.PI) / 180;
      holes.push(hole([MOTOR_BORE[0] + Math.cos(q) * 25.4, MOTOR_BORE[1] + Math.sin(q) * 25.4], 2.4, 10));
    }
    for (const h of HEAD_HOLES) holes.push(hole(h, 2.5, 10));
    return holes;
  };
  /** Scoop plate (deployed): long leg from the rear mount to the low bar, short leg up to the high bar. */
  const scoopOutline = (): P2[] => {
    const A = SCOOP_REAR;
    const B = LOW_BAR;
    const Cc = HIGH_BAR;
    const h = SCOOP_HW;
    const unit = (p: P2, q: P2): P2 => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    };
    const d1 = unit(A, B);
    const n1: P2 = [-d1[1], d1[0]];
    const d2 = unit(B, Cc);
    const n2: P2 = [-d2[1], d2[0]];
    const ang = (v: P2) => Math.atan2(v[1], v[0]);
    const arc = (c: P2, a0: number, a1: number, k = 8): Corner[] => {
      while (a1 < a0) a1 += 2 * Math.PI;
      return Array.from({ length: k + 1 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / k;
        return [c[0] + Math.cos(a) * h, c[1] + Math.sin(a) * h, 0] as Corner;
      });
    };
    // Inner corner: the long leg's top edge meets the short leg's inner edge (filleted).
    const p: P2 = [A[0] + n1[0] * h, A[1] + n1[1] * h];
    const q: P2 = [B[0] + n2[0] * h, B[1] + n2[1] * h];
    const cross = d1[0] * d2[1] - d1[1] * d2[0];
    const t = ((q[0] - p[0]) * d2[1] - (q[1] - p[1]) * d2[0]) / cross;
    const inner: Corner = [p[0] + d1[0] * t, p[1] + d1[1] * t, 14];
    return toM(
      rounded([
        ...arc(A, ang(n1), ang(n1) + Math.PI),
        ...arc(B, ang([-n1[0], -n1[1]]), ang([-n2[0], -n2[1]]), 6),
        ...arc(Cc, ang([-n2[0], -n2[1]]), ang([-n2[0], -n2[1]]) + Math.PI),
        inner,
      ]),
    );
  };
  /** Fixed gearbox plate on the frame rail: holds the pinion and the guide pin. */
  const gearboxOutline = (): P2[] => {
    const x0 = 62 + fwd;
    const x1 = 176 + fwd;
    const rail = 69.85;
    return toM(
      rounded([
        [x0, rail, 2],
        [x1, rail, 2],
        [x1, slotY(x1) + 20, 8],
        [x0, slotY(x0) + 20, 8],
      ]),
    );
  };

  // ---- Model ---------------------------------------------------------------------------------
  const build = (m: RobotModel, index: number) => {
    const wrap = new THREE.Group();
    if (side < 0) wrap.rotation.y = Math.PI;
    m.root.add(wrap);
    // Drawing frame placed so the drawing's bumper face lands on this robot's.
    const R = new THREE.Group();
    R.position.x = MM(dx);
    wrap.add(R);
    const look = fit.look ?? {};
    const rackMat = M.plastic(look.rack ?? 0x16181c, 0.3); // black polycarbonate racks
    const scoopMat = M.anodized(look.scoop ?? 0x4a4f57);
    const darkAl = M.anodized(0x2b2e33);
    const gearboxMat = M.anodized(look.gearbox ?? 0x17a9b8);
    const hubMat = M.plastic(0x15171a, 0.6); // 3D printed
    const steel = M.anodized(0x9aa1a9);
    const clearPc = new THREE.MeshPhysicalMaterial({ color: 0xe6eef5, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });

    // Everything that slides, built in the deployed position and shifted back along the rack.
    const slide = new THREE.Group();
    R.add(slide);

    const rack = plate(rackOutline(), rackHoles(), MM(RACK_PLATE), rackMat, 0.0006);
    const scoop = plate(scoopOutline(), SCOOP_HOLES.map((h) => hole(h, 2.4, 10)), MM(SCOOP_T), scoopMat, 0.0008);
    // The scoop (plates + bars) swings on its pivot; its parts are built in the drawn pose.
    const scoopArm = new THREE.Group();
    scoopArm.position.set(MM(PIVOT[0]), MM(PIVOT[1]), 0);
    slide.add(scoopArm);
    const scoopParts = new THREE.Group();
    scoopParts.position.set(-MM(PIVOT[0]), -MM(PIVOT[1]), 0);
    scoopArm.add(scoopParts);
    for (const s of [1, -1]) {
      // Doubled racks (two 1/4" plates, a hair apart).
      for (const dz of [-(STACK - RACK_PLATE / 2), STACK - RACK_PLATE / 2]) {
        const p = rack.clone();
        p.position.z = s * MM(rackZ + dz);
        slide.add(p);
      }
      const sp = scoop.clone();
      sp.position.z = s * MM(scoopZ);
      scoopParts.add(sp);
      // Pivot bolt through the scoop and both racks (the rear hole does not meet the rack arm).
      const z0 = rackZ - STACK - 1.5;
      const z1 = scoopZ + SCOOP_T / 2 + 1.5;
      const b = zCylinder(MM(2.4), MM(z1 - z0), steel, 6);
      b.position.set(MM(PIVOT[0]), MM(PIVOT[1]), s * MM((z0 + z1) / 2));
      slide.add(b);
      for (const z of [z0, z1]) {
        const head = zCylinder(MM(4.2), MM(2.5), steel, 6);
        head.position.set(MM(PIVOT[0]), MM(PIVOT[1]), s * MM(z));
        slide.add(head);
      }
      // Roller drive: Kraken X60 inside the head, belt down to the roller on the outside.
      const k = motor(IN(1.18), IN(2.6));
      k.rotation.x = -s * (Math.PI / 2);
      k.position.set(MM(MOTOR_BORE[0]), MM(MOTOR_BORE[1]), s * MM(rackZ - STACK));
      slide.add(k);
      // Motor pulley (with a hub spoke so its spin shows); turned over so it runs the same way as
      // the roller.
      const mp = new THREE.Group();
      mp.add(zCylinder(MM(9), MM(9), darkAl, 16), zCylinder(MM(3), MM(14), M.alu(), 6));
      const key = new THREE.Mesh(new THREE.BoxGeometry(MM(14), MM(2.2), MM(9.6)), M.plastic(0x15171a, 0.5));
      mp.add(key);
      mp.position.set(MM(MOTOR_BORE[0]), MM(MOTOR_BORE[1]), s * MM(outZ));
      mp.rotation.y = Math.PI;
      slide.add(mp);
      m.addRoller('intake', mp);
      const bl = belt(MOTOR_BORE, 9, ROLLER, 14, 1.6, 8, M.rubber());
      bl.position.z = s * MM(outZ);
      slide.add(bl);
      // Flanged bearings for the roller's stub axle in the head (inner face).
      const brg = zCylinder(MM(15.5), MM(1.5), M.alu(), 18);
      brg.position.set(MM(ROLLER[0]), MM(ROLLER[1]), s * MM(rackZ - STACK - 0.75));
      slide.add(brg);
    }

    // Low and high bars between the scoop plates (bolt heads outside).
    for (const c of [LOW_BAR, HIGH_BAR]) {
      const bar = zCylinder(MM(BAR_R), MM(2 * scoopZ + SCOOP_T), M.alu(), 14);
      bar.position.set(MM(c[0]), MM(c[1]), 0);
      scoopParts.add(bar);
      for (const s of [1, -1]) {
        const cap = zCylinder(MM(5.2), MM(2.5), steel, 6);
        cap.position.set(MM(c[0]), MM(c[1]), s * MM(scoopZ + SCOOP_T / 2 + 1.25));
        scoopParts.add(cap);
      }
    }

    // Roller: clear 1/8" wall polycarbonate tube on 3D printed stub-axle hubs (the hub spokes show
    // it spinning), hex stubs through the scoop plates and racks, driven pulley outside. It sits on
    // top of the FUEL and pulls it back under itself, so it turns the other way from an
    // over-the-bumper roller: the group is turned over (rotation.y = π) to reverse the shared spin.
    const roller = new THREE.Group();
    roller.position.set(MM(ROLLER[0]), MM(ROLLER[1]), 0);
    roller.rotation.y = Math.PI;
    roller.add(zCylinder(MM(ROLLER_R), MM(2 * rollerHalf), clearPc, 28));
    const hubHoles = [0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * Math.PI * 2;
      return hole([Math.cos(a) * 14, Math.sin(a) * 14], 6, 10);
    });
    const hub = plate(circle(0, 0, MM(ROLLER_R - 3.3), 24).reverse(), hubHoles, MM(22), hubMat, 0.0008);
    for (const s of [1, -1]) {
      const hb = hub.clone();
      hb.position.z = s * MM(rollerHalf - 11);
      roller.add(hb);
      const stub = zCylinder(MM(6.35), MM(outZ + 6 - (rollerHalf - 12)), M.alu(), 6);
      stub.position.z = s * MM((rollerHalf - 12 + outZ + 6) / 2);
      roller.add(stub);
      const pul = new THREE.Group();
      pul.add(zCylinder(MM(14), MM(8), darkAl, 20));
      for (const f of [-4.6, 4.6]) {
        const fl = zCylinder(MM(16.5), MM(1.2), darkAl, 20);
        fl.position.z = MM(f);
        pul.add(fl);
      }
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(MM(22), MM(3), MM(10.5)), M.alu());
      pul.add(spoke);
      pul.position.z = s * MM(outZ);
      roller.add(pul);
    }
    slide.add(roller);
    m.addRoller('intake', roller);

    // ---- Fixed on the frame: one rack drive per side (Kraken X44 at a 10T pinion + guide pin) -
    const pinionY = tipY(pinionX) + 2.54 / C5 - 12.7 / C5; // pitch circle on the rack's pitch line
    const pinY = slotY(pinX);
    const win = (a: number, b: number) =>
      toM(
        rounded([
          [a + fwd, 88, 6],
          [b + fwd, 88, 6],
          [b + fwd, 150, 6],
          [a + fwd, 150, 6],
        ]),
      ).reverse();
    const gb = plate(gearboxOutline(), [hole([pinionX, pinionY], 7.2, 12), hole([pinX, pinY], 3.2, 10), win(78, 110), win(132, 158)], MM(GEAR_PLATE), gearboxMat, 0.0007);
    const pinionGeo = plate(gear(10, 12.7, 2.54, 3.18), [hole([0, 0], 6.35, 6)], MM(2 * STACK + 1.2), steel, 0.0005);
    const pinions: THREE.Object3D[] = [];
    for (const s of [1, -1]) {
      for (const z of [gearZIn, gearZOut]) {
        const p = gb.clone();
        p.position.z = s * MM(z);
        R.add(p);
      }
      const pin = pinionGeo.clone();
      pin.position.set(MM(pinionX), MM(pinionY), s * MM(rackZ));
      R.add(pin);
      pinions.push(pin);
      // Pinion shaft, guide pin (bearing in the slot) and standoffs tying the two plates together.
      const span = gearZOut - gearZIn + GEAR_PLATE + 4;
      const zc = s * MM((gearZIn + gearZOut) / 2);
      const shaft = zCylinder(MM(6.35), MM(span), M.alu(), 6);
      shaft.position.set(MM(pinionX), MM(pinionY), zc);
      R.add(shaft);
      const guide = zCylinder(MM(6.2), MM(2 * STACK), steel, 16);
      guide.position.set(MM(pinX), MM(pinY), s * MM(rackZ));
      R.add(guide);
      const bolt = zCylinder(MM(3), MM(span + 2), steel, 8);
      bolt.position.set(MM(pinX), MM(pinY), zc);
      R.add(bolt);
      for (const [x, y] of [
        [70, 80],
        [168, 80],
        [70, 160],
      ] as P2[]) {
        const so = zCylinder(MM(4.8), MM(span - 4), M.alu(), 6);
        so.position.set(MM(x + fwd), MM(y), zc);
        R.add(so);
      }
      for (const z of [gearZIn - GEAR_PLATE / 2 - 1, gearZOut + GEAR_PLATE / 2 + 1]) {
        const b = zCylinder(MM(11), MM(2), M.alu(), 16);
        b.position.set(MM(pinionX), MM(pinionY), s * MM(z));
        R.add(b);
      }
      // Kraken X44 on a single-stage gearbox, inboard, on the pinion shaft.
      const box = zCylinder(MM(22), MM(26), M.anodized(0x2b2e33), 20);
      box.position.set(MM(pinionX), MM(pinionY), s * MM(gearZIn - GEAR_PLATE / 2 - 13));
      R.add(box);
      const x44 = motor(IN(1.18), IN(1.9));
      x44.rotation.x = -s * (Math.PI / 2);
      x44.position.set(MM(pinionX), MM(pinionY), s * MM(gearZIn - GEAR_PLATE / 2 - 26));
      R.add(x44);
    }

    const pose = (u: number) => {
      const back = 1 - u;
      slide.position.set(MM(shift[0] * back), MM(shift[1] * back), 0);
      // The scoop rests on the bumper: on top, then dropped against the face (front end down).
      scoopArm.rotation.z = -scoopFall(u);
      // The pinion turns with the rack (pitch radius 12.7 mm).
      for (const p of pinions) p.rotation.z = (-stroke * u) / 12.7;
    };
    m.addDriver(`intake${index}`, pose);
    pose(0);
    return { slide, wrap };
  };

  return {
    spec,
    fit: { face: fit.face, bumperTop, rackZ, stroke, side, deployTime: spec.deployTime },
    dx,
    shift,
    rackTop: MM(topY(rackRear) + shift[1]),
    rackInner: MM(rackZ - STACK),
    rackRear: MM(rackRear + shift[0] + dx),
    scoopFall,
    scoopPt,
    build,
  };
}

/** The usual fit for a robot with the season's standard bumper (face = frame edge + thickness). */
export function standardFit(halfLength: number, halfWidth: number, bumperT: number, bumperTop: number, rest: Partial<HightideFit> = {}): HightideFit {
  // 4414's racks sit 31.4 mm inside its frame side (406.4 → 375).
  return { face: (halfLength + bumperT) * 1000, bumperTop: bumperTop * 1000, rackZ: halfWidth * 1000 - 31.4, ...rest };
}

/**
 * Keeps a lattice hopper's FUEL clear of the racks: a ball whose bottom is below the rack tops may
 * not reach past the racks' inner faces (the racks are the hopper's lower side guides, as on 4414).
 * Rotor rings are kept inside the racks.
 */
export function insideRacks(bins: Bin[], intakes: HightideIntake[]): Bin[] {
  const halfW = Math.min(...intakes.map((t) => t.rackInner)) - 0.002;
  const below = Math.max(...intakes.map((t) => t.rackTop));
  return bins.map((b) => (b.kind === 'ring' ? { ...b, r1: Math.min(b.r1, halfW - Math.abs(b.z)) } : { ...b, keepOut: { halfW, below } }));
}

/**
 * Lattice bin that rides out with the slide (an extending hopper section): deployed from `back`
 * (drawing-frame x, mm) to just inside the front wall at FRONT_X, floor and top in mm (deployed),
 * |z| ≤ halfW (m). Returned in its stowed position with the ride offset, in the robot frame.
 */
export function rideBin(ht: HightideIntake, index: number, back: number, floor: number, top: number, halfW: number): BoxBin {
  const s = ht.fit.side;
  const [sx, sy] = ht.shift;
  const x0 = MM(back + ht.dx + sx);
  const x1 = MM(FRONT_X - 6 + ht.dx + sx);
  return {
    kind: 'box',
    x0: s > 0 ? x0 : -x1,
    x1: s > 0 ? x1 : -x0,
    z0: -halfW,
    z1: halfW,
    floor0: MM(floor + sy),
    floor1: MM(floor + sy),
    top: MM(top + sy),
    ride: { key: `intake${index}`, dx: -s * MM(sx), dy: -MM(sy) },
  };
}

/**
 * Physical-hopper obstacles for a fitted HighTide intake: the roller's Kraken X60s inside the heads
 * (Ø 60 mm, 66 mm long, inboard of the racks) and the roller itself, as boxes that slide with it.
 * Coordinates: stowed pose + ride (dx, dy) · deploy, as PileSpec.blocks (mirrored to the back for side −1).
 */
export function hightideBlocks(ht: HightideIntake, index = 0) {
  const [sx, sy] = ht.shift;
  const ride = { key: `intake${index}`, dx: -MM(sx), dy: -MM(sy) };
  const at = (x: number, y: number): P2 => [MM(x + ht.dx + sx), MM(y + sy)];
  const zIn = MM(ht.fit.rackZ - STACK);
  const [mx, my] = at(MOTOR_BORE[0], MOTOR_BORE[1]);
  const mr = 0.03;
  const blocks = [1, -1].map((s) => ({ x0: mx - mr, x1: mx + mr, y0: my - mr, y1: my + mr, z0: s > 0 ? zIn - 0.066 : -zIn, z1: s > 0 ? zIn : -zIn + 0.066, ride }));
  const [rx, ry] = at(ROLLER[0], ROLLER[1]);
  const rr = MM(ROLLER_R) * 0.85;
  blocks.push({ x0: rx - rr, x1: rx + rr, y0: ry - rr, y1: ry + rr, z0: -zIn, z1: zIn, ride });
  // A back-facing intake (side −1): the same boxes mirrored to the back (x → −x, sliding backward).
  if (ht.fit.side < 0) return blocks.map((b) => ({ ...b, x0: -b.x1, x1: -b.x0, ride: { ...b.ride, dx: -b.ride.dx } }));
  return blocks;
}
