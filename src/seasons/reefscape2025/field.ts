import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FieldBuilder } from '../../field/FieldBuilder';
import type { Alliance } from '../types';
import * as C from './constants';
import { cages, faceFrame, reefCenter } from './geometry';

type P2 = [number, number];
const L = C.FIELD_LENGTH;
const W = C.FIELD_WIDTH;
const BLUE = '#2f74ff';
const RED = '#ff3b3b';
const TAPE = 0.0508;

/** Playable outline (CCW) with coral-station corners and processor pockets. */
export function perimeterPolygon(): P2[] {
  // Perimeter walls overlap 12 cm past each segment end to seal corners, so widen the
  // pocket by that much on both sides to keep the true 28" opening.
  const px0 = C.PROCESSOR_X - C.PROCESSOR_W / 2 - 0.13;
  const px1 = C.PROCESSOR_X + C.PROCESSOR_W / 2 + 0.13;
  const d = C.PROCESSOR_DEPTH;
  return [
    [C.STATION_CUT_X, 0],
    [px0, 0],
    [px0, -d],
    [px1, -d],
    [px1, 0],
    [L - C.STATION_CUT_X, 0],
    [L, C.STATION_CUT_Y],
    [L, W - C.STATION_CUT_Y],
    [L - C.STATION_CUT_X, W],
    [L - px0, W],
    [L - px0, W + d],
    [L - px1, W + d],
    [L - px1, W],
    [C.STATION_CUT_X, W],
    [0, W - C.STATION_CUT_Y],
    [0, C.STATION_CUT_Y],
  ];
}

export function hexPoints(cx: number, cy: number, apothem: number, rot: number): P2[] {
  const R = apothem / Math.cos(Math.PI / 6);
  return [0, 1, 2, 3, 4, 5].map((k) => {
    const a = rot + Math.PI / 6 + (k * Math.PI) / 3;
    return [cx + R * Math.cos(a), cy + R * Math.sin(a)];
  });
}

function drawMarkings(ctx: CanvasRenderingContext2D) {
  const line = (pts: P2[], color: string, close = false, width = TAPE) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
    ctx.stroke();
  };
  line([[C.CENTER_X, 0], [C.CENTER_X, W]], '#e8e8e8');
  for (const a of ['blue', 'red'] as Alliance[]) {
    const col = a === 'blue' ? BLUE : RED;
    const c = reefCenter(a);
    line(hexPoints(c.x, c.y, C.REEF_ZONE_APOTHEM, a === 'blue' ? 0 : Math.PI), col, true);
    const sx = a === 'blue' ? C.STARTING_LINE_X : L - C.STARTING_LINE_X;
    line([[sx, 0], [sx, W]], '#111111', false, TAPE * 1.2);
    // Barge zone
    const s = a === 'blue' ? -1 : 1;
    const x0 = C.CENTER_X + s * (C.BARGE_DEPTH / 2);
    const x1 = x0 + s * C.BARGE_ZONE_DEPTH;
    const y0 = C.CENTER_Y;
    const y1 = a === 'blue' ? C.CENTER_Y + C.BARGE_ZONE_LENGTH : C.CENTER_Y - C.BARGE_ZONE_LENGTH;
    line([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], col, false);
    // Coral marks
    ctx.strokeStyle = '#e8e8e8';
    for (const dy of [-C.CORAL_MARK_DY, 0, C.CORAL_MARK_DY]) {
      let [mx, my] = [C.CORAL_MARK_X, C.CENTER_Y + dy];
      if (a === 'red') [mx, my] = C.rot(mx, my);
      line([[mx - 0.05, my], [mx + 0.05, my]], '#e8e8e8');
      line([[mx, my - 0.05], [mx, my + 0.05]], '#e8e8e8');
    }
    // Processor area
    const px = a === 'blue' ? C.PROCESSOR_X : L - C.PROCESSOR_X;
    const py = a === 'blue' ? 0 : W;
    const dir = a === 'blue' ? 1 : -1;
    line([[px - 0.55, py], [px - 0.55, py + dir * 0.9], [px + 0.55, py + dir * 0.9], [px + 0.55, py]], col);
  }
}

export function buildReefscapeField(b: FieldBuilder) {
  b.carpet((ctx) => drawMarkings(ctx));
  const poly = perimeterPolygon();
  b.perimeter(poly, (i) => {
    // Alliance walls + coral stations (i = 5..7 red end, 13..15 blue end).
    if ([5, 6, 7, 13, 14, 15].includes(i)) return { height: C.ALLIANCE_WALL_HEIGHT, style: 'alliance' };
    return { height: C.GUARDRAIL_HEIGHT, style: 'guardrail' };
  });
  for (const a of ['blue', 'red'] as Alliance[]) {
    buildReef(b, a);
    buildProcessor(b, a);
    buildStations(b, a);
    buildAllianceEnd(b, a);
  }
  buildBarge(b);
}

function mat(b: FieldBuilder, a: Alliance) {
  return a === 'blue' ? b.mat.blue : b.mat.red;
}

// ---------------------------------------------------------------------------------------------

const pipeMat = new THREE.MeshStandardMaterial({ color: 0x7b3fe4, roughness: 0.35, metalness: 0.4 });

function buildReef(b: FieldBuilder, a: Alliance) {
  const c = reefCenter(a);
  const rot = a === 'blue' ? Math.PI : 0;
  // Base hexagon (solid) and trough rim
  b.prism(hexPoints(c.x, c.y, C.REEF_APOTHEM, rot), 0, C.TROUGH_H - 0.08, b.mat.steel);
  b.prism(hexPoints(c.x, c.y, C.REEF_APOTHEM + 0.05, rot), C.TROUGH_H - 0.08, C.TROUGH_H, mat(b, a), { collide: false });
  b.prism(hexPoints(c.x, c.y, C.REEF_APOTHEM - 0.1, rot), C.TROUGH_H - 0.08, C.TROUGH_H - 0.02, b.mat.blackPlastic, { collide: false });
  // Central core column
  b.prism(hexPoints(c.x, c.y, 0.36, rot), C.TROUGH_H, C.REEF_CORE_TOP, b.mat.whitePanel);
  b.prism(hexPoints(c.x, c.y, 0.38, rot), C.REEF_CORE_TOP, C.REEF_CORE_TOP + 0.05, mat(b, a), { collide: false });
  // Branch pipes, merged into one mesh per reef
  const parts: THREE.BufferGeometry[] = [];
  const pipe = (p: THREE.Vector3, q: THREE.Vector3) => {
    const len = p.distanceTo(q);
    const g = new THREE.CylinderGeometry(C.PIPE_R, C.PIPE_R, len, 10, 1, false);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
    parts.push(g.toNonIndexed());
  };
  const ca = Math.cos(C.BRANCH_ANGLE);
  const sa = Math.sin(C.BRANCH_ANGLE);
  for (let k = 0; k < 6; k++) {
    const f = faceFrame(a, k);
    for (const side of [-1, 1]) {
      const t = side * (C.BRANCH_SPACING / 2);
      const P = (r: number, h: number) => b.frame.toWorld(f.c.x + f.nx * r + f.tx * t, f.c.y + f.ny * r + f.ty * t, h);
      const postR = 0.52;
      pipe(P(postR, C.TROUGH_H - 0.05), P(postR, 1.42));
      const tipL2 = P(C.BRANCH_TIP_R, C.L2_TOP);
      const tipL3 = P(C.BRANCH_TIP_R, C.L3_TOP);
      const span = (C.BRANCH_TIP_R - postR) / ca;
      pipe(P(postR, C.L2_TOP - span * sa), tipL2);
      pipe(P(postR, C.L3_TOP - span * sa), tipL3);
      const l4base = P(C.L4_R, 1.58);
      pipe(P(postR, 1.42), l4base);
      pipe(l4base, P(C.L4_R, C.L4_TOP));
    }
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, pipeMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  b.add(mesh);
}

function buildProcessor(b: FieldBuilder, a: Alliance) {
  const px = a === 'blue' ? C.PROCESSOR_X : L - C.PROCESSOR_X;
  const py = a === 'blue' ? 0 : W;
  const out = a === 'blue' ? -1 : 1; // outward (away from field)
  const vis = { collide: false } as const;
  const w = C.PROCESSOR_W;
  // Housing behind the pocket, tall face with the opening framed in alliance color
  b.box(px, py + out * (C.PROCESSOR_DEPTH + 0.15), 0, 1.0, w + 0.5, 0.3, 0, b.mat.whitePanel);
  b.box(px, py + out * 0.01, C.PROCESSOR_OPEN_HIGH, 1.0, w + 0.3, 0.06, 0, b.mat.whitePanel, vis);
  b.box(px, py + out * 0.01, C.PROCESSOR_OPEN_HIGH, C.PROCESSOR_OPEN_HIGH + 0.05, w + 0.3, 0.07, 0, mat(b, a), vis);
  b.box(px, py + out * 0.01, 0, C.PROCESSOR_OPEN_LOW, w + 0.3, 0.07, 0, mat(b, a), vis);
  b.box(px, py + out * (C.PROCESSOR_DEPTH + 0.01), C.PROCESSOR_OPEN_LOW, C.PROCESSOR_OPEN_HIGH, w, 0.02, 0, b.mat.steel, vis);
  b.box(px, py + out * 0.02, 0.9, 0.96, w, 0.02, 0, a === 'blue' ? b.mat.blueGlow : b.mat.redGlow, vis);
}

function buildStations(b: FieldBuilder, a: Alliance) {
  const blueCuts: [P2, P2][] = [
    [[C.STATION_CUT_X, 0], [0, C.STATION_CUT_Y]],
    [[0, W - C.STATION_CUT_Y], [C.STATION_CUT_X, W]],
  ];
  const vis = { collide: false } as const;
  for (const [p0, q0] of blueCuts) {
    const p = a === 'blue' ? p0 : C.rot(...p0);
    const q = a === 'blue' ? q0 : C.rot(...q0);
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy);
    let nx = -dy / len;
    let ny = dx / len;
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    if (nx * (C.CENTER_X - mx) + ny * (C.CENTER_Y - my) > 0) {
      nx = -nx;
      ny = -ny;
    }
    // (nx, ny) now points outward: chute body behind the wall
    const h = Math.atan2(dy, dx);
    b.box(mx + nx * 0.35, my + ny * 0.35, C.STATION_OPENING_H, C.STATION_OPENING_H + 0.9, len * 0.9, 0.55, h, b.mat.whitePanel, vis);
    b.box(mx + nx * 0.06, my + ny * 0.06, C.STATION_OPENING_H - 0.04, C.STATION_OPENING_H, len * 0.85, 0.12, h, mat(b, a), vis);
    b.box(mx + nx * 0.06, my + ny * 0.06, C.STATION_OPENING_H + 0.18, C.STATION_OPENING_H + 0.22, len * 0.85, 0.12, h, mat(b, a), vis);
    b.box(mx + nx * 0.07, my + ny * 0.07, C.STATION_OPENING_H, C.STATION_OPENING_H + 0.18, len * 0.85, 0.02, h, b.mat.steel, vis);
  }
}

function buildAllianceEnd(b: FieldBuilder, a: Alliance) {
  const wallX = a === 'blue' ? 0 : L;
  const s = a === 'blue' ? 1 : -1;
  const heading = a === 'blue' ? 0 : Math.PI;
  const vis = { collide: false } as const;
  const glow = a === 'blue' ? b.mat.blueGlow : b.mat.redGlow;
  b.box(wallX - s * 0.08, W / 2, C.ALLIANCE_WALL_HEIGHT, C.ALLIANCE_WALL_HEIGHT + 0.08, 0.1, W - 2 * C.STATION_CUT_Y, heading, glow, vis);
  for (const y of [C.CENTER_Y + 2.2, C.CENTER_Y, C.CENTER_Y - 2.2]) {
    b.box(wallX - s * 0.36, y, 0.78, 0.82, 0.36, 1.4, heading, b.mat.blackPlastic, vis);
    b.box(wallX - s * 0.36, y, 0, 0.78, 0.3, 1.3, heading, b.mat.steel, vis);
  }
  b.box(wallX - s * 0.3, W / 2, 3.2, 3.3, 0.25, W + 1.5, heading, b.mat.aluminumDark, { collide: false, castShadow: false });
}

const netMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });

function buildBarge(b: FieldBuilder) {
  const x = C.CENTER_X;
  const hd = C.BARGE_DEPTH / 2;
  // End towers just outside the guardrails
  for (const y of [-0.35, W + 0.35]) {
    for (const dx of [-hd, hd]) b.trussTower(x + dx, y, 0, C.BARGE_TOP, 0.25, 0, b.mat.aluminum);
  }
  // Two spanning trusses (robots drive under them)
  for (const dx of [-hd, hd]) {
    b.trussBeam([x + dx, -0.35], [x + dx, W + 0.35], C.BARGE_TRUSS_LOW + 0.14, 0.22, 0.28, b.mat.aluminum);
    b.box(x + dx, W / 2, C.BARGE_TRUSS_LOW, C.BARGE_TRUSS_LOW + 0.28, 0.22, W + 0.7, Math.PI / 2, b.mat.aluminum, { invisible: true });
  }
  // Cross members
  for (let y = 0; y <= W; y += W / 6) b.beam([x - hd, y], [x + hd, y], C.BARGE_TRUSS_LOW + 0.24, C.BARGE_TRUSS_LOW + 0.28, 0.05, b.mat.aluminumDark, { collide: false });
  // NET baskets (one per alliance half): floor + side walls catch ALGAE.
  for (const a of ['blue', 'red'] as Alliance[]) {
    const y0 = a === 'blue' ? C.CENTER_Y + 0.05 : C.CENTER_Y - 0.05 - C.NET_LENGTH;
    const yc = y0 + C.NET_LENGTH / 2;
    b.box(x, yc, C.NET_LOW - 0.02, C.NET_LOW, C.BARGE_DEPTH, C.NET_LENGTH, 0, b.mat.steel, { invisible: true });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(C.BARGE_DEPTH, C.NET_LENGTH), netMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.copy(b.frame.toWorld(x, yc, C.NET_LOW));
    b.add(floor);
    for (const dx of [-hd, hd]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(C.NET_LENGTH, C.BARGE_TOP - C.NET_LOW), netMat);
      wall.rotation.y = Math.PI / 2;
      wall.position.copy(b.frame.toWorld(x + dx, yc, (C.NET_LOW + C.BARGE_TOP) / 2));
      b.add(wall);
    }
    b.box(x, yc, C.BARGE_TOP - 0.04, C.BARGE_TOP, C.BARGE_DEPTH + 0.1, C.NET_LENGTH, 0, a === 'blue' ? b.mat.blueGlow : b.mat.redGlow, { collide: false, castShadow: false });
    // Cages
    for (const cg of cages(a)) buildCage(b, cg.x, cg.y, cg.deep, a);
  }
}

function buildCage(b: FieldBuilder, x: number, y: number, deep: boolean, a: Alliance) {
  const bottom = deep ? C.DEEP_BOTTOM : C.SHALLOW_BOTTOM;
  const top = bottom + C.CAGE_H;
  const hw = C.CAGE_W / 2;
  const m = a === 'blue' ? b.mat.blue : b.mat.red;
  for (const [dx, dy] of [
    [-hw, -hw],
    [hw, -hw],
    [-hw, hw],
    [hw, hw],
  ]) {
    b.cylinder(x + dx, y + dy, bottom, top, 0.0167, b.mat.aluminum, { collide: false });
  }
  b.box(x, y, top - 0.03, top, C.CAGE_W, C.CAGE_W, 0, m, { collide: false });
  b.box(x, y, bottom, bottom + 0.03, C.CAGE_W, C.CAGE_W, 0, m, { collide: false });
  // Chain up to the truss
  b.cylinder(x, y, top, C.BARGE_TRUSS_LOW, 0.008, b.mat.chain, { collide: false });
  // Solid collider for the cage body (deep cages are a real obstacle)
  b.box(x, y, bottom, top, C.CAGE_W, C.CAGE_W, 0, b.mat.steel, { invisible: true });
}
