import * as THREE from 'three';
import { RAPIER } from '../../physics/Physics';
import type { FieldBuilder } from '../../field/FieldBuilder';
import type { Alliance } from '../types';
import * as C from './constants';

type P2 = [number, number];
const L = C.FIELD_LENGTH;
const W = C.FIELD_WIDTH;
const BLUE = '#2f74ff';
const RED = '#ff3b3b';
const TAPE = 0.0508;

/** HUB light materials (rules switch them for active/inactive). Rebuilt with each field. */
export const hubLights: Partial<Record<Alliance, THREE.MeshStandardMaterial>> = {};

/** Blue-side point → alliance side. */
const P = (a: Alliance, x: number, y: number): P2 => (a === 'blue' ? [x, y] : C.rot(x, y));

/** Bump lanes (y ranges) beside the hub. */
export function bumpLanes(): [number, number][] {
  return [
    [C.TRENCH_W, C.CENTER_Y - C.HUB_SIZE / 2],
    [C.CENTER_Y + C.HUB_SIZE / 2, W - C.TRENCH_W],
  ];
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
    const x = a === 'blue' ? C.ALLIANCE_ZONE : L - C.ALLIANCE_ZONE;
    line([[x, 0], [x, W]], col, false, TAPE * 1.2);
    // Depot outline
    const d0 = P(a, 0, C.DEPOT_Y - C.DEPOT_W / 2);
    const d1 = P(a, C.DEPOT_D, C.DEPOT_Y + C.DEPOT_W / 2);
    line([[d0[0], d0[1]], [d1[0], d0[1]], [d1[0], d1[1]], [d0[0], d1[1]]], col, true);
    // Tower keep-out outline
    const t0 = P(a, 0, C.TOWER_Y - C.TOWER_W / 2);
    const t1 = P(a, C.TOWER_D, C.TOWER_Y + C.TOWER_W / 2);
    line([[t0[0], t0[1]], [t1[0], t0[1]], [t1[0], t1[1]], [t0[0], t1[1]]], col, true);
  }
}

export function buildRebuiltField(b: FieldBuilder) {
  b.carpet((ctx) => drawMarkings(ctx));
  b.perimeter(
    [
      [0, 0],
      [L, 0],
      [L, W],
      [0, W],
    ],
    (i) => (i === 1 || i === 3 ? { height: C.ALLIANCE_WALL_HEIGHT, style: 'alliance' } : { height: C.GUARDRAIL_HEIGHT, style: 'guardrail' }),
  );
  for (const a of ['blue', 'red'] as Alliance[]) {
    buildHub(b, a);
    buildBumpsAndTrenches(b, a);
    buildTower(b, a);
    buildDepot(b, a);
    buildOutpost(b, a);
    buildAllianceEnd(b, a);
  }
}

function mat(b: FieldBuilder, a: Alliance) {
  return a === 'blue' ? b.mat.blue : b.mat.red;
}

const netMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });

function buildHub(b: FieldBuilder, a: Alliance) {
  const [hx, hy] = P(a, C.HUB_X, C.CENTER_Y);
  const s = C.HUB_SIZE;
  const t = 0.05;
  // Four walls (hollow box) up to the opening
  b.box(hx + s / 2 - t / 2, hy, 0, C.HUB_OPEN_H, t, s, 0, b.mat.whitePanel);
  b.box(hx - s / 2 + t / 2, hy, 0, C.HUB_OPEN_H, t, s, 0, b.mat.whitePanel);
  b.box(hx, hy + s / 2 - t / 2, 0, C.HUB_OPEN_H, s, t, 0, b.mat.whitePanel);
  b.box(hx, hy - s / 2 + t / 2, 0, C.HUB_OPEN_H, s, t, 0, b.mat.whitePanel);
  // Inner floor funnel (visual) and alliance stripes
  b.box(hx, hy, 0.5, 0.52, s - 0.1, s - 0.1, 0, b.mat.steel, { collide: false });
  b.box(hx, hy, C.HUB_OPEN_H - 0.32, C.HUB_OPEN_H - 0.26, s + 0.01, s + 0.01, 0, mat(b, a), { collide: false });
  // Hexagonal top rim with status lights
  const ring = new THREE.Mesh(new THREE.TorusGeometry(C.HUB_OPEN_R + 0.04, 0.035, 8, 6), (hubLights[a] = new THREE.MeshStandardMaterial({ color: a === 'blue' ? 0x2f74ff : 0xff3b3b, emissive: a === 'blue' ? 0x2f74ff : 0xff3b3b, emissiveIntensity: 1.6 })));
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(b.frame.toWorld(hx, hy, C.HUB_OPEN_H + 0.02));
  b.add(ring);
  // Back net on the neutral-zone side (blocks shots from the wrong side)
  const back = a === 'blue' ? 1 : -1;
  const net = new THREE.Mesh(new THREE.PlaneGeometry(s, 1.1), netMat);
  net.rotation.y = Math.PI / 2;
  net.position.copy(b.frame.toWorld(hx + back * (s / 2), hy, C.HUB_OPEN_H + 0.55));
  b.add(net);
  b.box(hx + back * (s / 2), hy, C.HUB_OPEN_H, C.HUB_OPEN_H + 1.1, 0.03, s, 0, b.mat.steel, { invisible: true });
  for (const dy of [-s / 2, s / 2]) b.cylinder(hx + back * (s / 2), hy + dy, C.HUB_OPEN_H, C.HUB_OPEN_H + 1.12, 0.025, b.mat.aluminum, { collide: false });
}

/** 15° bump: trapezoid profile along x, extruded across the lane (y). */
function bump(b: FieldBuilder, x: number, y0: number, y1: number, a: Alliance) {
  const run = C.BUMP_H / Math.tan((15 * Math.PI) / 180);
  const half = C.BUMP_D / 2;
  const topHalf = Math.max(0.04, half - run);
  const h = Math.min(C.BUMP_H, (half - topHalf) * Math.tan((15 * Math.PI) / 180));
  const prof: [number, number][] = [
    [-half, 0],
    [half, 0],
    [topHalf, h],
    [-topHalf, h],
  ];
  const shape = new THREE.Shape(prof.map(([px, ph]) => new THREE.Vector2(px, ph)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  // shape XY = (field x offset, height); extrude along +Z = field +y.
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const pts: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const w = b.frame.toWorld(x + pos.getX(i), y0 + pos.getZ(i), pos.getY(i));
    pos.setXYZ(i, w.x, w.y, w.z);
    pts.push(w.x, w.y, w.z);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(b, a));
  m.receiveShadow = true;
  m.castShadow = true;
  b.add(m);
  const desc = RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
  if (desc) b.fieldCollider(desc, 0.6, 0);
}

function buildBumpsAndTrenches(b: FieldBuilder, a: Alliance) {
  const [x] = P(a, C.HUB_X, 0);
  for (const [y0, y1] of bumpLanes()) bump(b, x, y0, y1, a);
  // Trenches: an overhead arm from the guardrail to the bump with 22.25" clearance.
  for (const [y0, y1] of [
    [0, C.TRENCH_W],
    [W - C.TRENCH_W, W],
  ]) {
    const yc = (y0 + y1) / 2;
    b.box(x, yc, C.TRENCH_CLEAR, C.TRENCH_H, C.TRENCH_D, y1 - y0, 0, b.mat.aluminumDark);
    b.box(x, yc, C.TRENCH_H - 0.06, C.TRENCH_H, C.TRENCH_D + 0.02, y1 - y0 + 0.02, 0, mat(b, a), { collide: false });
    const inner = y0 === 0 ? y1 : y0;
    for (const dx of [-C.TRENCH_D / 2 + 0.05, C.TRENCH_D / 2 - 0.05]) b.box(x + dx, inner, 0, C.TRENCH_CLEAR, 0.08, 0.08, 0, b.mat.aluminum);
  }
}

function buildTower(b: FieldBuilder, a: Alliance) {
  const vis = { collide: false } as const;
  const wall = (fx: number, fy: number): P2 => P(a, fx, fy);
  const h = a === 'blue' ? 0 : Math.PI;
  // Side walls protruding from the alliance wall
  for (const side of [-1, 1]) {
    const [x, y] = wall(C.TOWER_D / 2, C.TOWER_Y + side * (C.TOWER_W / 2));
    b.box(x, y, 0, C.TOWER_H, C.TOWER_D, 0.05, h, b.mat.whitePanel);
  }
  const [bx, by] = wall(C.TOWER_D / 2, C.TOWER_Y);
  b.box(bx, by, 0, 0.008, C.TOWER_D, C.TOWER_W - 0.1, h, b.mat.diamondPlate, vis);
  const [tx, ty] = wall(C.TOWER_D / 2, C.TOWER_Y);
  b.box(tx, ty, C.TOWER_H - 0.08, C.TOWER_H, C.TOWER_D, C.TOWER_W, h, mat(b, a), vis);
  // Uprights + rungs
  for (const side of [-1, 1]) {
    const [ux, uy] = wall(C.RUNG_X, C.TOWER_Y + side * (C.UPRIGHT_SPACING / 2));
    b.box(ux, uy, 0, C.UPRIGHT_H, 0.09, 0.04, h, b.mat.aluminum);
  }
  const rungLen = C.UPRIGHT_SPACING + 2 * inches(5.875);
  for (const rh of C.RUNG_H) {
    const [p0x, p0y] = wall(C.RUNG_X, C.TOWER_Y - rungLen / 2);
    const [p1x, p1y] = wall(C.RUNG_X, C.TOWER_Y + rungLen / 2);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, rungLen, 12), b.mat.chain);
    m.position.copy(b.frame.toWorld((p0x + p1x) / 2, (p0y + p1y) / 2, rh));
    m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    b.add(m);
  }
  // Support braces back to the wall
  for (const side of [-1, 1]) {
    const [s0x, s0y] = wall(0, C.TOWER_Y + side * (C.UPRIGHT_SPACING / 2));
    const [s1x, s1y] = wall(C.RUNG_X, C.TOWER_Y + side * (C.UPRIGHT_SPACING / 2));
    b.beam([s0x, s0y], [s1x, s1y], 0.72, 1.1, 0.04, b.mat.aluminumDark, vis);
  }
}

function inches(v: number) {
  return v * 0.0254;
}

function buildDepot(b: FieldBuilder, a: Alliance) {
  const vis = { collide: false } as const;
  for (const [fx0, fy0, fx1, fy1] of [
    [0, C.DEPOT_Y - C.DEPOT_W / 2, C.DEPOT_D, C.DEPOT_Y - C.DEPOT_W / 2],
    [0, C.DEPOT_Y + C.DEPOT_W / 2, C.DEPOT_D, C.DEPOT_Y + C.DEPOT_W / 2],
    [C.DEPOT_D, C.DEPOT_Y - C.DEPOT_W / 2, C.DEPOT_D, C.DEPOT_Y + C.DEPOT_W / 2],
  ]) {
    const p = P(a, fx0, fy0);
    const q = P(a, fx1, fy1);
    b.beam(p, q, 0, 0.028, 0.076, b.mat.steel, vis);
  }
}

function buildOutpost(b: FieldBuilder, a: Alliance) {
  const [x, y] = P(a, -0.35, C.OUTPOST_Y);
  const h = a === 'blue' ? 0 : Math.PI;
  b.box(x, y, 0, 1.3, 0.6, 0.95, h, b.mat.whitePanel, { collide: false });
  const [ox, oy] = P(a, -0.02, C.OUTPOST_Y);
  b.box(ox, oy, C.OUTPOST_FEED_H - 0.03, C.OUTPOST_FEED_H, 0.05, 0.85, h, mat(b, a), { collide: false });
  b.box(ox, oy, C.OUTPOST_FEED_H + 0.18, C.OUTPOST_FEED_H + 0.22, 0.05, 0.85, h, mat(b, a), { collide: false });
  b.box(ox, oy, 0.05, 0.25, 0.04, 0.8, h, b.mat.steel, { collide: false });
}

function buildAllianceEnd(b: FieldBuilder, a: Alliance) {
  const wallX = a === 'blue' ? 0 : L;
  const s = a === 'blue' ? 1 : -1;
  const heading = a === 'blue' ? 0 : Math.PI;
  const vis = { collide: false } as const;
  b.box(wallX - s * 0.08, W / 2, C.ALLIANCE_WALL_HEIGHT, C.ALLIANCE_WALL_HEIGHT + 0.08, 0.1, W, heading, a === 'blue' ? b.mat.blueGlow : b.mat.redGlow, vis);
  for (const dy of [2.1, 0, -2.1]) {
    const y = a === 'blue' ? C.CENTER_Y + dy : C.CENTER_Y - dy;
    b.box(wallX - s * 0.36, y, 0.78, 0.82, 0.36, 1.3, heading, b.mat.blackPlastic, vis);
    b.box(wallX - s * 0.36, y, 0, 0.78, 0.3, 1.2, heading, b.mat.steel, vis);
  }
  b.box(wallX - s * 0.3, W / 2, 3.2, 3.3, 0.25, W + 1.5, heading, b.mat.aluminumDark, { collide: false, castShadow: false });
}
