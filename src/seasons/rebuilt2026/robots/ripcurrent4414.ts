import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumperRing, circle, M, motor, plate, zCylinder, type P2 } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { IntakeSpec } from '../../../robot/mech/intake';
import type { Alliance } from '../../types';
import type { RebuiltMech } from '../mechanisms';
import { def2026, IN, linear, modeledOn } from './common';

/*
 * Team 4414 HighTide, 2026 "RIPCURRENT" (Championship winner). REBUILD IN PROGRESS, one subsystem
 * at a time from the team CAD: so far only the DRIVETRAIN and the INTAKE (owner's request).
 * Sources: the owner's side-view drawing measured from the team CAD (dimensions below, mm) and
 * the technical binder's "Intake." page (2026.team4414.com). See docs/ROBOT_REFERENCES.md.
 *
 *   Drivetrain: 25" (along the intake) x 32" frame, chamfered rear corners, WCP X2-based swerve.
 *   Structural bumper: 1" backing from the frame edge (317.5 mm) to 342 mm, fabric face at
 *   438 mm, top 156 mm, bottom 41 mm (CAD drawing).
 *   Intake (binder + CAD): per side, two 1/4" polycarbonate 10DP racks laminated together (they
 *   act as leaf springs), driven by one Kraken X44 per side at a 10T pinion. The racks are tilted
 *   5° nose-down (stroke 306.1 mm) and carry the head with the roller drive (2x Kraken X60). A
 *   1/4" L-shaped scoop plate per side holds the low bar and the high bar. The racks run
 *   through fixed gearbox plates on the frame rails (pinion below the teeth, a guide pin in the
 *   rack's slot), so the slide is always held.
 *   The scoop hangs on its front mount hole (the only one that lines up with the rack arm) and
 *   drops until it rests on the bumper (owner): on top of it while the slide is in, then over
 *   the front edge and down against the face when the slide is out. There its bars sit low
 *   under the back of the roller and push FUEL up into it. Coming in, the face lifts it back up.
 * Assumed (not in the drawing): rack length behind the teeth, pinion / guide-pin positions, what
 * holds the scoop against the face past hanging straight down (a spring or the binder's
 * latches), the roller drive belt on the outside of the head, roller hub details, colors.
 */
const MM = (v: number) => v / 1000;
const DEG5 = (5 * Math.PI) / 180;
const T5 = Math.tan(DEG5);
const C5 = Math.cos(DEG5);
const S5 = Math.sin(DEG5);

// ---- Measured from the CAD drawing (mm, robot frame, intake fully out; x toward the intake) --
const FRAME_HL = 317.5; // 25" frame along the intake axis
const FRAME_HW = 406.4; // 32" across
const BACKING_T = 342 - FRAME_HL; // structural bumper backing
const FOAM_T = 438 - 342; // bumper face at 438
const BUMPER_TOP = 156;
const BUMPER_BOTTOM = 41;
const STROKE = 306.1; // along the rack
/** Stowed = deployed + SHIFT (the slide comes in along the 5° rack: back and up). */
const SHIFT: P2 = [-STROKE * C5, STROKE * S5];
const ROLLER: P2 = [588, 175];
const ROLLER_R = 28.6;
const LOW_BAR: P2 = [620.6, 148.5];
const HIGH_BAR: P2 = [637.2, 189.7];
const BAR_R = 6.35; // 1/2" bars
/** Scoop plate: 17.5 mm wide L with full-round ends, rear end on the rear mount hole. */
const SCOOP_REAR: P2 = [501, 169.5];
const SCOOP_HW = 8.75;
const SCOOP_HOLES: P2[] = [
  [502, 170.1],
  [514.4, 167.3],
];
// Rack-arm edges. All are parallel to the 5° slide, so they stay put in space while it moves.
const tipY = (x: number) => 156.2 + (500 - x) * T5; // tooth tips = bottom edge of the arm
const topY = (x: number) => 258.4 + (500 - x) * T5; // top of the rack strip
const headY = (x: number) => 279.9 + (530 - x) * T5; // top of the head
const slotY = (x: number) => 208.1 + (484.8 - x) * T5; // guide slot centerline (12.6 wide)
const TEETH_END = 459.5;
const HEAD_X0 = 514; // step up from the strip to the head
const HEAD_X1 = 643.5; // front edge of the head
const NOTCH: P2 = [617, 203]; // clearance cut for the scoop's short leg and the high bar
const MOTOR_BORE: P2 = [586.6, 238.1]; // Kraken X60 (bolt circle r 25.4)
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
// ---- Assumed: where the slide is held (must clear the stroke: teeth end at 459.5, slot at 485)
const RACK_REAR = 80; // rear end of the racks when deployed (stowed: -225)
const PINION_X = 121; // 10T 10DP pinion under the racks
const PIN_X = 160; // guide pin riding in the slot
const SLOT_REAR = 140;
const SLOT_FRONT = 479;
const RACK_Z = 375; // center of each side's rack pair (two 1/4" plates, 0.3 mm apart)
const RACK_PLATE = 6.35;
const STACK = RACK_PLATE + 0.15; // half the doubled rack's thickness
const SCOOP_T = 6.35;
// Scoop plate bolted to the racks' OUTER face: its bars cross the rack plane through the notch
// (high bar) and under the rounded corner (low bar), which is what those cut-outs are for.
const SCOOP_Z = RACK_Z + STACK + 0.2 + SCOOP_T / 2;
const GEAR_PLATE = 4.76;
const GEAR_Z_IN = RACK_Z - STACK - 1.5 - GEAR_PLATE / 2;
const GEAR_Z_OUT = RACK_Z + STACK + 1.5 + GEAR_PLATE / 2;
const ROLLER_HALF = RACK_Z - STACK - 3; // roller ends just inside the racks
const OUT_Z = SCOOP_Z + SCOOP_T / 2 + 5; // roller drive belt, outside the scoop

// ---- The scoop swings on its pivot and rests on the bumper ----------------------------------
/** Pivot: the scoop's front mount hole, the only one that lines up with the rack arm. */
const PIVOT: P2 = SCOOP_HOLES[1];
/** Folded-up limit: the low bar meets the rack arm's rounded corner (≈ 0.9° past the drawing). */
const SCOOP_UP = -0.0153;
const SCOOP_DOWN = (130 * Math.PI) / 180;
const FACE = FRAME_HL + BACKING_T + FOAM_T;

const rotAbout = (p: P2, c: P2, a: number): P2 => {
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return [c[0] + dx * ca - dy * sa, c[1] + dx * sa + dy * ca];
};
/** A scoop point (drawn pose, deployed, mm) with the scoop fallen by `fall` (rad, front end down) and the slide at u. */
const scoopPt = (p: P2, fall: number, u: number): P2 => {
  const q = rotAbout(p, PIVOT, -fall);
  return [q[0] + SHIFT[0] * (1 - u), q[1] + SHIFT[1] * (1 - u)];
};
/** Do the scoop plates (capsules rear→low bar→high bar) dig into the bumper (x ≤ face, y ≤ top)? */
function scoopHitsBumper(fall: number, u: number) {
  const [a, b, c] = [SCOOP_REAR, LOW_BAR, HIGH_BAR].map((p) => scoopPt(p, fall, u));
  const out = (x: number, y: number) => Math.hypot(Math.max(0, x - FACE), Math.max(0, y - BUMPER_TOP));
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
}
/** Where the scoop comes to rest at slide position u: dropping from folded up until it touches the bumper. */
function restFall(u: number) {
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
}
const FALL_N = 120;
let fallTable: number[] | null = null;
/** Scoop fall angle (rad, front end down) at slide position u (tabulated once, interpolated). */
export function scoopFall(u: number) {
  fallTable ??= Array.from({ length: FALL_N + 1 }, (_, i) => restFall(i / FALL_N));
  const x = Math.max(0, Math.min(1, u)) * FALL_N;
  const i = Math.min(FALL_N - 1, Math.floor(x));
  return fallTable[i] + (fallTable[i + 1] - fallTable[i]) * (x - i);
}

const L = MM(2 * FRAME_HL);
const W = MM(2 * FRAME_HW);
const CHAMFER = IN(3.4);
const TEAL = 0x17a9b8;
const COLORS = { primary: TEAL, accent: 0x111214, frame: 0x111214 };
const FRONT_INSET = IN(2.625);
const REAR_INSET = IN(3.6); // rear modules sit inside the chamfered corners
const drivetrain = swerveConfig(L, W, {
  driveRatio: 7.67,
  modules: [
    { x: L / 2 - FRONT_INSET, y: W / 2 - FRONT_INSET },
    { x: L / 2 - FRONT_INSET, y: -W / 2 + FRONT_INSET },
    { x: -L / 2 + REAR_INSET, y: W / 2 - REAR_INSET },
    { x: -L / 2 + REAR_INSET, y: -W / 2 + REAR_INSET },
  ],
});

const m2 = (p: P2): P2 => [MM(p[0]), MM(p[1])];
const ROLLER_DEPLOYED = m2(ROLLER);
const ROLLER_STOWED = m2([ROLLER[0] + SHIFT[0], ROLLER[1] + SHIFT[1]]);

const INTAKE: IntakeSpec = {
  side: 1,
  motion: linear(ROLLER_STOWED, ROLLER_DEPLOYED),
  width: MM(2 * ROLLER_HALF),
  rollerR: MM(ROLLER_R),
  deployTime: 0.6,
  speed: 3.5,
  // Where captured FUEL would go once the hopper is rebuilt (unused while capacity is 0).
  entry: [
    [-0.08, 0.06],
    [-0.2, 0.1],
  ],
  holdTime: 0.5,
  // The scoop's bars push FUEL (with the scoop resting against the bumper, up into the roller).
  // The roller is not a pusher: it spins and pulls FUEL under itself.
  bars: (u) => {
    const fall = scoopFall(u);
    return [LOW_BAR, HIGH_BAR].map((b) => ({ at: m2(scoopPt(b, fall, u)), r: MM(BAR_R) }));
  },
};

const mech: RebuiltMech = {
  intakes: [INTAKE],
  // No hopper, feeder or shooter yet: the robot is being rebuilt one subsystem at a time.
  hopper: { bins: [], feed: [0, 0.1, 0], capacity: 0, flow: 1 },
  feeder: { lanes: 0, laneSpacing: 0, bps: 0 },
  climb: 0,
  climbTime: 1,
};

// ---------------------------------------------------------------------------------------------
// Outline helpers (mm)

type Corner = [number, number, number];

/** Polygon with filleted corners [x, y, r] (r = 0: sharp); convex and concave corners alike. */
function rounded(corners: Corner[], seg = 4): P2[] {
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

const toM = (pts: P2[]): P2[] => pts.map(([x, y]) => [MM(x), MM(y)]);
const hole = (c: P2, r: number, n = 12) => circle(MM(c[0]), MM(c[1]), MM(r), n);

/** Stadium hole (clockwise) from a to b with radius r (mm in, meters out). */
function stadium(a: P2, b: P2, r: number): P2[] {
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
function belt(a: P2, ra: number, b: P2, rb: number, t: number, width: number, mat: THREE.Material): THREE.Mesh {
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
function gear(n: number, rp: number, add: number, ded: number): P2[] {
  const pts: P2[] = [];
  const pol = (r: number, a: number): P2 => [Math.cos(a) * r, Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const s = (2 * Math.PI) / n;
    pts.push(pol(rp - ded, a), pol(rp - ded, a + s * 0.16), pol(rp + add, a + s * 0.34), pol(rp + add, a + s * 0.56), pol(rp - ded, a + s * 0.74));
  }
  return toM(pts);
}

/** Rack arm outline (deployed, mm): 10DP teeth along the bottom, slot, raised head with the notch. */
function rackOutline(): P2[] {
  // Local frame along the rack: origin at the rear end on the tip line, u forward, v up.
  const oy = tipY(RACK_REAR);
  const at = (u: number, v: number, r = 0): Corner => [RACK_REAR + u * C5 + v * S5, oy - u * S5 + v * C5, r];
  const H = (topY(0) - tipY(0)) * C5; // strip height across the rack (≈ 101.8)
  const pitch = Math.PI * 2.54; // 10 DP circular pitch (7.98)
  const root = 5.72; // whole depth (addendum 2.54 + dedendum 3.18)
  const flank = 2.08; // 20° flank run
  const tip = 2.14;
  const gap = pitch - 2 * flank - tip;
  const uEnd = (TEETH_END - RACK_REAR) / C5;
  const pts: Corner[] = [at(0, 0, 3)];
  let u = 5;
  pts.push(at(u, 0));
  while (u + pitch <= uEnd) {
    pts.push(at(u + flank, root), at(u + flank + gap, root), at(u + 2 * flank + gap, 0), at(u + pitch, 0));
    u += pitch;
  }
  pts.push(
    [NOTCH[0], tipY(NOTCH[0]), 14],
    [NOTCH[0], NOTCH[1], 4],
    [HEAD_X1, NOTCH[1], 4],
    [HEAD_X1, headY(HEAD_X1), 6],
    [HEAD_X0, headY(HEAD_X0), 7],
    [HEAD_X0, topY(HEAD_X0), 9],
    at(0, H, 4),
  );
  return toM(rounded(pts));
}

function rackHoles(): P2[][] {
  const holes: P2[][] = [stadium([SLOT_REAR, slotY(SLOT_REAR)], [SLOT_FRONT, slotY(SLOT_FRONT)], 6.3), hole(MOTOR_BORE, 17.7, 28), hole(ROLLER, 14.3, 20)];
  for (const a of [25, 145, 205, 325]) {
    const q = (a * Math.PI) / 180;
    holes.push(hole([MOTOR_BORE[0] + Math.cos(q) * 25.4, MOTOR_BORE[1] + Math.sin(q) * 25.4], 2.4, 10));
  }
  for (const h of HEAD_HOLES) holes.push(hole(h, 2.5, 10));
  return holes;
}

/** Scoop plate (deployed, mm): long leg from the rear mount to the low bar, short leg up to the high bar. */
function scoopOutline(): P2[] {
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
}

/** Fixed gearbox plate on the frame rail (mm): holds the pinion and the guide pin. */
function gearboxOutline(): P2[] {
  const x0 = 62;
  const x1 = 176;
  const rail = 69.85;
  return toM(
    rounded([
      [x0, rail, 2],
      [x1, rail, 2],
      [x1, slotY(x1) + 20, 8],
      [x0, slotY(x0) + 20, 8],
    ]),
  );
}

// ---------------------------------------------------------------------------------------------
// Model

function intakeModel(m: RobotModel) {
  const R = m.root;
  const rackMat = M.plastic(0x16181c, 0.3); // black polycarbonate racks
  const scoopMat = M.anodized(0x4a4f57);
  const darkAl = M.anodized(0x2b2e33);
  const gearboxMat = M.anodized(TEAL);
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
      p.position.z = s * MM(RACK_Z + dz);
      slide.add(p);
    }
    const sp = scoop.clone();
    sp.position.z = s * MM(SCOOP_Z);
    scoopParts.add(sp);
    // Pivot bolt through the scoop and both racks (the rear hole does not meet the rack arm).
    const z0 = RACK_Z - STACK - 1.5;
    const z1 = SCOOP_Z + SCOOP_T / 2 + 1.5;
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
    k.position.set(MM(MOTOR_BORE[0]), MM(MOTOR_BORE[1]), s * MM(RACK_Z - STACK));
    slide.add(k);
    // Motor pulley (with a hub spoke so its spin shows); turned over so it runs the same way as
    // the roller.
    const mp = new THREE.Group();
    mp.add(zCylinder(MM(9), MM(9), darkAl, 16), zCylinder(MM(3), MM(14), M.alu(), 6));
    const key = new THREE.Mesh(new THREE.BoxGeometry(MM(14), MM(2.2), MM(9.6)), M.plastic(0x15171a, 0.5));
    mp.add(key);
    mp.position.set(MM(MOTOR_BORE[0]), MM(MOTOR_BORE[1]), s * MM(OUT_Z));
    mp.rotation.y = Math.PI;
    slide.add(mp);
    m.addRoller('intake', mp);
    const bl = belt(MOTOR_BORE, 9, ROLLER, 14, 1.6, 8, M.rubber());
    bl.position.z = s * MM(OUT_Z);
    slide.add(bl);
    // Flanged bearings for the roller's stub axle in the head (inner face).
    const brg = zCylinder(MM(15.5), MM(1.5), M.alu(), 18);
    brg.position.set(MM(ROLLER[0]), MM(ROLLER[1]), s * MM(RACK_Z - STACK - 0.75));
    slide.add(brg);
  }

  // Low and high bars between the scoop plates (bolt heads outside).
  for (const c of [LOW_BAR, HIGH_BAR]) {
    const bar = zCylinder(MM(BAR_R), MM(2 * SCOOP_Z + SCOOP_T), M.alu(), 14);
    bar.position.set(MM(c[0]), MM(c[1]), 0);
    scoopParts.add(bar);
    for (const s of [1, -1]) {
      const cap = zCylinder(MM(5.2), MM(2.5), steel, 6);
      cap.position.set(MM(c[0]), MM(c[1]), s * MM(SCOOP_Z + SCOOP_T / 2 + 1.25));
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
  roller.add(zCylinder(MM(ROLLER_R), MM(2 * ROLLER_HALF), clearPc, 28));
  const hubHoles = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    return hole([Math.cos(a) * 14, Math.sin(a) * 14], 6, 10);
  });
  const hub = plate(circle(0, 0, MM(ROLLER_R - 3.3), 24).reverse(), hubHoles, MM(22), hubMat, 0.0008);
  for (const s of [1, -1]) {
    const hb = hub.clone();
    hb.position.z = s * MM(ROLLER_HALF - 11);
    roller.add(hb);
    const stub = zCylinder(MM(6.35), MM(OUT_Z + 6 - (ROLLER_HALF - 12)), M.alu(), 6);
    stub.position.z = s * MM((ROLLER_HALF - 12 + OUT_Z + 6) / 2);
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
    pul.position.z = s * MM(OUT_Z);
    roller.add(pul);
  }
  slide.add(roller);
  m.addRoller('intake', roller);

  // ---- Fixed on the frame: one rack drive per side (Kraken X44 at a 10T pinion + guide pin) --
  const pinionY = tipY(PINION_X) + 2.54 / C5 - 12.7 / C5; // pitch circle on the rack's pitch line
  const pinY = slotY(PIN_X);
  const gb = plate(gearboxOutline(), [hole([PINION_X, pinionY], 7.2, 12), hole([PIN_X, pinY], 3.2, 10), toM(rounded([[78, 88, 6], [110, 88, 6], [110, 150, 6], [78, 150, 6]])).reverse(), toM(rounded([[132, 88, 6], [158, 88, 6], [158, 150, 6], [132, 150, 6]])).reverse()], MM(GEAR_PLATE), gearboxMat, 0.0007);
  const pinionGeo = plate(gear(10, 12.7, 2.54, 3.18), [hole([0, 0], 6.35, 6)], MM(2 * STACK + 1.2), steel, 0.0005);
  const pinions: THREE.Object3D[] = [];
  for (const s of [1, -1]) {
    for (const z of [GEAR_Z_IN, GEAR_Z_OUT]) {
      const p = gb.clone();
      p.position.z = s * MM(z);
      R.add(p);
    }
    const pin = pinionGeo.clone();
    pin.position.set(MM(PINION_X), MM(pinionY), s * MM(RACK_Z));
    R.add(pin);
    pinions.push(pin);
    // Pinion shaft, guide pin (bearing in the slot) and standoffs tying the two plates together.
    const span = GEAR_Z_OUT - GEAR_Z_IN + GEAR_PLATE + 4;
    const zc = s * MM((GEAR_Z_IN + GEAR_Z_OUT) / 2);
    const shaft = zCylinder(MM(6.35), MM(span), M.alu(), 6);
    shaft.position.set(MM(PINION_X), MM(pinionY), zc);
    R.add(shaft);
    const guide = zCylinder(MM(6.2), MM(2 * STACK), steel, 16);
    guide.position.set(MM(PIN_X), MM(pinY), s * MM(RACK_Z));
    R.add(guide);
    const bolt = zCylinder(MM(3), MM(span + 2), steel, 8);
    bolt.position.set(MM(PIN_X), MM(pinY), zc);
    R.add(bolt);
    for (const [x, y] of [
      [70, 80],
      [168, 80],
      [70, 160],
    ] as P2[]) {
      const so = zCylinder(MM(4.8), MM(span - 4), M.alu(), 6);
      so.position.set(MM(x), MM(y), zc);
      R.add(so);
    }
    for (const z of [GEAR_Z_IN - GEAR_PLATE / 2 - 1, GEAR_Z_OUT + GEAR_PLATE / 2 + 1]) {
      const b = zCylinder(MM(11), MM(2), M.alu(), 16);
      b.position.set(MM(PINION_X), MM(pinionY), s * MM(z));
      R.add(b);
    }
    // Kraken X44 on a single-stage gearbox, inboard, on the pinion shaft.
    const box = zCylinder(MM(22), MM(26), M.anodized(0x2b2e33), 20);
    box.position.set(MM(PINION_X), MM(pinionY), s * MM(GEAR_Z_IN - GEAR_PLATE / 2 - 13));
    R.add(box);
    const x44 = motor(IN(1.18), IN(1.9));
    x44.rotation.x = -s * (Math.PI / 2);
    x44.position.set(MM(PINION_X), MM(pinionY), s * MM(GEAR_Z_IN - GEAR_PLATE / 2 - 26));
    R.add(x44);
  }

  const pose = (u: number) => {
    const back = 1 - u;
    slide.position.set(MM(SHIFT[0] * back), MM(SHIFT[1] * back), 0);
    // The scoop rests on the bumper: on top, then dropped against the face (front end down).
    scoopArm.rotation.z = -scoopFall(u);
    // The pinion turns with the rack (pitch radius 12.7 mm).
    for (const p of pinions) p.rotation.z = (-STROKE * u) / 12.7;
  };
  m.addDriver('intake0', pose);
  pose(0);
}

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0x1a1c20, cross: [-IN(2.2)], pan: 0x111214, chamferRear: CHAMFER });
  // Structural bumper: 1" backing all round, then the fabric bumper out to the face.
  const backing = bumperRing(L + 2 * MM(BACKING_T), W + 2 * MM(BACKING_T), MM(BACKING_T), MM(BUMPER_TOP - BUMPER_BOTTOM), MM(BUMPER_BOTTOM), 0x1b1d21, CHAMFER + MM(BACKING_T) * (2 - Math.SQRT2));
  backing.material = M.anodized(0x1b1d21);
  R.add(backing);
  bumpers(m, {
    length: L + 2 * MM(BACKING_T),
    width: W + 2 * MM(BACKING_T),
    thickness: MM(FOAM_T),
    bottom: MM(BUMPER_BOTTOM),
    top: MM(BUMPER_TOP),
    number: '4414',
    numbers: ['left', 'right', 'back'],
    chamferRear: CHAMFER + MM(BACKING_T) * (2 - Math.SQRT2),
  });
  swerveModules(m, drivetrain.modules, { style: 'x2', wheelR: drivetrain.wheelRadius, hub: TEAL, housing: 0x1e2228 });
  electronics(m, { deck, battery: [-MM(190), 0, Math.PI / 2], pdh: [MM(60), -MM(190)], rio: [MM(60), MM(190)], radio: [MM(150), 0], wire: TEAL });
  intakeModel(m);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const ripcurrent4414 = def2026({
  id: 'ripcurrent-4414',
  teamNumber: '4414',
  teamName: 'HighTide',
  robotName: 'RIPCURRENT',
  location: 'Ventura, CA',
  archetype: 'Rebuild in progress: drivetrain + intake',
  summary:
    'Being rebuilt from the team CAD one subsystem at a time: so far the swerve drivetrain and the rack-and-pinion scoop intake. Doubled polycarbonate racks slide the intake out 306 mm along a 5° path; the L-shaped scoop rides over the bumper, then drops down against it so its bars push FUEL up into the roller. No hopper or shooter yet.',
  inspiredBy: modeledOn('4414', 'RIPCURRENT'),
  mechanisms: [
    { name: 'Swerve (WCP X2-based)', description: '25" x 32", chamfered rear corners, structural bumpers' },
    { name: 'Rack-and-pinion intake', description: 'Doubled 1/4" polycarbonate 10DP racks, 1x Kraken X44 per side' },
    { name: 'Scoop', description: 'L plates with low and high bars; pivots and drops against the bumper to push FUEL into the roller' },
    { name: 'Roller', description: 'Clear polycarbonate roller, 2x Kraken X60' },
  ],
  ratings: { speed: 9, scoring: 1, auto: 1, endgame: 1, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  bumperThickness: MM(BACKING_T + FOAM_T),
  bumperBottom: MM(BUMPER_BOTTOM),
  bumperTop: MM(BUMPER_TOP),
  height: MM(325),
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
