import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumperRing, circle, M, motor, plate, zCylinder, type P2 } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { IntakeSpec } from '../../../robot/mech/intake';
import type { PileSpec } from '../../../robot/mech/pile';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import { arcBand, def2026, IN, linear, modeledOn, netAround, netTop, trussPlate } from './common';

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

// ---- Hopper: the structural bumper's backing rises into the hopper walls (binder "Bumpers.") ---
// Measured/stated: .090" bent aluminum structure in the backing plane (1" per side, i.e. hopper
// walls at the frame edge + backing), .125" polycarbonate side panels with .125" SRPP corner
// strips, .033" polycarbonate hopper panels, corner cutouts for the breaker/RSL/radio, 4 WCP bumper
// cones, 3D printed "stadium" funnels into the dye rotor. Front (intake side) open.
// Assumed (read off the render, no dimensions): wall top (kept trench-legal), rail/column sizes,
// truss pocket layout, rotor center/radius, stadium and floor-panel slopes.
const WALL_TOP = 555;
const RAIL_B = 216; // top of the bottom truss rail
const RAIL_T = 528; // bottom of the top rail
const POST = 20;
const SKIN = 2.29; // .090"
const PC_T = 3.18; // .125"
const SRPP_W = 62;
const HOPPER_FLOOR = 100;
// ---- Dye rotor, kicker tube, turret shooter (binder "Dye Rotor." / "Shooter." / "Turret." pages,
// simplified per the owner: the rotor spins FUEL to the center, a kicker tube carries it straight
// up into the turret). Assumed heights keep the stowed robot under the TRENCH (hood stowed).
const ROTOR_C: P2 = [0, 0]; // dye rotor center (x, z), assumed
const ROTOR_R = 250; // assumed
const TUBE_R = 98; // kicker tube (FUEL 75 + clearance)
const DECK_Y = 410; // turret bearing deck (bottom of the shooter housing)
const RING_Y = 540; // top turret ring: bottom face (owner's renders: the ring reaches the wall top)
const RING_OUT = 190;
const RING_IN = 140;
const WHEEL_Y = 470; // 3" copper flywheel center (stowed hood + frame stay under the TRENCH)
const WU = 60; // flywheel ahead of the turret axis, in the firing plane
const SHOOTER_W = 165; // between the hood side plates
const BALL_RR = 38.1 + 75; // ball center radius around the flywheel
const HOOD_R = BALL_RR + 75 - 19; // hood backing (0.75" compression)
const SECTOR_R = HOOD_R + 60;
const MOTOR_D = 62; // 1:1 gear centers (flywheel ↔ X44s)
const BEARING_R = 120; // shoulder-bolt bearing circle
const CAN_R = 108; // rotating kicker can
const CAN_Y0 = DECK_Y - 90;
const KICK_Y0 = HOPPER_FLOOR + 6; // kicker tube starts on the rotor disc
const TURRET_GEAR_R = 135;
const IDLER_R = 22;
const BIN_HZ = 362; // FUEL stays inside the racks (368)
// FUEL heaped under the net above the walls (binder: 100+ with the net; makes the robot too tall
// for the TRENCH while heaped). Assumed dome height.
const NET_HEAP = 220;
// Binder: 85+ under the TRENCH, 100+ with the net heaped. Owner: about 100 with the net over the whole
// robot. Deployed, 100 FUEL settle loosely under the net; stowed, the shell squeezes the foam (as the
// real robot does).
const CAPACITY = 100;
// Hood arcs (about the flywheel axis, lip at +y when the hood is at 0) and the outline the TRENCH
// check uses: the hood is the highest part while it shoots, so a raised hood makes the robot taller.
const HOOD_A0 = Math.PI / 2;
const HOOD_A1 = HOOD_A0 + 1.25;
const HOOD_LIP: P2 = [Math.cos(HOOD_A0 + 0.04) * (HOOD_R + 8), Math.sin(HOOD_A0 + 0.04) * (HOOD_R + 8)];
const HOOD_OUTLINE: P2[] = [
  ...band(HOOD_R, HOOD_R + 6, HOOD_A0, HOOD_A1), // hood backing
  ...band(HOOD_R - 4, HOOD_R + 44, HOOD_A0 - 0.14, HOOD_A1), // side plates (the highest part)
  ...band(SECTOR_R - 22, SECTOR_R, HOOD_A0 + 0.3, HOOD_A0 + 0.98, 30), // sector gear
  ...Array.from({ length: 8 }, (_, i): P2 => [HOOD_LIP[0] + 12.7 * Math.cos((i * Math.PI) / 4), HOOD_LIP[1] + 12.7 * Math.sin((i * Math.PI) / 4)]), // hood roller
];
/** Highest hood point (m above the carpet) at a launch angle: rotating (x, y) by a gives y' = x sin a + y cos a. */
function hoodTop(angle: number) {
  let top = -Infinity;
  for (const [x, y] of HOOD_OUTLINE) top = Math.max(top, x * Math.sin(angle) + y * Math.cos(angle));
  return MM(WHEEL_Y + top);
}
const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: ROTOR_C[0] / 1000, z: ROTOR_C[1] / 1000, home: Math.PI, min: -(200 * Math.PI) / 180, max: (200 * Math.PI) / 180, rate: 7 },
  wheel: [WU / 1000, WHEEL_Y / 1000],
  wheelR: IN(1.5),
  // Off the rotor at the bottom of the kicker tube, straight up it into the turret.
  feedIn: [[ROTOR_C[0] / 1000, (HOPPER_FLOOR + 80) / 1000, ROTOR_C[1] / 1000]],
  columnTop: (WHEEL_Y - 85) / 1000,
  // 20DP sector-gear hood (85.3:1, 1x X44); stows flat for the TRENCH.
  hood: { min: 0.84, max: 1.36, rate: 4, stow: 1.36 },
  hoodTop,
  maxSpeed: 12.5,
  spinUp: 0.45,
  range: 7.2,
};
// Extending shell on the slide (deployed pose, mm). Assumed: kept inside the hopper walls and the
// rear chamfers when stowed (rear end 80 → -225, front face 675 → 370), top 525 (552 stowed, under the TRENCH).
const SHELL_X0 = 80;
// Owner: the shell's front face is flush with the front edge of the intake's SRPP impact guards
// (their bent lip), and stowed its top is level with the top of the hopper wall's SRPP strip.
const GUARD_FRONT = HEAD_X1 + 30;
const SHELL_X1 = GUARD_FRONT + SKIN / 2 - PC_T / 2;
const SHELL_TOP = WALL_TOP - SHIFT[1];
const SHELL_FRONT_TOP = 450;
const SHELL_FRONT_BOTTOM = ROLLER[1] + ROLLER_R; // bottom edge level with the top of the roller (owner)
const SHELL_Z = 401; // outside the roller belt (≈ 397), inside the walls (406.4)
const GUARD_Z = 404.5;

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
  // Compression intake: the roller rides on top of the FUEL and squeezes it under itself; the
  // scoop then lifts it up behind the roller, over the bumper and into the shell / hopper.
  under: true,
  entry: [
    [MM(-78), MM(30)],
    [MM(-158), MM(90)],
    [MM(-288), MM(125)],
  ],
  // Owner: the slides stay out after the intake button is released; the driver brings them in (V / L3).
  stayOut: true,
  holdTime: 0.5,
  // The scoop's bars push FUEL (with the scoop resting against the bumper, up into the roller).
  // The roller is not a pusher: it spins and pulls FUEL under itself.
  bars: (u) => {
    const fall = scoopFall(u);
    return [LOW_BAR, HIGH_BAR].map((b) => ({ at: m2(scoopPt(b, fall, u)), r: MM(BAR_R) }));
  },
};

// Physical FUEL (owner: "actual physics inside the hopper"): loose balls settle on the hopper's own
// surfaces instead of sitting in a lattice. The deck is the hopper floor; the dye rotor disc is 6 mm
// above it and its fins pull FUEL toward the kicker inlet; the 3D printed stadium funnels (the big
// one at the back, two small ones in the front corners) slope down onto the rotor; the kicker tube
// and the turret housing are columns; the side walls are the hopper walls, the front wall is the
// extending shell (it rides with the intake), and the net is the ceiling.
const DEG = Math.PI / 180;
const PILE: PileSpec = {
  back: -MM(FRAME_HL),
  front: MM(SHELL_X1 - 8 + SHIFT[0]),
  frontRide: { key: 'intake0', dx: -MM(SHIFT[0]) },
  halfW: MM(BIN_HZ),
  deck: MM(HOPPER_FLOOR),
  top: MM(WALL_TOP + NET_HEAP),
  disc: { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r: MM(ROTOR_R - 8), y: MM(HOPPER_FLOOR + 6), pitch: 0.44 },
  ramps: [
    // Back funnel (the stadium3d shape in hopperModel): from the rotor rim up to the back wall.
    { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r0: MM(ROTOR_R - 8), y0: MM(HOPPER_FLOOR), r1: MM(FRAME_HL - 4), y1: MM(BUMPER_TOP + 30), a0: 138 * DEG, a1: 222 * DEG },
    // Front-corner funnels.
    { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r0: MM(ROTOR_R - 8), y0: MM(HOPPER_FLOOR), r1: MM(ROTOR_R + 52), y1: MM(HOPPER_FLOOR + 38), a0: 38 * DEG, a1: 72 * DEG },
    { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r0: MM(ROTOR_R - 8), y0: MM(HOPPER_FLOOR), r1: MM(ROTOR_R + 52), y1: MM(HOPPER_FLOOR + 38), a0: 288 * DEG, a1: 322 * DEG },
  ],
  // The hopper floor panels are sloped (binder; the angle is assumed): about 0.2 (11°) falling toward the
  // rotor, so FUEL in the corners rolls in instead of lying on a flat deck.
  floor: { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r0: MM(ROTOR_R - 8), slope: 0.2 },
  columns: [
    // Kicker tube (from the rotor up to the turret deck) and the turret housing above it.
    { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r: MM(TUBE_R), y0: MM(HOPPER_FLOOR + 6), y1: MM(DECK_Y) },
    { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r: MM(RING_OUT), y0: MM(DECK_Y), y1: MM(WALL_TOP) },
  ],
  inlet: { x: MM(ROTOR_C[0]), z: MM(ROTOR_C[1]), r: MM(TUBE_R) },
  // Preloaded FUEL starts low, beside the rotor's front rim, and settles onto the rotor and funnels
  // (not onto the turret housing's top, where nothing carries it to the kicker).
  spawn: [MM(200), MM(HOPPER_FLOOR + 200), 0],
  pack: 0.93,
};

const mech: RebuiltMech = {
  intakes: [INTAKE],
  hopper: {
    // Lattice bins are unused: the physical pile (PILE) is the hopper.
    bins: [],
    feed: [MM(ROTOR_C[0]), MM(HOPPER_FLOOR + 6), MM(ROTOR_C[1])],
    // Binder: 85+ under the TRENCH, 100+ with the net heaped over the BUMP.
    capacity: CAPACITY,
    flow: 2.0,
    pack: 0.93,
    pile: PILE,
  },
  feeder: { lanes: 1, laneSpacing: 0, bps: 14 },
  shooter: SHOOTER,
  rotor: { idle: -1.1, feed: 7 },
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

  // ---- Extending hopper shell (binder "Intake." page): rides on the slide ----------------------
  // Polycarbonate side panels outside the racks (inside the hopper walls), a front panel with a
  // top cutout (extra capacity, still under the TRENCH when stowed), SRPP rear strips and the
  // oversized bent aluminum impact guards on the heads. Sizes assumed from the render.
  const shellPc = new THREE.MeshPhysicalMaterial({ color: 0xd9d6cc, roughness: 0.2, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const srpp = srppMaterial();
  const sideOutline = toM(
    rounded([
      [SHELL_X0, topY(SHELL_X0) + 3, 4],
      [SHELL_X1, topY(SHELL_X1) + 3, 4],
      [SHELL_X1, SHELL_FRONT_TOP, 10],
      [SHELL_X1 - 90, SHELL_TOP, 40],
      [SHELL_X0, SHELL_TOP, 4],
    ]),
  );
  const sideHoles: P2[][] = [];
  for (let x = SHELL_X0 + 60; x < SHELL_X1 - 110; x += 42) sideHoles.push(hole([x, SHELL_TOP - 14], 2.6, 10));
  for (let x = SHELL_X0 + 60; x < SHELL_X1 - 10; x += 52) sideHoles.push(hole([x, topY(x) + 16], 2.6, 10));
  const sidePanel = plate(sideOutline, sideHoles, MM(PC_T), shellPc, 0);
  const guardOutline = toM(
    rounded([
      [HEAD_X0 - 14, 300, 6],
      [HEAD_X1 + 18, 300, 6],
      [GUARD_FRONT, 270, 8],
      [GUARD_FRONT, 178, 8],
      [610, 162, 10],
      [540, 162, 10],
      [HEAD_X0 - 14, 200, 6],
    ]),
  );
  const guardHoles = [hole(ROLLER, 16, 20), hole(MOTOR_BORE, 12, 16), ...[[540, 280], [600, 280], [650, 280], [660, 200], [560, 190], [520, 240]].map((h) => hole(h as P2, 3, 10))];
  const guard = plate(guardOutline, guardHoles, MM(SKIN), srpp, 0.0004);
  for (const s of [1, -1]) {
    const sp = sidePanel.clone();
    sp.position.z = s * MM(SHELL_Z);
    slide.add(sp);
    const strip = plate(toM(rounded([[SHELL_X0, topY(SHELL_X0) + 3, 0], [SHELL_X0 + 38, topY(SHELL_X0 + 38) + 3, 0], [SHELL_X0 + 38, SHELL_TOP, 0], [SHELL_X0, SHELL_TOP, 4]])), [], MM(PC_T), srpp, 0.0004);
    strip.position.z = s * MM(SHELL_Z + PC_T);
    slide.add(strip);
    const gd = guard.clone();
    gd.position.z = s * MM(GUARD_Z);
    slide.add(gd);
    // Bent-over front lip of the guard (what slides along the perimeter).
    const lip = new THREE.Mesh(new THREE.BoxGeometry(MM(SKIN), MM(92), MM(GUARD_Z - SHELL_Z + 6)), gearboxMat);
    lip.position.set(MM(GUARD_FRONT), MM(224), s * MM((GUARD_Z + SHELL_Z) / 2 - 3));
    slide.add(lip);
  }
  // Front panel across the shell, top cut out in the middle.
  const fw = SHELL_Z - PC_T / 2;
  const front = plate(
    toM(
      rounded([
        [-fw, SHELL_FRONT_BOTTOM, 4],
        [fw, SHELL_FRONT_BOTTOM, 4],
        [fw, SHELL_FRONT_TOP, 6],
        [fw - 90, SHELL_FRONT_TOP, 30],
        [fw - 150, SHELL_FRONT_TOP - 70, 40],
        [-fw + 150, SHELL_FRONT_TOP - 70, 40],
        [-fw + 90, SHELL_FRONT_TOP, 30],
        [-fw, SHELL_FRONT_TOP, 6],
      ]),
    ),
    [-300, -150, 0, 150, 300].map((z) => hole([z, SHELL_FRONT_BOTTOM + 14], 2.6, 10)),
    MM(PC_T),
    shellPc,
    0,
  );
  front.rotation.y = -Math.PI / 2;
  front.position.x = MM(SHELL_X1);
  slide.add(front);
  // Net across the top of the shell (domes up when FUEL heaps above the walls: 100+ over the BUMP).
  netTop(slide, MM(FRAME_HL + BACKING_T + 4), MM(SHELL_X1), -MM(SHELL_Z), MM(SHELL_Z), MM(SHELL_TOP + 2), IN(0.6), 0.045, m);
  // Bent aluminum angles tying the front panel to the side panels.
  for (const s of [1, -1]) {
    const ang = new THREE.Mesh(new THREE.BoxGeometry(MM(14), MM(SHELL_FRONT_TOP - SHELL_FRONT_BOTTOM), MM(SKIN)), gearboxMat);
    ang.position.set(MM(SHELL_X1 - 8), MM((SHELL_FRONT_TOP + SHELL_FRONT_BOTTOM) / 2), s * MM(SHELL_Z - PC_T));
    slide.add(ang);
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

// ---------------------------------------------------------------------------------------------
// Hopper: structural bumper walls (mm; wall-local u along the wall, y up, +z outward)

/** Shrink a triangle about its incenter by d (mm) and return it clockwise (a pocket). */
function pocket(a: P2, b: P2, c: P2, d: number): P2[] {
  const la = Math.hypot(b[0] - c[0], b[1] - c[1]);
  const lb = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const lc = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const per = la + lb + lc;
  const I: P2 = [(la * a[0] + lb * b[0] + lc * c[0]) / per, (la * a[1] + lb * b[1] + lc * c[1]) / per];
  const area2 = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  const r = Math.abs(area2) / per;
  const k = Math.max(0.05, (r - d) / r);
  const pts = [a, b, c].map(([x, y]): P2 => [I[0] + (x - I[0]) * k, I[1] + (y - I[1]) * k]);
  return toM(area2 > 0 ? pts.reverse() : pts);
}

/** Warren truss pockets across [a, b] between heights y0..y1. */
function warren(a: number, b: number, y0: number, y1: number, web: number): P2[][] {
  const n = Math.max(1, Math.round((b - a) / 56));
  const p = (b - a) / n;
  const out: P2[][] = [];
  for (let i = 0; i < n; i++) {
    const x = a + i * p;
    out.push(pocket([x, y0], [x + p, y0], [x + p / 2, y1], web / 2));
    if (i < n - 1) out.push(pocket([x + p / 2, y1], [x + p, y0], [x + 1.5 * p, y1], web / 2));
  }
  out.push(pocket([a, y1], [a, y0], [a + p / 2, y1], web / 2), pocket([b, y1], [b - p / 2, y1], [b, y0], web / 2));
  return out;
}

/** X-braced column (four triangle pockets per cell) centered on u, width w. */
function xColumn(u: number, w: number, y0: number, y1: number, web: number): P2[][] {
  const n = Math.max(1, Math.round((y1 - y0) / w));
  const h = (y1 - y0) / n;
  const out: P2[][] = [];
  const x0 = u - w / 2;
  const x1 = u + w / 2;
  for (let i = 0; i < n; i++) {
    const b = y0 + i * h;
    const t = b + h;
    const C: P2 = [u, (b + t) / 2];
    out.push(pocket([x0, b], [x1, b], C, web / 2), pocket([x1, b], [x1, t], C, web / 2), pocket([x1, t], [x0, t], C, web / 2), pocket([x0, t], [x0, b], C, web / 2));
  }
  return out;
}

let srppTex: THREE.CanvasTexture | null = null;
/** SRPP sheet: dark woven-look stripes (canvas texture; plain material outside a browser). */
function srppMaterial(): THREE.Material {
  if (!srppTex && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#3a3d42';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#232528';
    ctx.lineWidth = 5;
    for (let i = -64; i <= 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, 64);
      ctx.stroke();
    }
    srppTex = new THREE.CanvasTexture(c);
    srppTex.wrapS = srppTex.wrapT = THREE.RepeatWrapping;
    srppTex.repeat.set(1 / 0.03, 1 / 0.03);
    srppTex.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshStandardMaterial({ color: 0xffffff, map: srppTex, roughness: 0.55, metalness: 0.1 });
}

interface WallSpec {
  len: number;
  /** X-braced truss columns (u of their centers). */
  cols?: number[];
  /** SRPP corner strip at the start (0) or end (1) of the wall. */
  srpp?: 0 | 1;
  /** Corner cutout for the main breaker / RSL / radio (chamfer walls). */
  access?: boolean;
}

interface HopperMats {
  skin: THREE.Material;
  pc: THREE.Material;
  srpp: THREE.Material;
  rivet: THREE.Material;
}

/** One wall: bent .090" truss skin outside, polycarbonate panel inside, rivets, SRPP corner strip. */
function wall(spec: WallSpec, mats: HopperMats): THREE.Group {
  const g = new THREE.Group();
  const { len } = spec;
  const y0 = BUMPER_TOP;
  const zOut = BACKING_T / 2 - SKIN / 2;
  const zIn = -BACKING_T / 2 + PC_T / 2;
  const holes: P2[][] = [];
  const rivets: P2[] = [];
  const srA = spec.srpp === 0 ? SRPP_W : POST;
  const srB = spec.srpp === 1 ? len - SRPP_W : len - POST;
  let panelY0 = y0 + 4;
  if (spec.access) {
    // The corner is cut open low down for the breaker, RSL and radio; panel above the cut.
    const cut = 345;
    holes.push(toM(rounded([[srA, y0 + 14, 10], [srA, cut, 10], [srB, cut, 10], [srB, y0 + 14, 10]])));
    holes.push(toM(rounded([[srA, cut + 22, 8], [srA, RAIL_T, 8], [srB, RAIL_T, 8], [srB, cut + 22, 8]])));
    panelY0 = cut + 10;
    for (let u = srA / 2 + 4; u < len; u += Math.max(30, (len - srA) / 4)) rivets.push([u, cut + 11]);
  } else {
    // Windows between the columns, a Warren-truss rail under them.
    const COL_W = 74;
    const edges = [srA, ...(spec.cols ?? []).flatMap((c) => [c - COL_W / 2, c + COL_W / 2]), srB];
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i];
      const b = edges[i + 1];
      holes.push(toM(rounded([[a, RAIL_B, 8], [a, RAIL_T, 8], [b, RAIL_T, 8], [b, RAIL_B, 8]])));
      holes.push(...warren(a, b, y0 + 7, RAIL_B - 7, 7));
    }
    for (const c of spec.cols ?? []) {
      holes.push(...xColumn(c, COL_W - 10, RAIL_B + 6, RAIL_T - 6, 6));
      for (let y = RAIL_B + 14; y < RAIL_T; y += 38) rivets.push([c - COL_W / 2 + 6, y], [c + COL_W / 2 - 6, y]);
    }
  }
  const skin = plate(toM(rounded([[0, y0, 0], [len, y0, 0], [len, WALL_TOP, 4], [0, WALL_TOP, 4]])), holes, MM(SKIN), mats.skin, 0.0004);
  skin.position.z = MM(zOut);
  g.add(skin);
  // Top flange bent inward across the backing, and its rivet row.
  const fl = new THREE.Mesh(new THREE.BoxGeometry(MM(len), MM(SKIN), MM(BACKING_T)), mats.skin);
  fl.position.set(MM(len / 2), MM(WALL_TOP - SKIN / 2), 0);
  g.add(fl);
  const n = Math.max(2, Math.round(len / 34));
  for (let i = 0; i <= n; i++) rivets.push([8 + ((len - 16) * i) / n, WALL_TOP - 13]);
  // Polycarbonate side panel on the inside face (behind the windows).
  const pnl = plate(toM([[3, panelY0], [len - 3, panelY0], [len - 3, WALL_TOP - SKIN - 1], [3, WALL_TOP - SKIN - 1]]), [], MM(PC_T), mats.pc, 0);
  pnl.position.z = MM(zIn);
  g.add(pnl);
  // SRPP corner strip riveted over the skin, with rivet columns down both edges.
  if (spec.srpp !== undefined) {
    const u0 = spec.srpp === 0 ? 0 : len - SRPP_W;
    const sp = plate(toM(rounded([[u0, y0, 0], [u0 + SRPP_W, y0, 0], [u0 + SRPP_W, WALL_TOP, 4], [u0, WALL_TOP, 4]])), [], MM(PC_T), mats.srpp, 0.0004);
    sp.position.z = MM(BACKING_T / 2 + PC_T / 2);
    g.add(sp);
    for (let y = y0 + 12; y < WALL_TOP - 8; y += 30) rivets.push([u0 + 8, y], [u0 + SRPP_W - 8, y]);
  }
  // Rivets on the outside face (one merged mesh per wall).
  const zr = spec.srpp !== undefined ? BACKING_T / 2 + PC_T : BACKING_T / 2;
  const geos = rivets.map(([u, y]) => {
    const r = new THREE.CylinderGeometry(MM(2.4), MM(2.4), MM(1.6), 8);
    r.rotateX(Math.PI / 2);
    r.translate(MM(u), MM(y), MM(zr + 0.4));
    return r;
  });
  if (geos.length) g.add(new THREE.Mesh(mergeGeometries(geos), mats.rivet));
  return g;
}

/** Place a wall on the segment p→q (x, z in mm) with +z (outside) along the outward normal n. */
function placeWall(parent: THREE.Object3D, p: P2, q: P2, n: P2, spec: Omit<WallSpec, 'len'>, mats: HopperMats) {
  const d: P2 = [n[1], -n[0]];
  let [a, b] = [p, q];
  let s = spec;
  if ((b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1] < 0) {
    [a, b] = [b, a];
    // Mirror the start/end features to keep them on the same corner.
    s = { ...spec, srpp: spec.srpp === undefined ? undefined : spec.srpp === 0 ? 1 : 0 };
  }
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const w = wall({ ...s, len, cols: s.cols?.map((c) => (c < 0 ? len + c : c)) }, mats);
  w.position.set(MM(a[0]), 0, MM(a[1]));
  w.rotation.y = Math.atan2(n[0], n[1]);
  parent.add(w);
}

/** Faceted funnel ring sector (stadium): slopes from (r0, y0) up to (r1, y1) over angles a0..a1 (x/z plane). */
function stadium3d(r0: number, y0: number, r1: number, y1: number, a0: number, a1: number, n: number, mat: THREE.Material): THREE.Mesh {
  const pos: number[] = [];
  const at = (r: number, a: number, y: number) => [MM(ROTOR_C[0] + Math.cos(a) * r), MM(y), MM(ROTOR_C[1] + Math.sin(a) * r)];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const b = a0 + ((a1 - a0) * (i + 1)) / n;
    const A = at(r0, a, y0);
    const B = at(r0, b, y0);
    const C = at(r1, b, y1);
    const D = at(r1, a, y1);
    const Cf = at(r1, b, HOPPER_FLOOR - 8);
    const Df = at(r1, a, HOPPER_FLOOR - 8);
    pos.push(...A, ...B, ...C, ...A, ...C, ...D); // sloped face
    pos.push(...D, ...C, ...Cf, ...D, ...Cf, ...Df); // back riser
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function hopperModel(m: RobotModel) {
  const R = m.root;
  const pc = new THREE.MeshPhysicalMaterial({ color: 0x6b7078, roughness: 0.15, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }); // .125" polycarbonate
  const mats: HopperMats = { skin: M.anodized(TEAL), pc, srpp: srppMaterial(), rivet: M.anodized(0xb9bfc6) };
  // Wall mid-planes (the backing's center line), chamfered rear corners like the frame.
  const hx = FRAME_HL + BACKING_T / 2;
  const hz = FRAME_HW + BACKING_T / 2;
  const c = (CHAMFER * 1000) + (BACKING_T / 2) * (2 - Math.SQRT2);
  const s2 = Math.SQRT1_2;
  placeWall(R, [hx, hz], [-hx + c, hz], [0, 1], { srpp: 0 }, mats); // right side, SRPP at the front
  placeWall(R, [hx, -hz], [-hx + c, -hz], [0, -1], { srpp: 0 }, mats); // left side
  placeWall(R, [-hx, -hz + c], [-hx, hz - c], [-1, 0], { cols: [112] }, mats); // back, truss column
  placeWall(R, [-hx + c, hz], [-hx, hz - c], [-s2, s2], { access: true }, mats);
  placeWall(R, [-hx + c, -hz], [-hx, -hz + c], [-s2, -s2], { access: true }, mats);

  // .033" polycarbonate hopper panels sloping down from each side wall toward the dye rotor,
  // held on 3D printed brackets.
  const thin = new THREE.MeshPhysicalMaterial({ color: 0xdfe8ef, roughness: 0.12, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const printed = M.plastic(0x2a2c30, 0.6);
  const zIn = ROTOR_C[1] + ROTOR_R + 8;
  const slopeW = Math.hypot(FRAME_HW - zIn, BUMPER_TOP - 6 - HOPPER_FLOOR);
  const slopeA = Math.atan2(BUMPER_TOP - 6 - HOPPER_FLOOR, FRAME_HW - zIn);
  for (const s of [1, -1]) {
    const pnl = new THREE.Mesh(new THREE.BoxGeometry(MM(2 * FRAME_HL - 150), MM(0.84), MM(slopeW)), thin);
    pnl.position.set(MM(40), MM((BUMPER_TOP - 6 + HOPPER_FLOOR) / 2), s * MM((FRAME_HW + zIn) / 2));
    pnl.rotation.x = -s * slopeA;
    R.add(pnl);
    for (const x of [-170, 60, 250]) {
      const br = plate(toM(rounded([[FRAME_HW, HOPPER_FLOOR - 10, 3], [FRAME_HW, BUMPER_TOP - 8, 3], [zIn + 30, HOPPER_FLOOR - 10, 3]])), [], MM(8), printed, 0.0008);
      br.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      br.position.x = MM(x);
      R.add(br);
    }
  }
  // 3D printed "stadium" funnels around the rotor: the big one against the back wall, small ones
  // in the front corners.
  const stad = new THREE.MeshStandardMaterial({ color: 0x45484e, roughness: 0.6, side: THREE.DoubleSide });
  const deg = Math.PI / 180;
  R.add(stadium3d(ROTOR_R + 4, HOPPER_FLOOR, FRAME_HL - 4, BUMPER_TOP + 30, 138 * deg, 222 * deg, 9, stad));
  for (const s of [1, -1]) R.add(stadium3d(ROTOR_R + 4, HOPPER_FLOOR, ROTOR_R + 52, HOPPER_FLOOR + 38, s * 38 * deg, s * 72 * deg, 4, stad));

  // Bumper mounting: 4 WCP bumper cones with nuts on tabs off the backing.
  const black = M.plastic(0x111214, 0.5);
  for (const [x, z] of [
    [FRAME_HL - 36, FRAME_HW - 22],
    [FRAME_HL - 36, -FRAME_HW + 22],
    [-FRAME_HL + 110, FRAME_HW - 22],
    [-FRAME_HL + 110, -FRAME_HW + 22],
  ] as P2[]) {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(MM(34), MM(SKIN), MM(38)), mats.skin);
    tab.position.set(MM(x), MM(BUMPER_TOP - 2), MM(z + Math.sign(z) * 8));
    R.add(tab);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(MM(5), MM(11), MM(15), 14), black);
    cone.position.set(MM(x), MM(BUMPER_TOP + 7.5), MM(z));
    R.add(cone);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(MM(8), MM(8), MM(6), 6), black);
    nut.position.set(MM(x), MM(BUMPER_TOP + 17), MM(z));
    R.add(nut);
  }

  // Net over the whole hopper (owner): tied to the tops of the side, back and chamfer walls and open
  // around the turret ring. Domes up when FUEL heaps above the walls (the shell's own net covers the
  // extension in front of the walls).
  const netOutline: P2[] = (
    [
      [hx, hz],
      [-hx + c, hz],
      [-hx, hz - c],
      [-hx, -hz + c],
      [-hx + c, -hz],
      [hx, -hz],
    ] as P2[]
  ).map(([x, z]) => [MM(x), MM(z)]);
  netAround(R, netOutline, m2(ROTOR_C), MM(RING_OUT + 6), MM(WALL_TOP + 4), IN(0.6), 0.045, m);
}

/** Arc band outline (mm, CCW) between radii r0..r1 over angles a0..a1, optional teeth on the outside. */
function band(r0: number, r1: number, a0: number, a1: number, teeth = 0): P2[] {
  const out: P2[] = [];
  const n = teeth ? teeth * 4 : 24;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const r = teeth ? (i % 4 < 2 ? r1 : r1 - 3.2) : r1;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 24; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / 24;
    out.push([Math.cos(a) * r0, Math.sin(a) * r0]);
  }
  return out;
}

/** Spur gear (mm in) with a bore, as a plate in the XY plane. */
function spur(teeth: number, rp: number, t: number, mat: THREE.Material, bore = 4) {
  return plate(gear(teeth, rp, (rp / teeth) * 2, (rp / teeth) * 2.5), [hole([0, 0], bore, 8)], MM(t), mat, 0.0003);
}

/**
 * Dye rotor (owner's renders): a dark spoked disc with a lighter raised rim, a collar where the
 * kicker tube meets it, and two passive omni rollers on the rim (fixed to the frame, so they stay
 * put while the disc turns). The disc spins about the kicker (driver 'rotor').
 */
function dyeRotorModel4414(m: RobotModel) {
  const R = m.root;
  const g = new THREE.Group();
  g.position.set(MM(ROTOR_C[0]), MM(HOPPER_FLOOR - 4), MM(ROTOR_C[1]));
  R.add(g);
  const disc = M.plastic(0x2a2d32, 0.5);
  const rimMat = M.anodized(0x5a6069);
  const holes: P2[][] = [];
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + 0.12;
    const a1 = ((i + 1) / 8) * Math.PI * 2 - 0.12;
    holes.push(arcBand(MM(ROTOR_R * 0.3), MM(ROTOR_R * 0.84), a0, a1, 6).reverse());
  }
  const discMesh = plate(circle(0, 0, MM(ROTOR_R), 64).reverse(), holes, IN(0.25), disc, 0);
  discMesh.rotation.x = -Math.PI / 2;
  g.add(discMesh);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(MM(ROTOR_R), MM(ROTOR_R), MM(34), 64, 1, true), rimMat);
  (rim.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  rim.position.y = MM(17);
  g.add(rim);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(MM(ROTOR_R), MM(5), 8, 64), rimMat);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = MM(34);
  g.add(lip);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(MM(TUBE_R + 4), MM(7), 8, 36), M.plastic(0x15171a, 0.5));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = MM(KICK_Y0 - (HOPPER_FLOOR - 4));
  g.add(collar);
  m.addDriver('rotor', (a) => (g.rotation.y = -a));
  // Passive omni rollers on the rim (static), 3" wheels on a light hub.
  for (const a of [-0.62, -0.22]) {
    const om = new THREE.Group();
    om.add(new THREE.Mesh(new THREE.CylinderGeometry(MM(38), MM(38), MM(46), 20), M.plastic(0x111214, 0.6)));
    om.add(new THREE.Mesh(new THREE.CylinderGeometry(MM(14), MM(14), MM(56), 12), M.anodized(0xb9c0c8)));
    om.position.set(MM(ROTOR_C[0] + Math.cos(a) * ROTOR_R * 0.8), MM(HOPPER_FLOOR + 24), MM(ROTOR_C[1] + Math.sin(a) * ROTOR_R * 0.8));
    R.add(om);
  }
}

/**
 * Turret, shooter, kicker and the teal beams, styled after the owner's renders (references 7 and 8):
 * a dark turret ring with light bolt tabs on top and a lid with the hood opening, a dark shooter
 * housing under it, a dark kicker can from the rotor, and teal beams across the middle. The binder
 * mechanisms stay: bearing stack, X44 turret drive, staggered side plates, 4 X44s on the flywheel,
 * the sushi feeder, the hood with GT2 belts and sector gear, the Limelight and the cable tensioner.
 */
function turretModel(m: RobotModel) {
  const R = m.root;
  const black = M.plastic(0x15171a, 0.4);
  const charcoal = M.plastic(0x23262b, 0.45);
  const darkAl = M.anodized(0x202226);
  const steel = M.anodized(0x8d949c);
  const teal = M.anodized(TEAL);
  const light = M.anodized(0xb9c0c8);
  const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.32 });
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.5, side: THREE.DoubleSide });
  const tx = MM(ROTOR_C[0]);
  const tz = MM(ROTOR_C[1]);
  const flat = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));

  // ---- Fixed: teal beams across the robot under the turret, and the kicker tube from the rotor --
  for (const dx of [-IN(8.2), IN(8.2)]) {
    const beam = trussPlate(-MM(BIN_HZ), MM(BIN_HZ), -IN(0.9), IN(0.9), teal, 9, IN(0.3));
    beam.quaternion.setFromRotationMatrix(flat);
    beam.position.set(tx + dx, MM(DECK_Y - 36), 0);
    R.add(beam);
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(MM(TUBE_R), MM(TUBE_R), MM(CAN_Y0 - KICK_Y0), 36, 1, true), tubeMat);
  tube.position.set(tx, MM((CAN_Y0 + KICK_Y0) / 2), tz);
  R.add(tube);
  for (const y of [KICK_Y0, CAN_Y0]) {
    const fl = new THREE.Mesh(new THREE.TorusGeometry(MM(TUBE_R + 3), MM(5), 8, 36), black);
    fl.rotation.x = Math.PI / 2;
    fl.position.set(tx, MM(y), tz);
    R.add(fl);
  }
  // Bearing stack: WCP shoulder bolts around the can, below the turret gear.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    for (const dy of [-16, -6]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(MM(9.5), MM(9.5), MM(6), 14), steel);
      b.position.set(tx + MM(Math.cos(a) * (BEARING_R - 2)), MM(DECK_Y + dy), tz + MM(Math.sin(a) * (BEARING_R - 2)));
      R.add(b);
    }
  }
  // Turret drive: X44 on the frame, a 44T idler (double-stacked 7075) meshing the turret gear.
  const phi = -1.0;
  const onRing = (r: number, y: number) => new THREE.Vector3(tx + MM(Math.cos(phi) * r), MM(y), tz + MM(Math.sin(phi) * r));
  const idler = spur(44, IDLER_R, 7, darkAl);
  idler.rotation.x = -Math.PI / 2;
  idler.position.copy(onRing(TURRET_GEAR_R + IDLER_R, DECK_Y + 16));
  R.add(idler);
  const pinion = spur(10, 9, 9, steel, 3);
  pinion.rotation.x = -Math.PI / 2;
  pinion.position.copy(onRing(TURRET_GEAR_R + 2 * IDLER_R + 9, DECK_Y + 16));
  R.add(pinion);
  const drive = motor(IN(1.18), IN(1.9));
  drive.position.copy(onRing(TURRET_GEAR_R + 2 * IDLER_R + 9 + 42, DECK_Y + 16));
  R.add(drive);
  // Cable-chain tensioner: flex wheel on the frame, outside the shooter.
  const flex = zCylinder(MM(20.6), MM(25), M.plastic(0x1f3324, 0.6), 18);
  flex.rotation.set(Math.PI / 2, 0, 0);
  flex.position.set(MM(-120), MM(DECK_Y + 60), MM(150));
  R.add(flex);

  // ---- Rotating turret (driver 'turret' = yaw) ---------------------------------------------------
  const yawG = new THREE.Group();
  yawG.position.set(tx, 0, tz);
  R.add(yawG);
  // Kicker can: the rotating part of the kicker, up into the housing.
  const can = new THREE.Mesh(new THREE.CylinderGeometry(MM(CAN_R), MM(CAN_R), MM(DECK_Y + 10 - CAN_Y0), 40, 1, true), tubeMat);
  can.position.y = MM((DECK_Y + 10 + CAN_Y0) / 2);
  yawG.add(can);
  const canBase = new THREE.Mesh(new THREE.TorusGeometry(MM(CAN_R), MM(5), 8, 40), black);
  canBase.rotation.x = Math.PI / 2;
  canBase.position.y = MM(CAN_Y0);
  yawG.add(canBase);
  // Turret gear ring under the housing.
  const turretGear = plate(gear(96, TURRET_GEAR_R, 1.27, 1.6), [circle(0, 0, MM(CAN_R + 4), 40)], MM(3.18), darkAl, 0.0002);
  turretGear.rotation.x = -Math.PI / 2;
  turretGear.position.y = MM(DECK_Y + 4);
  yawG.add(turretGear);
  // Turret ring on top: dark ring with light bolt tabs, and a lid with the hood opening.
  const ring = plate(circle(0, 0, MM(RING_OUT), 72), [circle(0, 0, MM(RING_IN), 72)], MM(14), black, 0.0006);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = MM(RING_Y);
  yawG.add(ring);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(MM(10), MM(6), MM(8)), light);
    tab.position.set(Math.cos(a) * MM(RING_OUT - 10), MM(RING_Y + 17), Math.sin(a) * MM(RING_OUT - 10));
    tab.rotation.y = -a;
    yawG.add(tab);
  }
  const lid = plate(circle(0, 0, MM(RING_IN + 6), 64), [toM(rounded([[0, -66, 6], [120, -66, 6], [120, 66, 6], [0, 66, 6]]))], MM(6), charcoal, 0.0003);
  lid.rotation.x = -Math.PI / 2;
  lid.position.y = MM(RING_Y + 8);
  yawG.add(lid);

  // ---- Shooter housing: dark side plates with pockets, staggered outer pair ----------------------
  const body = new THREE.Group();
  yawG.add(body);
  const W = SHOOTER_W;
  const housing = (grow: number) =>
    toM(
      rounded([
        [-160 - grow, DECK_Y + 16, 6],
        [160 + grow, DECK_Y + 16, 6],
        [160 + grow, RING_Y - 2, 14],
        [-160 - grow, RING_Y - 2, 14],
      ]),
    );
  const pockets = (): P2[][] => [
    pocket([-130, DECK_Y + 40], [-30, DECK_Y + 40], [-80, WHEEL_Y - 10], 6),
    pocket([-30, DECK_Y + 40], [-80, WHEEL_Y - 10], [10, WHEEL_Y - 30], 6),
    pocket([60, DECK_Y + 40], [130, DECK_Y + 40], [130, WHEEL_Y], 6),
    pocket([-140, WHEEL_Y - 6], [-90, WHEEL_Y - 2], [-110, DECK_Y + 90], 6),
    hole([WU, WHEEL_Y], 14, 16),
    hole([WU - MOTOR_D, WHEEL_Y], 12, 12),
  ];
  for (const s of [1, -1]) {
    for (const [dz, grow] of [
      [W / 2 + 12, 0],
      [W / 2 + 22, 10],
    ] as const) {
      const p = plate(housing(grow), pockets(), MM(3.18), black, 0.0004);
      p.position.z = s * MM(dz);
      body.add(p);
    }
    for (const [u, y] of [
      [-140, DECK_Y + 24],
      [140, DECK_Y + 24],
      [140, WHEEL_Y + 8],
      [-140, WHEEL_Y - 16],
    ] as P2[]) {
      const so = zCylinder(MM(4.8), MM(W + 46), M.alu(), 6);
      so.position.set(MM(u), MM(y), 0);
      body.add(so);
    }
    // Four X44s on 1:1 gears to the flywheel: two on the flywheel axis, two staggered behind it.
    for (const [mu, my] of [
      [WU - MOTOR_D, WHEEL_Y],
      [WU + MOTOR_D, WHEEL_Y - MOTOR_D],
    ] as P2[]) {
      const k = motor(IN(1.18), IN(1.9));
      k.rotation.x = s * (Math.PI / 2);
      k.position.set(MM(mu), MM(my), s * MM(W / 2 + 26 + 4));
      body.add(k);
      const gm = spur(30, MOTOR_D / 2, 8, darkAl);
      gm.position.set(MM(mu), MM(my), s * MM(W / 2 + 6));
      body.add(gm);
      m.addRoller('flywheel', gm);
    }
    const fg = spur(30, MOTOR_D / 2, 8, darkAl);
    fg.position.set(MM(WU), MM(WHEEL_Y), s * MM(W / 2 + 6));
    body.add(fg);
    m.addRoller('flywheel', fg);
  }
  // 3" flywheel: dark stealth wheel covers hide the copper mass disks inside them.
  const fly = new THREE.Group();
  fly.position.set(MM(WU), MM(WHEEL_Y), 0);
  fly.add(zCylinder(MM(38.1), MM(W - 6), M.plastic(0x222428, 0.7), 32));
  fly.add(zCylinder(MM(36), MM(W - 14), copper, 28));
  fly.add(zCylinder(MM(6.35), MM(W + 20), M.alu(), 6));
  body.add(fly);
  m.addRoller('flywheel', fly);
  // Three 1" sushi wheels feed the ball into the wrap, on the side of the flywheel.
  for (let i = 0; i < 3; i++) {
    const a = Math.PI * 1.25 + 0.25 + i * 0.2;
    const sg = new THREE.Group();
    sg.add(zCylinder(MM(12.7), MM(W * 0.7), M.plastic(0x1d1f23, 0.6), 12));
    sg.position.set(MM(WU + Math.cos(a) * (BALL_RR + 75 + 4)), MM(WHEEL_Y + Math.sin(a) * (BALL_RR + 75 + 4)), 0);
    body.add(sg);
    m.addRoller('feeder', sg);
  }

  // Hood: pivots about the flywheel axis (driver 'hood'); lip at +y when the hood is at 0.
  const hood = new THREE.Group();
  hood.position.set(MM(WU), MM(WHEEL_Y), 0);
  body.add(hood);
  const A0 = HOOD_A0;
  const A1 = HOOD_A1;
  hood.add(plate(toM(band(HOOD_R, HOOD_R + 6, A0, A1)), [], MM(W), black, 0.0006));
  for (const s of [1, -1]) {
    const sideHoles = [0.25, 0.55, 0.85].map((k) => toM(band(HOOD_R + 14, HOOD_R + 30, A0 + k - 0.11, A0 + k + 0.11).reverse()));
    const side = plate(toM(band(HOOD_R - 4, HOOD_R + 44, A0 - 0.14, A1)), sideHoles, MM(2.54), M.anodized(0x3a3e45), 0.0003);
    side.position.z = s * MM(W / 2 + 2);
    hood.add(side);
    const lip: P2 = [Math.cos(A0 + 0.04) * (HOOD_R + 8), Math.sin(A0 + 0.04) * (HOOD_R + 8)];
    const bl = belt([0, 0], 9, lip, 7, 1.4, 6, M.rubber());
    bl.position.z = s * MM(W / 2 + 6.5);
    hood.add(bl);
  }
  // Doubled 7075 20DP sector gear on one side.
  for (const dz of [0, 3.3]) {
    const sg = plate(toM(band(SECTOR_R - 22, SECTOR_R, A0 + 0.3, A0 + 0.98, 30)), [], MM(3.18), darkAl, 0.0002);
    sg.position.z = -MM(W / 2 + 9 + dz);
    hood.add(sg);
  }
  // 1" sushi hood roller at the lip.
  const hr = new THREE.Group();
  hr.add(zCylinder(MM(12.7), MM(W - 6), M.plastic(0x1d1f23, 0.6), 14));
  hr.add(zCylinder(MM(4), MM(W + 16), M.alu(), 6));
  hr.position.set(MM(Math.cos(A0 + 0.04) * (HOOD_R + 8)), MM(Math.sin(A0 + 0.04) * (HOOD_R + 8)), 0);
  hood.add(hr);
  m.addRoller('hoodRoller', hr);
  // Hood motor and pinion (fixed on the frame) meshing with the sector gear.
  const hpA = Math.PI * 1.06;
  const hp = spur(12, 9, 7, steel, 3);
  hp.position.set(MM(WU + Math.cos(hpA) * (SECTOR_R + 9)), MM(WHEEL_Y + Math.sin(hpA) * (SECTOR_R + 9)), -MM(W / 2 + 10.5));
  body.add(hp);
  const hm = motor(IN(1.18), IN(1.9));
  hm.rotation.x = -Math.PI / 2;
  hm.position.set(hp.position.x, hp.position.y, -MM(W / 2 + 40));
  body.add(hm);
  const h = SHOOTER.hood;
  const toAngle = (f: number) => ('fixed' in h ? h.fixed : h.min + (h.max - h.min) * f);
  m.addDriver('hood', (f) => (hood.rotation.z = toAngle(f)));
  hood.rotation.z = toAngle(1);

  // Limelight on the back of the housing.
  const cam = new THREE.Group();
  cam.add(new THREE.Mesh(new THREE.BoxGeometry(MM(24), MM(56), MM(97)), black));
  const lens = zCylinder(MM(9), MM(4), M.glow(0x30ff7a, 0.6), 12);
  lens.rotation.set(0, Math.PI / 2, 0);
  lens.position.x = -MM(13);
  cam.add(lens);
  cam.position.set(MM(-172), MM(WHEEL_Y + 20), 0);
  body.add(cam);

  m.addDriver('turret', (yaw) => (yawG.rotation.y = yaw));
  yawG.rotation.y = SHOOTER.turret.home;
}

function shooterModel(m: RobotModel) {
  dyeRotorModel4414(m);
  turretModel(m);
}

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0x1a1c20, cross: [-IN(2.2)], pan: 0x111214, chamferRear: CHAMFER });
  // Structural bumper: 1" backing all round, then the fabric bumper out to the face.
  const backing = bumperRing(L + 2 * MM(BACKING_T), W + 2 * MM(BACKING_T), MM(BACKING_T), MM(BUMPER_TOP - BUMPER_BOTTOM), MM(BUMPER_BOTTOM), 0x1b1d21, CHAMFER + MM(BACKING_T) * (2 - Math.SQRT2));
  backing.material = M.anodized(TEAL); // .090" bent aluminum structure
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
  hopperModel(m);
  shooterModel(m);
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
  archetype: 'Turret shooter with dye rotor and extending hopper',
  summary:
    'Being rebuilt from the team CAD one subsystem at a time: so far the swerve drivetrain and the rack-and-pinion scoop intake. Doubled polycarbonate racks slide the intake out 306 mm along a 5° path; the L-shaped scoop rides over the bumper, then drops down against it so its bars push FUEL up into the roller. The structural bumper rises into the hopper walls (teal truss skin, polycarbonate panels, SRPP corners, stadium funnels toward the dye rotor). A slowly spinning dye rotor feeds FUEL up a kicker tube into a turret with a 3\" copper flywheel. Holds about 100 FUEL under a net over the whole robot (open around the turret). The intake stays out until the driver brings the slides in.',
  inspiredBy: modeledOn('4414', 'RIPCURRENT'),
  mechanisms: [
    { name: 'Swerve (WCP X2-based)', description: '25" x 32", chamfered rear corners, structural bumpers' },
    { name: 'Rack-and-pinion intake', description: 'Doubled 1/4" polycarbonate 10DP racks, 1x Kraken X44 per side' },
    { name: 'Scoop', description: 'L plates with low and high bars; pivots and drops against the bumper to push FUEL into the roller' },
    { name: 'Roller', description: 'Clear polycarbonate roller, 2x Kraken X60' },
    { name: 'Dye rotor + kicker tube', description: 'Rotor spins FUEL to the center, kicker tube lifts it into the turret' },
    { name: 'Turret shooter', description: '3" copper flywheel, 4x Kraken X44, sector-gear hood with roller, camera' },
    { name: 'Structural bumper hopper', description: '.090" bent aluminum walls on the bumper backing, polycarbonate + SRPP panels, stadium funnels' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 8, endgame: 1, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  bumperThickness: MM(BACKING_T + FOAM_T),
  bumperBottom: MM(BUMPER_BOTTOM),
  bumperTop: MM(BUMPER_TOP),
  height: MM(WALL_TOP),
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
