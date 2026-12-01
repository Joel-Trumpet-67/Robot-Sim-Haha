import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hexLathe, holeTexture, netMaterial, sign, tube } from '../../field/details';
import type { FieldBuilder } from '../../field/FieldBuilder';
import { markerTexture, textPanel } from '../../render/decals';
import type { Alliance } from '../types';
import * as C from './constants';
import { cages, faceFrame, reefCenter } from './geometry';

/*
 * REEFSCAPE field, modeled on the 2025 game manual figures (section 5): charcoal REEF bases with
 * a gray trough, AprilTags and an alliance-lit core, violet BRANCH pipes; the BARGE as a gray
 * trough beam on three lattice towers holding the two NETS, with alliance-colored ribs and the
 * CAGES on chains; sheet-metal PROCESSORS and CORAL STATIONS.
 */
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
  M = makeMats(b);
  for (const a of ['blue', 'red'] as Alliance[]) {
    buildReef(b, a);
    buildProcessor(b, a);
    buildStations(b, a);
    buildAllianceEnd(b, a);
  }
  buildBarge(b);
}

type Mats = ReturnType<typeof makeMats>;
let M: Mats;

function makeMats(b: FieldBuilder) {
  const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    charcoal: std(0x34373c, 0.62, 0.3),
    trough: std(0x9ba1a8, 0.45, 0.6, { side: THREE.DoubleSide }),
    pipe: std(0xa63bd9, 0.34, 0.35),
    sheet: b.mat.sheetGray,
    darkSheet: std(0x2c3035, 0.55, 0.35),
    rail: std(0xc9ced4, 0.35, 0.75),
    glow: { blue: std(0x1f5fe0, 0.5, 0, { emissive: 0x1f5fe0, emissiveIntensity: 0.75 }), red: std(0xe8262e, 0.5, 0, { emissive: 0xe8262e, emissiveIntensity: 0.75 }) } as Record<Alliance, THREE.Material>,
    coat: { blue: std(0x1f55d0, 0.35, 0.35), red: std(0xcc2229, 0.35, 0.35) } as Record<Alliance, THREE.Material>,
    net: netMaterial(0x111214, 0.04),
    mesh: netMaterial(0x1b1d20, 0.07, 0.9),
    poly: b.mat.polycarb,
  };
}

const allianceMat = (b: FieldBuilder, a: Alliance) => (a === 'blue' ? b.mat.blue : b.mat.red);

// ------------------------------------------------------------------------------------- REEF

function buildReef(b: FieldBuilder, a: Alliance) {
  const c = reefCenter(a);
  const rot = a === 'blue' ? Math.PI : 0;
  const R = (ap: number) => ap / Math.cos(Math.PI / 6); // corner radius for an apothem
  const at = (h: number) => b.frame.toWorld(c.x, c.y, h);
  const ap = C.REEF_APOTHEM;
  // Charcoal base (collider) with lighter corner posts
  b.prism(hexPoints(c.x, c.y, ap, rot), 0, C.TROUGH_H - 0.08, M.charcoal);
  for (const [px, py] of hexPoints(c.x, c.y, ap + 0.004, rot)) b.cylinder(px, py, 0, C.TROUGH_H - 0.08, 0.025, M.trough, { collide: false });
  // L1 trough (5.3, figure 5-7): front edge at 18", angled surface down to the inner wall
  const trough = hexLathe(
    [
      [R(ap + 0.004), C.TROUGH_H - 0.09],
      [R(ap + 0.004), C.TROUGH_H + 0.008],
      [R(ap - 0.015), C.TROUGH_H + 0.008],
      [R(ap - 0.13), C.TROUGH_H - 0.065],
      [R(ap - 0.15), C.TROUGH_H + 0.1],
    ],
    M.trough,
  );
  trough.position.copy(at(0));
  b.add(trough);
  // Alliance-lit core (the REEF glows in its alliance color) under a gray center frame
  const deck = new THREE.Mesh(new THREE.CircleGeometry(R(ap - 0.15), 6), M.glow[a]);
  deck.rotation.x = -Math.PI / 2;
  deck.rotation.z = Math.PI / 2;
  deck.position.copy(at(C.TROUGH_H + 0.08));
  b.add(deck);
  const core = hexLathe(
    [
      [R(0.24), 0],
      [R(0.07), 0.4],
      [0.001, 0.42],
    ],
    M.trough,
  );
  core.position.copy(at(C.TROUGH_H + 0.08));
  b.add(core);
  // AprilTags on every face
  for (let k = 0; k < 6; k++) {
    const f = faceFrame(a, k);
    sign(b, markerTexture(100 + k + (a === 'blue' ? 0 : 10)), 0.2, 0.2, f.c.x + f.nx * (ap + 0.004), f.c.y + f.ny * (ap + 0.004), 0.22, f.ang);
  }
  // BRANCH pipes, merged into one mesh per REEF
  const parts: THREE.BufferGeometry[] = [];
  const pipe = (p: THREE.Vector3, q: THREE.Vector3) => {
    const len = p.distanceTo(q);
    const g = new THREE.CylinderGeometry(C.PIPE_R, C.PIPE_R, len, 12, 1, false);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
    parts.push(g.toNonIndexed());
  };
  const joint = (p: THREE.Vector3) => {
    const g = new THREE.SphereGeometry(C.PIPE_R, 12, 8);
    g.translate(p.x, p.y, p.z);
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
      pipe(P(postR, C.TROUGH_H + 0.06), P(postR, 1.42));
      const span = (C.BRANCH_TIP_R - postR) / ca;
      for (const top of [C.L2_TOP, C.L3_TOP]) {
        const base = P(postR, top - span * sa);
        pipe(base, P(C.BRANCH_TIP_R, top));
        joint(base);
      }
      const l4base = P(C.L4_R, 1.58);
      pipe(P(postR, 1.42), l4base);
      pipe(l4base, P(C.L4_R, C.L4_TOP));
      joint(P(postR, 1.42));
      joint(l4base);
    }
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, M.pipe);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  b.add(mesh);
}

// --------------------------------------------------------------------- PROCESSOR / STATIONS

/** PROCESSOR (5.5): dark panel with a rounded 28"×20" opening, mesh panels and a tag above. */
function buildProcessor(b: FieldBuilder, a: Alliance) {
  const px = a === 'blue' ? C.PROCESSOR_X : L - C.PROCESSOR_X;
  const py = a === 'blue' ? 0 : W;
  const out = a === 'blue' ? -1 : 1; // outward (away from field)
  const facing = a === 'blue' ? Math.PI / 2 : -Math.PI / 2; // toward the field
  const vis = { collide: false } as const;
  const w = C.PROCESSOR_W;
  // Housing behind the pocket
  b.box(px, py + out * (C.PROCESSOR_DEPTH + 0.15), 0, 0.95, w + 0.5, 0.3, 0, M.darkSheet);
  b.box(px, py + out * (C.PROCESSOR_DEPTH * 0.5), 0, 0.02, w + 0.2, C.PROCESSOR_DEPTH, 0, M.sheet, vis);
  // Front plate with the rounded opening, in the guardrail plane
  const pw = 1.05;
  const ph = 0.92;
  const shape = new THREE.Shape();
  shape.moveTo(-pw / 2, 0);
  shape.lineTo(pw / 2, 0);
  shape.lineTo(pw / 2, ph);
  shape.lineTo(-pw / 2, ph);
  shape.closePath();
  const hole = new THREE.Path();
  const r = 0.06;
  const x0 = -w / 2;
  const x1 = w / 2;
  const y0 = C.PROCESSOR_OPEN_LOW;
  const y1 = C.PROCESSOR_OPEN_HIGH;
  hole.moveTo(x0 + r, y0);
  hole.lineTo(x1 - r, y0);
  hole.quadraticCurveTo(x1, y0, x1, y0 + r);
  hole.lineTo(x1, y1 - r);
  hole.quadraticCurveTo(x1, y1, x1 - r, y1);
  hole.lineTo(x0 + r, y1);
  hole.quadraticCurveTo(x0, y1, x0, y1 - r);
  hole.lineTo(x0, y0 + r);
  hole.quadraticCurveTo(x0, y0, x0 + r, y0);
  shape.holes.push(hole);
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 4 }), M.darkSheet);
  plate.position.copy(b.frame.toWorld(px, py + out * 0.005, 0));
  plate.rotation.y = facing - Math.PI / 2;
  plate.castShadow = true;
  b.add(plate);
  // Mesh panels on an aluminum frame above, with the AprilTag
  for (const dx of [-0.52, 0, 0.52]) b.box(px + dx, py + out * 0.03, ph, 1.62, 0.04, 0.04, 0, M.rail, vis);
  for (const h of [ph, 1.27, 1.6]) b.box(px, py + out * 0.03, h, h + 0.03, 1.08, 0.03, 0, M.rail, vis);
  for (const dx of [-0.26, 0.26]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66), M.mesh);
    m.position.copy(b.frame.toWorld(px + dx, py + out * 0.03, (ph + 1.6) / 2 + 0.015));
    m.rotation.y = facing - Math.PI / 2;
    b.add(m);
  }
  sign(b, markerTexture(120 + (a === 'blue' ? 0 : 1)), 0.2, 0.2, px, py - out * 0.002, 1.2, facing);
  b.box(px, py + out * 0.01, ph + 0.04, ph + 0.09, w, 0.02, 0, allianceMat(b, a), vis);
}

/** CORAL STATIONS (5.7): gray chute housings in the corners with the 76"-wide feed slot. */
function buildStations(b: FieldBuilder, a: Alliance) {
  const blueCuts: [P2, P2][] = [
    [[C.STATION_CUT_X, 0], [0, C.STATION_CUT_Y]],
    [[0, W - C.STATION_CUT_Y], [C.STATION_CUT_X, W]],
  ];
  const vis = { collide: false } as const;
  for (const [i, [p0, q0]] of blueCuts.entries()) {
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
    // (nx, ny) points outward: the chute housing sits behind the wall
    const h = Math.atan2(dy, dx);
    const facing = Math.atan2(-ny, -nx);
    const top = C.STATION_OPENING_H + 0.95;
    b.box(mx + nx * 0.4, my + ny * 0.4, C.STATION_OPENING_H - 0.05, top, len * 0.92, 0.6, h, M.sheet, vis);
    b.box(mx + nx * 0.4, my + ny * 0.4, top, top + 0.03, len * 0.95, 0.66, h, M.rail, vis);
    // Sloped chute floor behind the slot
    const chute = new THREE.Mesh(new THREE.BoxGeometry(len * 0.88, 0.015, 0.75), M.darkSheet);
    chute.position.copy(b.frame.toWorld(mx + nx * 0.36, my + ny * 0.36, C.STATION_OPENING_H + 0.28));
    chute.rotation.order = 'YXZ';
    chute.rotation.y = h;
    chute.rotation.x = 0.6;
    b.add(chute);
    // Field face: slot, polycarb window above, AprilTag, alliance trim
    const fx = mx - nx * 0.004;
    const fy = my - ny * 0.004;
    sign(b, holeTexture(), len * 0.85, 0.18, fx, fy, C.STATION_OPENING_H + 0.09, facing);
    b.box(mx + nx * 0.02, my + ny * 0.02, C.STATION_OPENING_H + 0.2, top - 0.05, len * 0.86, 0.012, h, M.poly, { collide: false, castShadow: false });
    sign(b, markerTexture(130 + i + (a === 'blue' ? 0 : 5)), 0.2, 0.2, fx, fy, top - 0.2, facing);
    b.box(mx + nx * 0.01, my + ny * 0.01, C.STATION_OPENING_H - 0.04, C.STATION_OPENING_H, len * 0.86, 0.03, h, allianceMat(b, a), vis);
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
    b.box(wallX - s * 0.2, y, 0.78, 0.82, 0.32, 1.75, heading, b.mat.aluminum, vis);
    b.box(wallX - s * 0.2, y, 0, 0.78, 0.04, 1.65, heading, b.mat.steel, vis);
  }
  b.box(wallX - s * 0.3, W / 2, 3.2, 3.3, 0.25, W + 1.5, heading, b.mat.aluminumDark, { collide: false, castShadow: false });
}

// ------------------------------------------------------------------------------------ BARGE

const PLATE_LOW = 2.0; // bottom of the BARGE side plates (est. from figure 5-9)

/**
 * BARGE (5.4): a gray trough beam spanning the field on lattice towers outside each guardrail
 * and at mid-field. The NETS hang inside it (lowest point 76"), shaped by alliance-colored ribs;
 * CAGES hang on chains from cross straps at the 62" truss line.
 */
function buildBarge(b: FieldBuilder) {
  const x = C.CENTER_X;
  const hd = C.BARGE_DEPTH / 2;
  const y0 = -0.4;
  const y1 = W + 0.4;
  const vis = { collide: false } as const;
  // Towers: one outside each guardrail (with a raked leg) and one at mid-field.
  for (const [y, out] of [
    [y0, -1],
    [y1, 1],
  ] as const) {
    b.trussTower(x, y, 0, C.BARGE_TOP + 0.04, 0.3, 0, b.mat.aluminum);
    b.add(tube(b.frame.toWorld(x, y + out * 0.15, 1.25), b.frame.toWorld(x, y + out * 1.0, 0.02), 0.03, b.mat.aluminum));
    b.box(x, y, 0, 0.012, 0.5, 0.5, 0, b.mat.aluminumDark, vis);
  }
  b.trussTower(x, C.CENTER_Y, 0, PLATE_LOW, 0.3, 0, b.mat.aluminum);
  b.box(x, C.CENTER_Y, 0, PLATE_LOW, 0.3, 0.3, 0, b.mat.aluminum, { invisible: true });
  b.box(x, C.CENTER_Y, 0, 0.012, 0.5, 0.5, 0, b.mat.aluminumDark, vis);
  // Side plates + top rails. Colliders cover the 62" truss line up to the rail so ALGAE must
  // be lobbed over the near rail into the NET.
  for (const dx of [-hd, hd]) {
    b.box(x + dx, W / 2, C.BARGE_TRUSS_LOW, C.BARGE_TOP, 0.03, y1 - y0, 0, b.mat.steel, { invisible: true });
    b.box(x + dx, W / 2, PLATE_LOW, C.BARGE_TOP - 0.03, 0.025, y1 - y0, 0, M.sheet, vis);
    b.box(x + dx, W / 2, C.BARGE_TOP - 0.03, C.BARGE_TOP, 0.07, y1 - y0, 0, M.rail, vis);
    b.box(x + dx, W / 2, PLATE_LOW - 0.03, PLATE_LOW, 0.06, y1 - y0, 0, M.rail, vis);
  }
  // Open truss from the 62" line (5.4) up to the plates, with cross bars for the CAGE anchors
  const th = PLATE_LOW - C.BARGE_TRUSS_LOW;
  for (const dx of [-hd + 0.05, hd - 0.05]) b.trussBeam([x + dx, y0], [x + dx, y1], C.BARGE_TRUSS_LOW + th / 2, 0.1, th, b.mat.aluminum);
  for (const yy of C.CAGE_OFFSETS.flatMap((d) => [C.CENTER_Y + d, C.CENTER_Y - d])) b.box(x, yy, C.BARGE_TRUSS_LOW, C.BARGE_TRUSS_LOW + 0.04, C.BARGE_DEPTH - 0.1, 0.04, 0, M.rail, vis);
  for (const a of ['blue', 'red'] as Alliance[]) {
    const sgn = a === 'blue' ? 1 : -1;
    const n0 = C.CENTER_Y + sgn * 0.05;
    const n1 = C.CENTER_Y + sgn * (0.05 + C.NET_LENGTH);
    const yc = (n0 + n1) / 2;
    b.box(x, yc, C.NET_LOW - 0.02, C.NET_LOW, C.BARGE_DEPTH, C.NET_LENGTH, 0, b.mat.steel, { invisible: true });
    buildNet(b, x, Math.min(n0, n1), Math.max(n0, n1));
    // Alliance ribs under the net, both sides
    for (let i = 0; i < 5; i++) {
      const yy = n0 + sgn * (0.35 + i * 0.74);
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 12, Math.PI / 2), M.coat[a]);
        // Quarter arc from the plate bottom curving down and inward
        rib.position.copy(b.frame.toWorld(x + side * (hd - 0.2), yy, PLATE_LOW));
        rib.rotation.y = side > 0 ? 0 : Math.PI;
        rib.rotation.z = -Math.PI / 2;
        rib.castShadow = true;
        b.add(rib);
      }
    }
    // End shields (polycarbonate) at both ends of this NET
    for (const yy of [n0, n1]) {
      const shield = new THREE.Mesh(new THREE.ShapeGeometry(netProfileShape(hd)), M.poly);
      shield.position.copy(b.frame.toWorld(x, yy, 0));
      b.add(shield);
    }
    // AprilTag holders under the beam, one facing each alliance side
    const ty = C.CENTER_Y + sgn * C.CAGE_OFFSETS[1];
    for (const f of [0, Math.PI]) {
      const fx = x + Math.cos(f) * (hd + 0.02);
      b.box(fx - Math.cos(f) * 0.01, ty, PLATE_LOW - 0.3, PLATE_LOW, 0.02, 0.26, 0, M.rail, vis);
      sign(b, markerTexture(140 + (a === 'blue' ? 0 : 4) + (f ? 1 : 0)), 0.2, 0.2, fx, ty, PLATE_LOW - 0.15, f);
    }
    for (const cg of cages(a)) buildCage(b, cg.x, cg.y, cg.deep, a);
  }
  // Season signs on the plates at mid-field and at both ends
  const tex = textPanel('REEFSCAPE', { bg: '#f4f6f7', fg: '#11849a', w: 512, h: 128 });
  for (const f of [0, Math.PI])
    for (const yy of [C.CENTER_Y, 0.15, W - 0.15]) sign(b, tex, 0.8, 0.2, x + Math.cos(f) * (hd + 0.016), yy, (PLATE_LOW + C.BARGE_TOP) / 2, f);
}

/** Cross-section of a hanging NET: rails at the BARGE top, sagging to its lowest point. */
function netCurve(hd: number) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = -1 + (2 * i) / 16;
    pts.push(new THREE.Vector2(u * (hd - 0.03), C.NET_LOW + (C.BARGE_TOP - 0.04 - C.NET_LOW) * u * u));
  }
  return pts;
}

function netProfileShape(hd: number) {
  const s = new THREE.Shape(netCurve(hd));
  s.closePath();
  return s;
}

/** NET hammock: the sag curve swept along y ∈ [y0, y1]. UVs in meters for the mesh texture. */
function buildNet(b: FieldBuilder, x: number, y0: number, y1: number) {
  const curve = netCurve(C.BARGE_DEPTH / 2);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let arc = 0;
  for (let i = 0; i < curve.length; i++) {
    if (i) arc += curve[i].distanceTo(curve[i - 1]);
    for (const [j, y] of [y0, y1].entries()) {
      const w = b.frame.toWorld(x + curve[i].x, y, curve[i].y);
      pos.push(w.x, w.y, w.z);
      uv.push(arc, j * (y1 - y0));
    }
    if (i) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.add(new THREE.Mesh(g, M.net));
}

function buildCage(b: FieldBuilder, x: number, y: number, deep: boolean, a: Alliance) {
  const bottom = deep ? C.DEEP_BOTTOM : C.SHALLOW_BOTTOM;
  const top = bottom + C.CAGE_H;
  const hw = C.CAGE_W / 2 - 0.0167;
  const m = M.coat[a];
  // Welded frame: four 1" pipes between a top and a bottom plate (5.4.1)
  for (const [dx, dy] of [
    [-hw, -hw],
    [hw, -hw],
    [-hw, hw],
    [hw, hw],
  ]) {
    b.cylinder(x + dx, y + dy, bottom, top, 0.0167, m, { collide: false });
  }
  b.box(x, y, top - 0.012, top, C.CAGE_W, C.CAGE_W, 0, m, { collide: false });
  b.box(x, y, bottom, bottom + 0.012, C.CAGE_W, C.CAGE_W, 0, m, { collide: false });
  // Chain up to the truss line (deep CAGES hang on 19 links)
  const links = Math.max(2, Math.round((C.BARGE_TRUSS_LOW - top) / 0.045));
  const linkGeo = new THREE.TorusGeometry(0.014, 0.004, 4, 8);
  for (let i = 0; i < links; i++) {
    const l = new THREE.Mesh(linkGeo, b.mat.chain);
    l.position.copy(b.frame.toWorld(x, y, top + 0.02 + i * ((C.BARGE_TRUSS_LOW - top - 0.02) / links)));
    l.rotation.y = (i % 2) * (Math.PI / 2);
    b.add(l);
  }
  // Solid collider for the cage body (deep cages are a real obstacle)
  b.box(x, y, bottom, top, C.CAGE_W, C.CAGE_W, 0, b.mat.steel, { invisible: true });
}
