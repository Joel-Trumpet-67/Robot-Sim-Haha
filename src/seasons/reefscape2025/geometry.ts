import type { Alliance, FieldPoint, Pose2d } from '../types';
import * as C from './constants';

/** Reef center for an alliance. */
export function reefCenter(a: Alliance) {
  return a === 'blue' ? { x: C.REEF_X, y: C.CENTER_Y } : { x: C.FIELD_LENGTH - C.REEF_X, y: C.CENTER_Y };
}

/** Outward normal angle of REEF face k (0..5). Face 0 faces its own alliance wall. */
export function faceAngle(a: Alliance, k: number) {
  return (a === 'blue' ? Math.PI : 0) + (k * Math.PI) / 3;
}

export function faceFrame(a: Alliance, k: number) {
  const c = reefCenter(a);
  const ang = faceAngle(a, k);
  return { c, ang, nx: Math.cos(ang), ny: Math.sin(ang), tx: -Math.sin(ang), ty: Math.cos(ang) };
}

export interface Slot {
  alliance: Alliance;
  face: number;
  /** -1 / +1 = left/right branch (L2–L4); L1 trough uses an index 0..7. */
  side: number;
  level: number;
  /** CORAL center when seated. */
  pos: FieldPoint;
  /** CORAL axis (unit vector, field frame with h up). */
  axis: FieldPoint;
  key: string;
}

/** Where a CORAL sits on a branch (or in the trough for L1). */
export function slot(a: Alliance, face: number, side: number, level: number): Slot {
  const f = faceFrame(a, face);
  const at = (r: number, t: number, h: number): FieldPoint => ({ x: f.c.x + f.nx * r + f.tx * t, y: f.c.y + f.ny * r + f.ty * t, h });
  const key = `${a}:${face}:${side}:${level}`;
  if (level === 1) {
    // Trough: coral lies along the face; 4 across, 2 layers.
    const col = side % 4;
    const layer = Math.floor(side / 4);
    const t = -0.3 + col * 0.2;
    // Lies in the trough channel just inside the front edge; a second layer stacks on top.
    return { alliance: a, face, side, level, pos: at(C.REEF_APOTHEM - 0.075, t, C.TROUGH_H + 0.015 + layer * 0.115), axis: { x: f.tx, y: f.ty, h: 0 }, key };
  }
  const t = side * (C.BRANCH_SPACING / 2);
  if (level === 4) return { alliance: a, face, side, level, pos: at(C.L4_R, t, C.L4_TOP - 0.12), axis: { x: 0, y: 0, h: 1 }, key };
  const top = level === 2 ? C.L2_TOP : C.L3_TOP;
  const ca = Math.cos(C.BRANCH_ANGLE);
  const sa = Math.sin(C.BRANCH_ANGLE);
  const back = 0.1;
  return {
    alliance: a,
    face,
    side,
    level,
    pos: at(C.BRANCH_TIP_R - ca * back, t, top - sa * back),
    axis: { x: f.nx * ca, y: f.ny * ca, h: sa },
    key,
  };
}

/** Pose a robot must hold to score on (face, side). side 0 = face center (L1 / ALGAE). */
export function scoringPose(a: Alliance, face: number, side: number, standoff: number): Pose2d {
  const f = faceFrame(a, face);
  const r = C.REEF_APOTHEM + standoff;
  const t = side * (C.BRANCH_SPACING / 2);
  return { x: f.c.x + f.nx * r + f.tx * t, y: f.c.y + f.ny * r + f.ty * t, heading: f.ang + Math.PI };
}

/** Nearest reef face (0..5) to a field point, with distance to the reef center. */
export function nearestFace(a: Alliance, x: number, y: number) {
  const c = reefCenter(a);
  const ang = Math.atan2(y - c.y, x - c.x) - faceAngle(a, 0);
  let k = Math.round(ang / (Math.PI / 3)) % 6;
  if (k < 0) k += 6;
  return { face: k, dist: Math.hypot(x - c.x, y - c.y) };
}

/** ALGAE staged on the reef: high (on L3) on even faces, low (on L2) on odd faces. */
export function reefAlgae(a: Alliance, face: number): { pos: FieldPoint; level: number } {
  const f = faceFrame(a, face);
  const high = face % 2 === 0;
  const h = (high ? C.L3_TOP : C.L2_TOP) + 0.13;
  const r = C.BRANCH_TIP_R - 0.1;
  return { pos: { x: f.c.x + f.nx * r, y: f.c.y + f.ny * r, h }, level: high ? 3 : 2 };
}

// Coral stations, processor, barge ------------------------------------------------------------

/** Coral station chute openings for an alliance: midpoint + inward normal. */
export function coralStations(a: Alliance) {
  const W = C.FIELD_WIDTH;
  const blue = [
    { a: [C.STATION_CUT_X, 0], b: [0, C.STATION_CUT_Y] },
    { a: [0, W - C.STATION_CUT_Y], b: [C.STATION_CUT_X, W] },
  ];
  return blue.map(({ a: p, b: q }) => {
    let mx = (p[0] + q[0]) / 2;
    let my = (p[1] + q[1]) / 2;
    if (a === 'red') [mx, my] = C.rot(mx, my);
    // Inward normal points toward the field center.
    let nx = C.CENTER_X - mx;
    let ny = C.CENTER_Y - my;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    // Perpendicular to the cut line, oriented inward.
    const dx = (q[0] - p[0]) / len;
    const dy = (q[1] - p[1]) / len;
    let px = -dy;
    let py = dx;
    if (px * nx + py * ny < 0) {
      px = -px;
      py = -py;
    }
    nx = px;
    ny = py;
    return { x: mx, y: my, nx, ny };
  });
}

export function processor(a: Alliance) {
  return a === 'blue' ? { x: C.PROCESSOR_X, y: 0, ny: 1 } : { x: C.FIELD_LENGTH - C.PROCESSOR_X, y: C.FIELD_WIDTH, ny: -1 };
}

/** Cage centers for an alliance (blue on the y > center half; red rotated). */
export function cages(a: Alliance) {
  return C.CAGE_OFFSETS.map((d, i) => ({ x: C.CENTER_X, y: a === 'blue' ? C.CENTER_Y + d : C.CENTER_Y - d, deep: i !== 1 }));
}

/** Side of the barge an alliance scores the NET from (−1 = toward x=0). */
export const bargeSide = (a: Alliance) => (a === 'blue' ? -1 : 1);

/** Is (x,y) in this alliance's BARGE ZONE (park)? */
export function inBargeZone(a: Alliance, x: number, y: number) {
  const s = bargeSide(a);
  const x0 = C.CENTER_X + s * (C.BARGE_DEPTH / 2);
  const x1 = x0 + s * C.BARGE_ZONE_DEPTH;
  const inX = (x - x0) * s >= 0 && (x - x1) * s <= 0;
  const inY = a === 'blue' ? y > C.CENTER_Y && y < C.CENTER_Y + C.BARGE_ZONE_LENGTH : y < C.CENTER_Y && y > C.CENTER_Y - C.BARGE_ZONE_LENGTH;
  return inX && inY;
}
