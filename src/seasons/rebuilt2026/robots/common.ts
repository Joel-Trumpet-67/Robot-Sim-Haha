import * as THREE from 'three';
import { inches } from '../../../util/units';
import { boltHeads, boltRow, circle, cncPlate, cord, M, motor, plate, rollerAssembly, roundedRect, spurGear, tube, zCylinder, type P2 } from '../../../robot/parts';
import { sectorGear } from '../../../robot/graphics';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { RobotModel } from '../../../robot/RobotModel';
import type { RobotDefinition } from '../../../robot/types';
import { textPanel } from '../../../render/decals';
import { intakeAngle, rollerAt, type IntakeSpec } from '../../../robot/mech/intake';
import { FUEL_R } from '../constants';
import type { DrumShooter, RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';

/*
 * REBUILT robot building blocks. Each mechanism model is built from the SAME spec object the
 * mechanism simulation uses (src/robot/mech + ../mechanisms.ts), so the rollers a FUEL touches,
 * the path it rides and the exit it leaves from are where the model draws them.
 * Robot frame: x forward, y up, z right.
 */

export const BUMPER_T = inches(3.25);
export const BUMPER_BOTTOM = inches(1.5);
export const BUMPER_TOP = inches(6);
export const R = FUEL_R;
/** Max model height for robots that drive under the TRENCH (22.25" clearance). */
export const TRENCH_FIT = inches(21.5);

export const modeledOn = (team: string, name?: string) =>
  `Modeled on Team ${team}'s 2026 robot${name ? ` ${name}` : ''} from the team's CAD, technical binder and photos (sources in docs/ROBOT_REFERENCES.md). Simplified for the game; not an exact reproduction.`;

type BumperFields = 'bumperThickness' | 'bumperBottom' | 'bumperTop';
/** Season defaults for the bumper; a robot built from its own CAD may give its measured values. */
export function def2026(d: Omit<RobotDefinition<RebuiltMech>, 'season' | BumperFields> & Partial<Pick<RobotDefinition<RebuiltMech>, BumperFields>>): RobotDefinition<RebuiltMech> {
  return { season: 'rebuilt-2026', bumperThickness: BUMPER_T, bumperBottom: BUMPER_BOTTOM, bumperTop: BUMPER_TOP, ...d };
}

const IN = inches;

// ---------------------------------------------------------------------------------------------
// Small parts

/** Roller along z (axle + covering), optionally a row of compliant wheels instead of a sleeve. */
export function roller(r: number, len: number, color: number, wheels = 0, wheelColor = color): THREE.Group {
  const g = new THREE.Group();
  g.add(zCylinder(IN(0.25), len + IN(0.6), M.alu(), 8));
  if (wheels > 0) {
    for (let k = 0; k < wheels; k++) {
      const w = zCylinder(r, IN(0.9), M.plastic(wheelColor, 0.8), 12);
      w.position.z = wheels === 1 ? 0 : -len / 2 + IN(0.5) + (k * (len - IN(1))) / (wheels - 1);
      g.add(w);
    }
    g.add(zCylinder(r * 0.45, len, M.plastic(color, 0.6), 10));
  } else g.add(zCylinder(r, len, M.plastic(color, 0.6), 18));
  return g;
}

/** Rack (toothed strip) lying in the x/y plane, teeth on top, centered at z. */
export function rack(len: number, h: number, mat: THREE.Material, pitch = IN(0.31)): THREE.Mesh {
  const pts: P2[] = [[0, 0], [len, 0]];
  const n = Math.floor(len / pitch);
  for (let i = n; i >= 0; i--) {
    const x = i * pitch;
    pts.push([Math.min(len, x + pitch * 0.25), h], [x, h + pitch * 0.45]);
  }
  return plate(pts, [], IN(0.25), mat, 0);
}

/** Arc band outline (x/y plane) from angle a0 to a1 between radii r0 and r1. */
export function arcBand(r0: number, r1: number, a0: number, a1: number, n = 12): P2[] {
  const pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([Math.cos(a) * r1, Math.sin(a) * r1]);
  }
  for (let i = n; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([Math.cos(a) * r0, Math.sin(a) * r0]);
  }
  return pts;
}

/** Plate with a grid of round lightening holes inset from a rectangle (x0..x1, y0..y1). */
export function pocketPlate(x0: number, x1: number, y0: number, y1: number, mat: THREE.Material, nx = 3, ny = 1, t = IN(0.19)): THREE.Mesh {
  const holes: P2[][] = [];
  const w = (x1 - x0) / nx;
  const h = (y1 - y0) / ny;
  const r = Math.min(w, h) * 0.3;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) holes.push(circle(x0 + w * (i + 0.5), y0 + h * (j + 0.5), r, 14));
  return plate(roundedRect((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, IN(0.4)), holes, t, mat);
}

/** Truss plate (zig-zag triangular pockets) in the x/y plane. */
export function trussPlate(x0: number, x1: number, y0: number, y1: number, mat: THREE.Material, cells = 5, web = IN(0.6)): THREE.Mesh {
  const holes: P2[][] = [];
  const w = (x1 - x0) / cells;
  const lo = y0 + web;
  const hi = y1 - web;
  for (let i = 0; i < cells; i++) {
    const a = x0 + i * w;
    const b = a + w;
    holes.push([[a + web * 1.2, lo], [(a + b) / 2, hi - web * 0.6], [b - web * 1.2, lo]]);
    if (i < cells - 1) holes.push([[(a + b) / 2 + web * 1.2, hi], [b + w / 2 - web * 1.2, hi], [b, lo + web * 0.6]]);
  }
  return plate([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], holes, IN(0.12), mat, 0);
}

/** Voronoi-style pocketed plate (irregular triangles), for 2056/5000-like side plates. */
export function voronoiPlate(outline: P2[], mat: THREE.Material, seed = 3, t = IN(0.19), cells = 9): THREE.Mesh {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const inside = (x: number, y: number) => {
    let c = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [xi, yi] = outline[i];
      const [xj, yj] = outline[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const holes: P2[][] = [];
  const gx = Math.max(2, Math.round(Math.sqrt((cells * (x1 - x0)) / (y1 - y0 || 1))));
  const gy = Math.max(1, Math.round(cells / gx));
  const cw = (x1 - x0) / gx;
  const ch = (y1 - y0) / gy;
  const web = IN(0.35);
  for (let i = 0; i < gx; i++)
    for (let j = 0; j < gy; j++) {
      const cx = x0 + cw * (i + 0.5) + (rnd() - 0.5) * cw * 0.2;
      const cy = y0 + ch * (j + 0.5) + (rnd() - 0.5) * ch * 0.2;
      const up = (i + j) % 2 === 0;
      const tri: P2[] = up
        ? [[cx - cw / 2 + web, cy - ch / 2 + web], [cx, cy + ch / 2 - web], [cx + cw / 2 - web, cy - ch / 2 + web]]
        : [[cx - cw / 2 + web, cy + ch / 2 - web], [cx + cw / 2 - web, cy + ch / 2 - web], [cx, cy - ch / 2 + web]];
      // Keep holes well inside the outline.
      if (tri.every(([x, y]) => inside(x, y) && inside(x + web, y) && inside(x - web, y) && inside(x, y + web) && inside(x, y - web))) {
        const area = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[2][0] - tri[0][0]) * (tri[1][1] - tri[0][1]);
        holes.push(area > 0 ? [tri[0], tri[2], tri[1]] : tri);
      }
    }
  return plate(outline, holes, t, mat);
}

/** Panel with a text decal on both faces (team / robot name graphics; no sponsor logos). */
export function textOn(parent: THREE.Object3D, text: string, w: number, h: number, x: number, y: number, z: number, ry: number, color = '#ffffff', font?: string) {
  const tex = textPanel(text, { fg: color, w: 512, h: Math.max(64, Math.round((512 * h) / w)), font });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide });
  const d = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  d.position.set(x, y, z);
  d.rotation.y = ry;
  d.userData.noShadow = true;
  parent.add(d);
  return d;
}

/** Tinted polycarbonate in a given shade. */
export function tint(color: number, opacity: number) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
}

// ---------------------------------------------------------------------------------------------
// Hopper shells

/** Framing on a hopper panel: aluminum rails around its edge, corner gussets, bolt heads (visual only). */
export interface PanelFrame {
  color?: number;
  /** Rail width in the panel plane. */
  rail?: number;
}

const PANEL_T = IN(0.12);

/**
 * Perimeter framing for a flat panel whose outline `pts` lies in the local x/y plane (thickness along z),
 * built on the side `out` (+1 = +z face). 3/4" x 3/8" powder-coated rails along every edge, flush with it;
 * triangular gussets in each corner, bolted (bolts only at the gussets, as on a real riveted/bolted frame).
 */
export function panelFrame(pts: P2[], out: 1 | -1, f: PanelFrame = {}): THREE.Group {
  const g = new THREE.Group();
  const rw = f.rail ?? IN(0.75);
  const rt = IN(0.375);
  const color = f.color ?? 0x2b2e33;
  const railMat = M.powder(color);
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const zRail = out * (PANEL_T / 2 + rt / 2);
  const gussetT = IN(0.09);
  const bolts: THREE.Vector3[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < IN(0.5)) continue;
    const dx = (b[0] - a[0]) / len;
    const dy = (b[1] - a[1]) / len;
    // Inward normal: toward the panel's centroid.
    let nx = -dy;
    let ny = dx;
    if ((cx - a[0]) * nx + (cy - a[1]) * ny < 0) [nx, ny] = [-nx, -ny];
    // Plain powder-coated rail (no drilled pattern: it is angle stock, not 2x1 tube).
    const r = new THREE.Mesh(new RoundedBoxGeometry(len, rw, rt, 2, IN(0.04)), railMat);
    r.position.set((a[0] + b[0]) / 2 + (nx * rw) / 2, (a[1] + b[1]) / 2 + (ny * rw) / 2, zRail);
    r.rotation.z = Math.atan2(dy, dx);
    g.add(r);
  }
  // Corner gussets (on top of the rails), legs along both edges; the only bolts on the frame are here.
  const gmat = M.powder(color);
  for (let i = 0; i < n; i++) {
    const v = pts[i];
    const p = pts[(i + n - 1) % n];
    const q = pts[(i + 1) % n];
    const lp = Math.hypot(p[0] - v[0], p[1] - v[1]);
    const lq = Math.hypot(q[0] - v[0], q[1] - v[1]);
    if (lp < IN(3) || lq < IN(3)) continue;
    const leg = Math.min(IN(1.9), lp / 3, lq / 3);
    const u: P2 = [(p[0] - v[0]) / lp, (p[1] - v[1]) / lp];
    const w: P2 = [(q[0] - v[0]) / lq, (q[1] - v[1]) / lq];
    const tri: P2[] = [v, [v[0] + u[0] * leg, v[1] + u[1] * leg], [v[0] + w[0] * leg, v[1] + w[1] * leg]];
    const gp = plate(tri, [], gussetT, gmat, 0);
    gp.position.z = out * (PANEL_T / 2 + rt + gussetT / 2);
    g.add(gp);
    for (const k of [0.32, 0.62]) {
      const bx = v[0] + (u[0] + w[0]) * leg * k * 0.5 + u[0] * leg * 0.15;
      const by = v[1] + (u[1] + w[1]) * leg * k * 0.5 + u[1] * leg * 0.15;
      bolts.push(new THREE.Vector3(bx, by, out * (PANEL_T / 2 + rt + gussetT)));
    }
  }
  if (bolts.length) g.add(boltHeads(bolts));
  return g;
}

/**
 * Hopper panel in the x/y plane at depth z: polycarbonate sheet in perimeter framing (rails, gussets,
 * bolts) on its outer face (away from the robot center line). `frame: false` for a bare sheet.
 */
export function wallXY(parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z: number, mat: THREE.Material, slant?: [number, number], frame: PanelFrame | false = {}) {
  const pts: P2[] = slant ? [[x0, y0], [x1, y0], [x1, slant[1]], [x0, slant[0]]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const p = plate(pts, [], PANEL_T, mat, 0);
  p.position.z = z;
  p.userData.noShadow = true;
  parent.add(p);
  if (frame) {
    const fr = panelFrame(pts, z < 0 ? -1 : 1, frame);
    fr.position.z = z;
    parent.add(fr);
  }
  return p;
}

/** Hopper panel in the z/y plane at x (framing on its outer face, away from the robot center). */
export function wallZY(parent: THREE.Object3D, z0: number, z1: number, y0: number, y1: number, x: number, mat: THREE.Material, frame: PanelFrame | false = {}) {
  const pts: P2[] = [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
  const p = plate(pts, [], PANEL_T, mat, 0);
  p.rotation.y = -Math.PI / 2;
  p.position.x = x;
  p.userData.noShadow = true;
  parent.add(p);
  if (frame) {
    // Rotated -π/2 about y, the panel's local +z points along world -x.
    const fr = panelFrame(pts, x < 0 ? 1 : -1, frame);
    fr.rotation.y = -Math.PI / 2;
    fr.position.x = x;
    parent.add(fr);
  }
  return p;
}

/** Edge rail (1x1 or 1x0.5 tube) between two points, any direction. */
export function rail(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, color: number, w = IN(0.75), h = IN(0.75)) {
  const d = new THREE.Vector3().subVectors(b, a);
  const t = tube(d.length(), h, w, color);
  t.position.copy(a).addScaledVector(d, 0.5);
  t.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
  parent.add(t);
  return t;
}

/** Rails along the 12 edges of a box. */
export function boxEdges(parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, w = IN(0.75), skipBottom = true) {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const ys = skipBottom ? [y1] : [y0, y1];
  for (const y of ys) {
    rail(parent, V(x0, y, z0), V(x1, y, z0), color, w, w);
    rail(parent, V(x0, y, z1), V(x1, y, z1), color, w, w);
    rail(parent, V(x0, y, z0), V(x0, y, z1), color, w, w);
    rail(parent, V(x1, y, z0), V(x1, y, z1), color, w, w);
  }
  for (const x of [x0, x1]) for (const z of [z0, z1]) rail(parent, V(x, y0, z), V(x, y1, z), color, w, w);
}

const wovenTex = new Map<number, { map: THREE.Texture; alpha: THREE.Texture }>();
/**
 * Knotted diamond-mesh netting (polyester cord): cords at ±45° with a knot at every crossing, shaded so the
 * cord reads round. Alpha-tested (not blended), so it sorts correctly over FUEL and casts real shadows.
 * UVs are in meters; `cell` is the mesh opening.
 */
export function wovenNet(color = 0x111214, cell = 0.05): THREE.Material {
  if (typeof document === 'undefined') return new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.4 });
  let t = wovenTex.get(cell);
  if (!t) {
    const S = 128;
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = c.height = S;
      return c;
    };
    const cm = mk();
    const ca = mk();
    const g = cm.getContext('2d')!;
    const a = ca.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    a.fillStyle = '#000';
    a.fillRect(0, 0, S, S);
    // Two diagonals per tile (one cell per tile along each diagonal), drawn 3x3 so the edges wrap.
    const strokes = (ctx: CanvasRenderingContext2D, w: number, style: string) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      for (let ox = -S; ox <= S; ox += S)
        for (let oy = -S; oy <= S; oy += S) {
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + S, oy + S);
          ctx.moveTo(ox + S, oy);
          ctx.lineTo(ox, oy + S);
          ctx.stroke();
        }
    };
    strokes(a, 9, '#fff');
    strokes(g, 9, '#5a5a5a');
    strokes(g, 4, '#bdbdbd'); // highlight down the cord's center
    // Knots at the crossings (tile center and corners).
    for (const [x, y] of [[S / 2, S / 2], [0, 0], [S, 0], [0, S], [S, S]]) {
      for (const [ctx, r, col] of [[a, 9, '#fff'], [g, 9, '#4a4a4a'], [g, 5, '#9a9a9a']] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const map = new THREE.CanvasTexture(cm);
    const alpha = new THREE.CanvasTexture(ca);
    for (const tx of [map, alpha]) {
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      // One tile = one diamond across: the diagonal spacing of the cords is `cell`.
      tx.repeat.set(1 / (cell * Math.SQRT2), 1 / (cell * Math.SQRT2));
      tx.anisotropy = 8;
    }
    map.colorSpace = THREE.SRGBColorSpace;
    t = { map, alpha };
    wovenTex.set(cell, t);
  }
  const col = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.05);
  return new THREE.MeshStandardMaterial({ color: col, map: t.map, alphaMap: t.alpha, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
}

/**
 * Edge of a net: a border rope along `edge`, grommet eyelets every ~3", and lacing cord zig-zagging from
 * the eyelets to anchor points (`anchor` maps an edge point to where it is tied, e.g. down onto a rail).
 */
export function netEdge(parent: THREE.Object3D, edge: THREE.Vector3[], anchor: (p: THREE.Vector3) => THREE.Vector3, closed: boolean, color = 0x111214) {
  const rope = M.plastic(color, 0.85);
  parent.add(cord(edge, IN(0.11), rope, closed));
  const eyes: THREE.Vector3[] = [];
  const segs = closed ? edge.length : edge.length - 1;
  for (let i = 0; i < segs; i++) eyes.push(...boltRow(edge[i], edge[(i + 1) % edge.length], IN(3), IN(0.8)));
  const lace: THREE.Vector3[] = [];
  const eyeMat = M.anodized(0x9aa1a9);
  for (let i = 0; i < eyes.length; i++) {
    const e = eyes[i];
    const ring = new THREE.Mesh(new THREE.TorusGeometry(IN(0.16), IN(0.045), 5, 10), eyeMat);
    ring.position.copy(e);
    ring.rotation.x = Math.PI / 2;
    parent.add(ring);
    // Lacing: eyelet -> anchor -> next eyelet (a continuous zig-zag).
    lace.push(e, anchor(i + 1 < eyes.length ? e.clone().lerp(eyes[i + 1], 0.5) : e));
  }
  if (lace.length > 2) parent.add(cord(lace.slice(0, -1), IN(0.04), M.plastic(0x1d1f23, 0.8)));
}

/**
 * Netting stretched over a rectangle at height y (slight sag), laced to the frame around it: border rope,
 * eyelets and lacing down `drop` onto the rails. With `m`, the net domes up over FUEL heaped above it
 * (driver 'heap' = top of the highest stored FUEL).
 */
export function netTop(parent: THREE.Object3D, x0: number, x1: number, z0: number, z1: number, y: number, sag = IN(0.8), cell = 0.05, m?: RobotModel, drop = IN(0.6)) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 16, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) / (x1 - x0)) * 2;
    const v = (pos.getY(i) / (z1 - z0)) * 2;
    // Unit dome; scale.z sets its height (negative = sagging).
    pos.setZ(i, Math.max(0, 1 - u * u) ** 0.6 * Math.max(0, 1 - v * v) ** 0.6);
    uv.setXY(i, uv.getX(i) * (x1 - x0), uv.getY(i) * (z1 - z0));
  }
  geo.computeVertexNormals();
  const n = new THREE.Mesh(geo, wovenNet(0x111214, cell));
  n.rotation.x = -Math.PI / 2;
  n.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  n.scale.z = -sag || 1e-3;
  parent.add(n);
  const V = (x: number, z: number) => new THREE.Vector3(x, y, z);
  netEdge(parent, [V(x0, z0), V(x1, z0), V(x1, z1), V(x0, z1)], (p) => p.clone().setY(y - drop), true);
  if (m) m.addDriver('heap', (top) => (n.scale.z = top > y - IN(1) ? Math.max(IN(0.5), top - y + IN(0.8)) : -sag || 1e-3));
  return n;
}

/**
 * Black netting over a convex outline (robot x/z points, around `c`) at height y, with a round
 * opening of radius `hole` at `c` (e.g. for a turret). The mesh runs in rings from the opening's
 * edge out to the outline, so both edges are clean; it sags between them and, with `m`, domes up
 * over FUEL heaped above it (driver 'heap'), tied down at the opening and at the outline.
 */
export function netAround(parent: THREE.Object3D, outline: P2[], c: P2, hole: number, y: number, sag = IN(0.8), cell = 0.05, m?: RobotModel) {
  const NA = 72;
  const NT = 10;
  // Distance from c along direction (dx, dz) to the outline (convex, contains c).
  const reach = (dx: number, dz: number) => {
    let best = Infinity;
    for (let i = 0; i < outline.length; i++) {
      const [ax, az] = outline[i];
      const [bx, bz] = outline[(i + 1) % outline.length];
      const ex = bx - ax;
      const ez = bz - az;
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((ax - c[0]) * ez - (az - c[1]) * ex) / den;
      const s = ((ax - c[0]) * dz - (az - c[1]) * dx) / den;
      if (t > 0 && s >= -1e-9 && s <= 1 + 1e-9) best = Math.min(best, t);
    }
    return best;
  };
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let a = 0; a <= NA; a++) {
    const th = (a / NA) * Math.PI * 2;
    const dx = Math.cos(th);
    const dz = Math.sin(th);
    const r1 = reach(dx, dz);
    for (let k = 0; k <= NT; k++) {
      const t = k / NT;
      const r = hole + (r1 - hole) * t;
      const x = c[0] + dx * r;
      const z = c[1] + dz * r;
      // Unit dome between the two tied edges; scale.y sets its height (negative = sagging).
      pos.push(x, Math.sin(Math.PI * t) ** 0.6, z);
      uv.push(x, z);
    }
  }
  for (let a = 0; a < NA; a++)
    for (let k = 0; k < NT; k++) {
      const i = a * (NT + 1) + k;
      const j = i + NT + 1;
      idx.push(i, i + 1, j, i + 1, j + 1, j);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const n = new THREE.Mesh(geo, wovenNet(0x111214, cell));
  n.position.y = y;
  n.scale.y = -sag || 1e-3;
  parent.add(n);
  netEdge(parent, outline.map(([x, z]) => new THREE.Vector3(x, y, z)), (p) => p.clone().setY(y - IN(0.6)), true);
  if (m) m.addDriver('heap', (top) => (n.scale.y = top > y - IN(1) ? Math.max(IN(0.5), top - y + IN(0.8)) : -sag || 1e-3));
  return n;
}

/** Vertical net wall in the x/y plane at depth z: woven mesh with a border rope, laced along its bottom. */
export function netWall(parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z: number, cell = 0.05) {
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0), uv.getY(i) * (y1 - y0));
  const n = new THREE.Mesh(geo, wovenNet(0x111214, cell));
  n.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  parent.add(n);
  const V = (x: number, y: number) => new THREE.Vector3(x, y, z);
  parent.add(cord([V(x0, y0), V(x1, y0), V(x1, y1), V(x0, y1)], IN(0.1), M.plastic(0x111214, 0.85), true));
  netEdge(parent, [V(x0, y0), V(x1, y0)], (p) => p.clone().setY(y0 - IN(0.5)), false);
  return n;
}

/** Row of floor rollers from a to b (robot x/y), spinning as group 'floor'. */
export function rollerFloor(m: RobotModel, parent: THREE.Object3D, a: P2, b: P2, width: number, n: number, color: number, r = IN(0.75), group = 'floor') {
  // Each roller on a hex shaft in flanged bearings (in the hopper side walls), pulleys on the +z end belted
  // roller to roller.
  const span = width / 2 + IN(0.25);
  const centers: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const c: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - r];
    centers.push(c);
    const { group: g, spin } = rollerAssembly({ r, len: width, color, span });
    const pul = zCylinder(IN(0.5), IN(0.35), M.anodized(0x2b2e33), 16);
    pul.position.z = span + IN(0.75);
    spin.add(pul);
    g.position.set(c[0], c[1], 0);
    parent.add(g);
    m.addRoller(group, spin);
  }
  for (let i = 0; i + 1 < centers.length; i++) {
    const [ax, ay] = centers[i];
    const [bx, by] = centers[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const ang = Math.atan2(by - ay, bx - ax);
    for (const k of [1, -1]) {
      const run = new THREE.Mesh(new THREE.BoxGeometry(len, IN(0.06), IN(0.3)), M.rubber());
      run.position.set((ax + bx) / 2 - Math.sin(ang) * k * IN(0.52), (ay + by) / 2 + Math.cos(ang) * k * IN(0.52), span + IN(0.75));
      run.rotation.z = ang;
      parent.add(run);
    }
  }
}

/** Belt floor (rubber-back timing belts on two pulleys) from a to b, spinning group 'floor'. */
export function beltFloor(m: RobotModel, parent: THREE.Object3D, a: P2, b: P2, width: number, belts: number, color = 0x1b1c1f) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const g = new THREE.Group();
  g.position.set(a[0], a[1], 0);
  g.rotation.z = ang;
  parent.add(g);
  for (let k = 0; k < belts; k++) {
    const z = -width / 2 + (width * (k + 0.5)) / belts;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(len, IN(0.2), width / belts - IN(0.5)), M.plastic(color, 0.85));
    belt.position.set(len / 2, -IN(0.1), z);
    g.add(belt);
  }
  for (const x of [0, len]) {
    const p = roller(IN(0.6), width, 0x8d949c);
    p.position.set(x, -IN(0.7), 0);
    g.add(p);
    m.addRoller('floor', p);
  }
  return g;
}

// ---------------------------------------------------------------------------------------------
// Intakes (built from the IntakeSpec; driver `intake{i}` = deploy fraction 0..1)

export interface IntakeLook {
  plate: THREE.Material;
  roller: number;
  /** Compliant wheels on the main roller instead of a sleeve (count, color). */
  wheels?: [number, number];
  /** Extra rollers relative to the main roller (moving frame). */
  extra?: { at: P2; r: number; color: number; wheels?: number }[];
  /** 2x1 bash bar above the main roller (color). */
  bash?: number;
  /** Pivot/fourbar: plate outline in the arm frame (default wraps pivot → roller). */
  arm?: P2[];
  /** Slide: side arm length behind the roller and height, racks on the arms. */
  slide?: { back: number; h: number; racks?: boolean; rackMat?: THREE.Material; guide?: number };
  /** Hopper wall riding on a slide intake (front wall + side walls back to the frame). */
  wall?: { h: number; y0?: number; mat: THREE.Material; sides?: number; sideMat?: THREE.Material; text?: [string, string]; edge?: number; frame?: PanelFrame | false };
  /** Net half-box riding on the intake (depth back, height). */
  net?: { depth: number; h: number };
  /** Motor on one side (moving frame). */
  motorAt?: P2;
}

/** Hopper wall riding on an extending intake: front wall at x = fx from y0 to y1, optional side walls back from it. */
export function rideWall(car: THREE.Object3D, W: number, fx: number, y0: number, y1: number, wl: NonNullable<IntakeLook['wall']>, sideY0 = y0) {
  const wallGroup = new THREE.Group();
  car.add(wallGroup);
  // Framed front and side panels; vertical corner posts tie them together.
  const fr = wl.frame ?? {};
  wallZY(wallGroup, -W / 2, W / 2, y0, y1, fx, wl.mat, fr);
  if (wl.sides) for (const z of [W / 2 + IN(0.1), -W / 2 - IN(0.1)]) wallXY(wallGroup, fx - wl.sides, fx, sideY0, y1, z, wl.sideMat ?? wl.mat, undefined, fr);
  if (wl.sides && fr) for (const z of [W / 2, -W / 2]) rail(wallGroup, new THREE.Vector3(fx - IN(0.1), Math.min(y0, sideY0), z), new THREE.Vector3(fx - IN(0.1), y1, z), fr.color ?? 0x2b2e33, IN(0.75), IN(0.75));
  if (wl.edge !== undefined) {
    rail(wallGroup, new THREE.Vector3(fx, y1, -W / 2), new THREE.Vector3(fx, y1, W / 2), wl.edge, IN(0.75), IN(0.75));
    for (const z of [W / 2, -W / 2]) rail(wallGroup, new THREE.Vector3(fx, sideY0, z), new THREE.Vector3(fx, y1, z), wl.edge, IN(0.75), IN(0.75));
  }
  if (wl.text) textOn(wallGroup, wl.text[0], W * 0.82, (y1 - y0) * 0.5, fx + IN(0.12), (y0 + y1) / 2, 0, Math.PI / 2, wl.text[1]);
  return wallGroup;
}

/** Sewn half-box net riding on an extending intake: front face at x = fx, `depth` back, from y0 up to y1. */
export function rideNet(car: THREE.Object3D, W: number, fx: number, depth: number, y0: number, y1: number) {
  netTop(car, fx - depth, fx, -W / 2, W / 2, y1, IN(0.2), 0.035);
  netWall(car, fx - depth, fx, y0, y1, W / 2, 0.035);
  netWall(car, fx - depth, fx, y0, y1, -W / 2, 0.035);
  const nw = new THREE.Mesh(new THREE.PlaneGeometry(W, y1 - y0), wovenNet(0x111214, 0.035));
  nw.rotation.y = Math.PI / 2;
  nw.position.set(fx, (y1 + y0) / 2, 0);
  const uv = nw.geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W, uv.getY(i) * (y1 - y0));
  car.add(nw);
  rail(car, new THREE.Vector3(fx, y1, -W / 2), new THREE.Vector3(fx, y1, W / 2), 0x1b1c1f, IN(0.6), IN(0.6));
}

export function intakeModel(m: RobotModel, spec: IntakeSpec, index: number, look: IntakeLook) {
  const wrap = new THREE.Group();
  if (spec.side < 0) wrap.rotation.y = Math.PI;
  m.root.add(wrap);
  const W = spec.width;
  const mo = spec.motion;
  const plateZ = W / 2 + IN(0.35);
  const rollers = (parent: THREE.Object3D, rx: number, ry: number) => {
    const main = roller(spec.rollerR, W, look.roller, look.wheels?.[0], look.wheels?.[1]);
    main.position.set(rx, ry, 0);
    parent.add(main);
    m.addRoller('intake', main);
    for (const e of look.extra ?? []) {
      const g = roller(e.r, W, e.color, e.wheels);
      g.position.set(rx + e.at[0], ry + e.at[1], 0);
      parent.add(g);
      m.addRoller('intake', g);
    }
    if (look.bash !== undefined) {
      const b = tube(W + IN(1.2), IN(2), IN(1), look.bash);
      b.rotation.y = Math.PI / 2;
      b.position.set(rx + IN(0.3), ry + spec.rollerR + IN(1.4), 0);
      parent.add(b);
    }
    if (look.motorAt) {
      const k = motor(IN(1.1), IN(2.2));
      k.rotation.x = Math.PI / 2;
      k.position.set(rx + look.motorAt[0], ry + look.motorAt[1], plateZ + IN(0.2));
      parent.add(k);
    }
  };
  if (mo.kind === 'pivot') {
    const arm = new THREE.Group();
    arm.position.set(mo.pivot[0], mo.pivot[1], 0);
    wrap.add(arm);
    const [rx, ry] = mo.roller;
    const outline: P2[] = look.arm ?? [
      [-IN(1.3), -IN(1.3)],
      [-IN(1.3), IN(1.3)],
      [rx * 0.55, ry + IN(1.9)],
      [rx + IN(1.6), ry + IN(1.5)],
      [rx + IN(1.9), ry - IN(0.6)],
      [rx + IN(0.2), ry - IN(1.7)],
      [rx * 0.45, ry - IN(1.6)],
    ];
    for (const z of [plateZ, -plateZ]) {
      const p = plate(outline, [circle(rx * 0.32, ry * 0.32, IN(0.8), 12), circle(rx * 0.62, ry * 0.62 + IN(0.2), IN(0.8), 12), circle(0, 0, IN(0.35), 10)], IN(0.25), look.plate);
      p.position.z = z;
      arm.add(p);
    }
    const hub = zCylinder(IN(0.7), W + IN(1.4), M.alu(), 12);
    arm.add(hub);
    rollers(arm, rx, ry);
    m.addDriver(`intake${index}`, (u) => (arm.rotation.z = intakeAngle(spec, u)));
    arm.rotation.z = intakeAngle(spec, 0);
  } else if (mo.kind === 'slide') {
    const car = new THREE.Group();
    wrap.add(car);
    const [rx, ry] = mo.roller;
    const s = look.slide ?? { back: IN(12), h: IN(3) };
    const ang = mo.dir;
    // Side arms along the slide direction, from behind the roller back into the robot.
    const arm = new THREE.Group();
    arm.position.set(rx, ry, 0);
    arm.rotation.z = ang;
    car.add(arm);
    for (const z of [plateZ, -plateZ]) {
      const slots: P2[][] = [];
      for (let k = 0; k < Math.floor((s.back - IN(2)) / IN(3.2)); k++) slots.push(roundedRect(-s.back + IN(2.2) + k * IN(3.2), s.h * 0.45, IN(2.2), Math.max(IN(0.6), s.h * 0.42), IN(0.25), true));
      const p = plate([[-s.back, -IN(0.6)], [IN(1.6), -IN(1.3)], [IN(1.6), IN(1.0)], [IN(0.2), s.h], [-s.back, s.h]], slots, IN(0.25), look.plate);
      p.position.z = z;
      arm.add(p);
      if (s.racks) {
        const r = rack(s.back - IN(1), IN(0.4), s.rackMat ?? M.plastic(0x1b1c1f, 0.6));
        r.position.set(-s.back + IN(0.5), s.h - IN(0.1), z - Math.sign(z) * IN(0.3));
        arm.add(r);
      }
    }
    rollers(car, rx, ry);
    if (look.wall) rideWall(car, W, rx - spec.rollerR - IN(1.2), ry + (look.wall.y0 ?? IN(1.5)), ry + look.wall.h, look.wall, ry + IN(1.5));
    if (look.net) rideNet(car, W, rx - spec.rollerR - IN(0.8), look.net.depth, ry + IN(2), ry + look.net.h);
    // Fixed guide blocks at the frame edge the arms slide through.
    if (s.guide !== undefined) {
      for (const z of [plateZ + IN(0.45), -plateZ - IN(0.45)]) {
        const gblk = new THREE.Mesh(new THREE.BoxGeometry(IN(2.5), IN(2.2), IN(0.5)), M.plastic(0x1e2024, 0.5));
        gblk.position.set(s.guide, ry + IN(0.6) + Math.tan(ang) * (s.guide - rx), z);
        wrap.add(gblk);
      }
    }
    const shift = (u: number) => {
      const [x, y] = rollerAt(spec, u);
      car.position.set(x - rx, y - ry, 0);
    };
    m.addDriver(`intake${index}`, shift);
    shift(0);
  } else {
    // Four-bar: two parallel links per side, coupler (head) keeps its orientation.
    const head = new THREE.Group();
    wrap.add(head);
    const links: THREE.Group[] = [];
    for (const piv of [mo.a, mo.b]) {
      const lg = new THREE.Group();
      lg.position.set(piv[0], piv[1], 0);
      wrap.add(lg);
      for (const z of [plateZ + IN(0.3), -plateZ - IN(0.3)]) {
        const p = plate(look.arm ?? [[-IN(0.8), -IN(0.8)], [mo.link + IN(0.8), -IN(0.8)], [mo.link + IN(0.8), IN(0.8)], [-IN(0.8), IN(0.8)]], [circle(0, 0, IN(0.3), 8), circle(mo.link, 0, IN(0.3), 8)], IN(0.25), look.plate);
        p.position.z = z;
        lg.add(p);
      }
      links.push(lg);
    }
    // Head side plates joining the two link ends, carrying the rollers.
    const [ox, oy] = mo.roller;
    const dyAB = mo.b[1] - mo.a[1];
    const dxAB = mo.b[0] - mo.a[0];
    for (const z of [plateZ, -plateZ]) {
      const p = plate([[-IN(1), dyAB - IN(1)], [IN(1), dyAB - IN(1)], [ox + IN(2), oy - IN(1.6)], [ox + IN(2), oy + IN(1.6)], [IN(1), IN(1)], [-IN(1), IN(1)]].map(([x, y]) => [x + Math.min(0, dxAB), y] as P2), [], IN(0.25), look.plate);
      p.position.z = z;
      head.add(p);
    }
    rollers(head, ox, oy);
    const pose = (u: number) => {
      const a = intakeAngle(spec, u);
      for (const l of links) l.rotation.z = a;
      head.position.set(mo.a[0] + Math.cos(a) * mo.link, mo.a[1] + Math.sin(a) * mo.link, 0);
    };
    m.addDriver(`intake${index}`, pose);
    pose(0);
  }
  return wrap;
}

// ---------------------------------------------------------------------------------------------
// Shooters

export interface DrumLook {
  /** Shooter width (lanes) and side plates. */
  width: number;
  plate: THREE.Material;
  /** Side plate outline in the firing plane (u = firing direction, y up), default around the drum. */
  outline?: P2[];
  drum: number;
  /** Grip tape / compliant wheels look on the drum. */
  drumWheels?: number;
  hood: THREE.Material;
  /** Hood arc length (rad) and rollers on it. */
  hoodSpan?: number;
  hoodRollers?: number;
  hoodRollerColor?: number;
  /** No hood at all (e.g. while a robot is being rebuilt). */
  noHood?: boolean;
  /** Hood side plates run all the way in to the drum shaft (the hood visibly pivots on it). */
  hoodWedge?: boolean;
  /** Hood roller radius (default 0.75"). */
  hoodRollerR?: number;
  /** Hood arms with a toothed sector, outboard of both side plates, reaching out over the shooter end (radius about the drum axis). */
  hoodSector?: { r: number; mat: THREE.Material };
  /** Big flywheel disc on one side (radius, color, side ±1). */
  flywheel?: { r: number; color: number; side: 1 | -1; spokes?: number };
  /** Feeder roller(s) at the drum entry (u, y relative to the drum), compliant wheel color. */
  feeders?: { at: P2; r: number; color: number; wheels?: number; wheelColor?: number }[];
  /** Backing board from (u0,y0) to (u1,y1) relative to the drum. */
  board?: { a: P2; b: P2; mat: THREE.Material };
  /** Colored trim along the hood side plates (moves with the hood). */
  hoodTrim?: THREE.Material;
  /** Static hood surface (no hood rollers, e.g. 7769). */
  staticSurface?: boolean;
  /** Static hood that drops to this angle for the trench and rises to the fixed angle to shoot. */
  hoodDown?: number;
}

/** Drum ("dumper") shooter in the firing plane; driver 'hood' = 0..1 of the hood range. */
export function drumShooterModel(m: RobotModel, sh: DrumShooter & ShooterBase, look: DrumLook) {
  const g = new THREE.Group();
  g.rotation.y = sh.yaw;
  m.root.add(g);
  // Firing-plane coordinates: u along the firing direction.
  const c = Math.cos(sh.yaw);
  const du = sh.drum[0] * c; // yaw is 0 or π: u = x·cos(yaw)
  const dy = sh.drum[1];
  const rd = sh.drumR;
  const W = look.width;
  const pz = W / 2 + IN(0.3);
  const outline: P2[] = look.outline ?? [
    [du - IN(4), IN(3)],
    [du + IN(4), IN(3)],
    [du + IN(4.5), dy + IN(1.5)],
    [du + IN(1), dy + rd + IN(3.2)],
    [du - IN(6), dy + rd + IN(2.5)],
    [du - IN(8), dy - IN(1)],
  ];
  for (const z of [pz, -pz]) {
    const p = voronoiPlate(outline, look.plate, 5, IN(0.19), 16);
    p.position.z = z;
    g.add(p);
  }
  const drum = new THREE.Group();
  drum.add(zCylinder(rd, W, M.plastic(look.drum, 0.45), 28));
  if (look.drumWheels) for (let k = 0; k < look.drumWheels; k++) {
    const ring = zCylinder(rd + IN(0.06), IN(0.35), M.plastic(0x141516, 0.9), 28);
    ring.position.z = -W / 2 + ((k + 0.5) * W) / look.drumWheels;
    drum.add(ring);
  }
  drum.add(zCylinder(IN(0.25), W + IN(1.2), M.alu(), 8));
  drum.position.set(du, dy, 0);
  g.add(drum);
  m.addRoller('drum', drum);
  if (look.flywheel) {
    const f = look.flywheel;
    const fw = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.3, metalness: 0.85 });
    // Six round pockets, or (spokes: n) a rim and hub joined by n spokes.
    const holes = f.spokes
      ? Array.from({ length: f.spokes }, (_, i) => {
          const step = (2 * Math.PI) / f.spokes!;
          const half = Math.asin(Math.min(0.9, IN(0.32) / (f.r * 0.5)));
          return arcBand(f.r * 0.3, f.r * 0.84, i * step + half, (i + 1) * step - half, 12);
        })
      : [0, 1, 2, 3, 4, 5].map((i) => circle(Math.cos((i * Math.PI) / 3) * f.r * 0.55, Math.sin((i * Math.PI) / 3) * f.r * 0.55, f.r * 0.22, 12));
    const disc = plate(circle(0, 0, f.r, 40).reverse(), holes, IN(0.5), mat);
    fw.add(disc);
    fw.position.set(du, dy, f.side * (pz + IN(0.6)));
    g.add(fw);
    m.addRoller('drum', fw);
  }
  // Hood: pivots about the drum axis; its lip sets the launch angle.
  const hood = new THREE.Group();
  hood.position.set(du, dy, 0);
  if (!look.noHood) g.add(hood);
  const span = look.hoodSpan ?? 1.25;
  const rin = rd + 2 * R + IN(0.25);
  const sheet = plate(arcBand(rin, rin + IN(0.15), Math.PI / 2, Math.PI / 2 + span, 14), [], W, look.hood, 0);
  hood.add(sheet);
  for (const z of [W / 2 + IN(0.1), -W / 2 - IN(0.1)]) {
    // Hood side plates: a band at the hood, or (hoodWedge) a full wedge pivoting on the drum shaft.
    const hin = look.hoodWedge ? IN(0.8) : rin - IN(0.6);
    const sp = plate(arcBand(hin, rin + IN(1.1), Math.PI / 2 - 0.05, Math.PI / 2 + span, 10), [], IN(0.19), look.hood, 0);
    sp.position.z = z;
    hood.add(sp);
  }
  if (look.hoodTrim)
    for (const z of [W / 2 + IN(0.3), -W / 2 - IN(0.3)]) {
      const tr = plate(arcBand(rin + IN(1.1), rin + IN(1.7), Math.PI / 2 - 0.05, Math.PI / 2 + span, 12), [], IN(0.25), look.hoodTrim, 0);
      tr.position.z = z;
      hood.add(tr);
    }
  if (look.hoodSector) {
    // Hood arms + toothed sector outside both side plates. They reach from the drum axis out over
    // the shooter end (hood-local angle 0 = the launch direction), under the outgoing FUEL, so
    // lowering the hood for a shot swings them out past the end of the robot.
    const { r: sr, mat } = look.hoodSector;
    const a0 = -0.05;
    const a1 = 0.95;
    const n = Math.max(8, Math.round(((a1 - a0) * sr) / IN(0.32)));
    const pts: P2[] = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const rr = sr + (i % 2 ? IN(0.12) : 0);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    for (let i = 12; i >= 0; i--) {
      const a = a0 + ((a1 - a0) * i) / 12;
      pts.push([Math.cos(a) * (sr - IN(0.7)), Math.sin(a) * (sr - IN(0.7))]);
    }
    // Outboard of the flywheel and drive pulleys.
    for (const z of [pz + IN(1.2), -pz - IN(1.2)]) {
      const sg = plate(pts, [], IN(0.25), mat, 0);
      sg.position.z = z;
      hood.add(sg);
      for (const a of [a0 + 0.05, (a0 + a1) / 2, a1 - 0.05]) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(sr - IN(0.7), IN(0.4), IN(0.25)), mat);
        sp.position.set((Math.cos(a) * (sr - IN(0.7))) / 2, (Math.sin(a) * (sr - IN(0.7))) / 2, z);
        sp.rotation.z = a;
        hood.add(sp);
      }
      const hub = zCylinder(IN(0.9), IN(0.3), mat, 16);
      hub.position.z = z;
      hood.add(hub);
    }
    // Full-width tie tube at the arm tips (below the FUEL path: it lies along the launch line).
    const tie = new THREE.Mesh(new THREE.BoxGeometry(IN(1), IN(1), 2 * pz + IN(2.6)), mat);
    tie.position.set(sr - IN(1.1), 0, 0);
    hood.add(tie);
  }
  const nr = look.staticSurface ? 0 : look.hoodRollers ?? 0;
  const hrr = look.hoodRollerR ?? IN(0.75);
  for (let k = 0; k < nr; k++) {
    const a = Math.PI / 2 + ((k + 0.6) * span) / (nr + 0.4);
    const hr = roller(hrr, W - IN(0.4), look.hoodRollerColor ?? 0x9aa1a9);
    hr.position.set(Math.cos(a) * (rin - hrr), Math.sin(a) * (rin - hrr), 0);
    hood.add(hr);
    m.addRoller('hoodRoller', hr);
  }
  const h = sh.hood;
  const toAngle = (f: number) => ('fixed' in h ? h.fixed : h.min + (h.max - h.min) * f);
  m.addDriver('hood', (f) => (hood.rotation.z = toAngle(f)));
  hood.rotation.z = 'fixed' in h ? (look.hoodDown ?? h.fixed) : toAngle(0);
  if ('fixed' in h && look.hoodDown !== undefined) {
    const down = look.hoodDown;
    m.addDriver('hoodUp', (v) => (hood.rotation.z = down + (h.fixed - down) * v));
  }
  for (const fd of look.feeders ?? []) {
    const fr = roller(fd.r, W, fd.color, fd.wheels, fd.wheelColor);
    fr.position.set(du + fd.at[0], dy + fd.at[1], 0);
    g.add(fr);
    m.addRoller('feeder', fr);
  }
  if (look.board) {
    const { a, b, mat } = look.board;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const board = new THREE.Mesh(new THREE.BoxGeometry(len, IN(0.25), W), mat);
    board.position.set(du + (a[0] + b[0]) / 2, dy + (a[1] + b[1]) / 2, 0);
    board.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.add(board);
  }
  // Motors behind the side plates, driving the drum by a belt run on the outside of one plate.
  for (const z of [pz + IN(0.2), -pz - IN(0.2)]) {
    const k = motor(IN(1.2), IN(2.3));
    k.rotation.x = z > 0 ? Math.PI / 2 : -Math.PI / 2;
    k.position.set(du - IN(3), dy - IN(3), z);
    g.add(k);
  }
  const beltSide = -(look.flywheel?.side ?? 1);
  const bz = beltSide * (pz + IN(0.45));
  const pulleys: P2[] = [[du, dy], [du - IN(3), dy - IN(3)], ...(look.feeders ?? []).map((f) => [du + f.at[0], dy + f.at[1]] as P2)];
  for (const [px, py] of pulleys) {
    const pul = zCylinder(IN(0.9), IN(0.5), M.anodized(0x8d949c), 16);
    pul.position.set(px, py, bz);
    g.add(pul);
  }
  for (let i = 1; i < pulleys.length; i++) {
    const [ax, ay] = pulleys[0];
    const [bx, by] = pulleys[i];
    const len = Math.hypot(bx - ax, by - ay);
    for (const off of [IN(0.85), -IN(0.85)]) {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(len, IN(0.12), IN(0.4)), M.plastic(0x141516, 0.8));
      const ang = Math.atan2(by - ay, bx - ax);
      belt.position.set((ax + bx) / 2 - Math.sin(ang) * off, (ay + by) / 2 + Math.cos(ang) * off, bz);
      belt.rotation.z = ang;
      g.add(belt);
    }
  }
  return g;
}

export interface TurretLook {
  ringR: number;
  ring: THREE.Material;
  gear?: THREE.Material;
  plate: THREE.Material;
  wheel: number;
  hood: THREE.Material;
  /** Shooter body width. */
  width?: number;
  camera?: boolean;
  led?: number;
  /** Energy chain loop around the turret (cable management). */
  chain?: boolean;
  /** Ring/turret deck height. */
  deckY: number;
  /** Top plate lattice spokes (1323 blue lattice). */
  spokes?: THREE.Material;
  /** Roller at the hood lip (e.g. 4414's hood roller). */
  hoodRoller?: number;
  /** Backspin kicker wheel behind the flywheel (2056's dual 2" stealth wheels). */
  kicker?: number;
}

/**
 * Turret shooter, as separate parts:
 * - fixed base: bearing ring bolted to the deck, a pinion on a yaw motor hanging under the deck;
 * - turret (driver 'turret' = robot-frame yaw): toothed ring gear on the bearing, spokes, CNC side plates;
 * - flywheel (roller group 'flywheel'): two wheel stacks on one shaft in flanged bearings, each end
 *   belted to its own motor on an outboard bracket (standoffs to the side plate);
 * - hood (driver 'hood'): curved hood with side plates and a sector gear, driven by a pinion + motor
 *   on a link plate from the side plate;
 * - camera on a crossbar between the side plates; feed column from the indexer up into the ring.
 * Geometry comes from the shooter spec (`sh.turret`, `sh.wheel`, `sh.wheelR`, `sh.hood`).
 */
export function turretShooterModel(m: RobotModel, sh: TurretShooter & ShooterBase, look: TurretLook) {
  const t = sh.turret;
  const steel = M.anodized(0x9aa1a9);
  const dark = M.anodized(0x2b2e33);
  const base = new THREE.Group();
  base.position.set(t.x, look.deckY, t.z);
  m.root.add(base);
  // Bearing ring (outer race) on the deck, bolted down.
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(look.ringR, look.ringR, IN(0.6), 48, 1, true), look.ring);
  ring.material.side = THREE.DoubleSide;
  ring.position.y = IN(0.05);
  base.add(ring);
  const ringTop = new THREE.Mesh(new THREE.RingGeometry(look.ringR - IN(1.1), look.ringR + IN(0.6), 48), look.ring);
  ringTop.rotation.x = -Math.PI / 2;
  ringTop.position.y = IN(0.35);
  base.add(ringTop);
  const ringBolts: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ringBolts.push(new THREE.Vector3(Math.cos(a) * (look.ringR + IN(0.3)), IN(0.4), Math.sin(a) * (look.ringR + IN(0.3))));
  }
  const rb = boltHeads(ringBolts);
  // boltHeads' axis is local z: stand the heads up.
  rb.geometry = rb.geometry.clone().rotateX(Math.PI / 2);
  base.add(rb);
  if (look.led !== undefined) {
    const led = new THREE.Mesh(new THREE.TorusGeometry(look.ringR + IN(0.75), IN(0.16), 6, 48), M.glow(look.led, 2.4));
    led.rotation.x = Math.PI / 2;
    led.position.y = IN(0.45);
    led.userData.noShadow = true;
    base.add(led);
  }
  // Yaw drive: pinion meshing with the ring gear, motor standing on a bracket above it (standoffs to the
  // deck), outside the ring so it stays clear of the hopper under the deck.
  const gearR = look.ringR - IN(0.3);
  const pinR = IN(0.55);
  const pinA = Math.PI * 0.75; // back-left of the ring, clear of the shooter's firing side at home
  const pinPos = new THREE.Vector3(Math.cos(pinA) * (gearR + pinR), 0, Math.sin(pinA) * (gearR + pinR));
  const pinion = plate(spurGear(14, pinR), [circle(0, 0, IN(0.13), 6)], IN(0.4), steel, 0);
  pinion.rotation.x = -Math.PI / 2;
  const pinG = new THREE.Group();
  pinG.position.set(pinPos.x, IN(0.55), pinPos.z);
  pinG.add(pinion);
  base.add(pinG);
  const yawMount = plate(roundedRect(0, 0, IN(2.8), IN(2.8), IN(0.4)), [circle(0, 0, IN(0.5), 14)], IN(0.19), dark);
  yawMount.rotation.x = -Math.PI / 2;
  yawMount.position.set(pinPos.x, IN(1.0), pinPos.z);
  base.add(yawMount);
  for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const so = new THREE.Mesh(new THREE.CylinderGeometry(IN(0.16), IN(0.16), IN(0.95), 6), M.alu());
    so.position.set(pinPos.x + u * IN(1.1), IN(0.5), pinPos.z + v * IN(1.1));
    base.add(so);
  }
  const yawMotor = motor(IN(1.1), IN(2.1));
  yawMotor.position.set(pinPos.x, IN(1.1), pinPos.z);
  base.add(yawMotor);
  // Feed column up from the indexer into the turret.
  const col = new THREE.Mesh(new THREE.CylinderGeometry(R + IN(0.9), R + IN(0.9), look.deckY - IN(3), 20, 1, true), M.plastic(0x16181b, 0.5));
  (col.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  col.position.set(t.x, (look.deckY + IN(3)) / 2, t.z);
  m.root.add(col);

  const yawG = new THREE.Group();
  yawG.position.set(t.x, look.deckY + IN(0.3), t.z);
  m.root.add(yawG);
  // Ring gear (inner race + teeth), open in the middle for the ball path.
  const ringGear = plate(spurGear(Math.round((2 * Math.PI * gearR) / IN(0.2)), gearR), [circle(0, 0, look.ringR - IN(1.4), 64)], IN(0.3), look.gear ?? M.alu(), 0);
  ringGear.rotation.x = -Math.PI / 2;
  ringGear.position.y = IN(0.25);
  yawG.add(ringGear);
  const gearBolts: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    gearBolts.push(new THREE.Vector3(Math.cos(a) * (look.ringR - IN(0.9)), -Math.sin(a) * (look.ringR - IN(0.9)), IN(0.18)));
  }
  const gb = boltHeads(gearBolts);
  gb.position.y = 0;
  ringGear.add(gb);
  if (look.spokes) {
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(look.ringR * 1.9, IN(0.25), IN(0.6)), look.spokes);
      sp.rotation.y = (i * Math.PI) / 6;
      sp.position.y = IN(0.5);
      yawG.add(sp);
    }
  }
  const W = look.width ?? IN(6.5);
  const [wf, wh] = sh.wheel;
  const hy = wh - (look.deckY + IN(0.3));
  const topY = hy + sh.wheelR + 2 * R;
  // Shooter side plates (firing plane: x along the turret yaw), standing on the ring gear.
  const side: P2[] = [[-IN(3.2), IN(0.4)], [wf + IN(3.4), IN(0.4)], [wf + IN(3.6), hy + IN(1.8)], [wf + IN(0.6), topY + IN(1.6)], [-IN(1.6), topY + IN(1.2)], [-IN(3.4), hy - IN(0.8)]];
  for (const z of [W / 2 + IN(0.2), -W / 2 - IN(0.2)]) {
    const p = voronoiPlate(side, look.plate, 11, IN(0.19), 12);
    p.position.z = z;
    yawG.add(p);
    // Angle feet bolting each plate to the ring gear.
    const foot = tube(wf + IN(6), IN(0.75), IN(0.75), 0x2b2e33);
    foot.position.set((wf + IN(0.2)) / 2, IN(0.78), z + Math.sign(z) * IN(0.48));
    yawG.add(foot);
  }
  // Flywheel: shaft in flanged bearings, two wheel stacks, a pulley on each end.
  const wheel = new THREE.Group();
  wheel.position.set(wf, hy, 0);
  yawG.add(wheel);
  wheel.add(zCylinder(IN(0.25), W + IN(2.2), M.alu(), 6));
  const stackW = W / 2 - IN(0.35);
  for (const s of [1, -1]) {
    const stack = zCylinder(sh.wheelR, stackW, M.plastic(look.wheel, 0.5), 28);
    stack.position.z = (s * W) / 4;
    wheel.add(stack);
    for (const f of [-1, 1]) {
      // Hub faces with lightening holes so the spin reads.
      const hub = plate(circle(0, 0, sh.wheelR * 0.62, 24).reverse(), [0, 1, 2, 3, 4].map((i) => circle(Math.cos((i / 5) * Math.PI * 2) * sh.wheelR * 0.36, Math.sin((i / 5) * Math.PI * 2) * sh.wheelR * 0.36, sh.wheelR * 0.12, 10)), IN(0.12), dark, 0);
      hub.position.z = (s * W) / 4 + (f * stackW) / 2 + f * IN(0.04);
      wheel.add(hub);
    }
    const pul = zCylinder(IN(0.75), IN(0.45), dark, 20);
    pul.position.z = s * (W / 2 + IN(0.75));
    wheel.add(pul);
    const brg = zCylinder(IN(0.56), IN(0.3), steel, 18);
    brg.position.set(wf, hy, s * (W / 2 + IN(0.36)));
    yawG.add(brg);
  }
  m.addRoller('flywheel', wheel);
  // Flywheel motors on outboard brackets (standoffs to the side plates), belted to the shaft ends.
  const motorAt: P2 = [wf - IN(2.6), hy - IN(1.4)];
  for (const s of [1, -1]) {
    const zb = s * (W / 2 + IN(1.3));
    const bl = Math.hypot(wf - motorAt[0], hy - motorAt[1]);
    const bracket = plate(roundedRect(0, 0, bl + IN(2.6), IN(2.4), IN(0.5)), [circle(bl / 2, 0, IN(0.56), 16), circle(-bl / 2, 0, IN(0.6), 16)], IN(0.19), look.plate);
    bracket.position.set((wf + motorAt[0]) / 2, (hy + motorAt[1]) / 2, zb);
    bracket.rotation.z = Math.atan2(hy - motorAt[1], wf - motorAt[0]);
    yawG.add(bracket);
    for (const [sx, sy] of [[wf + IN(1), hy + IN(1)], [motorAt[0] - IN(1), motorAt[1] - IN(1)]]) {
      const so = zCylinder(IN(0.19), IN(0.9), M.alu(), 6);
      so.position.set(sx, sy, s * (W / 2 + IN(0.8)));
      yawG.add(so);
    }
    const mp = zCylinder(IN(0.45), IN(0.45), dark, 16);
    mp.position.set(motorAt[0], motorAt[1], s * (W / 2 + IN(0.75)));
    yawG.add(mp);
    const len = Math.hypot(wf - motorAt[0], hy - motorAt[1]);
    const ang = Math.atan2(hy - motorAt[1], wf - motorAt[0]);
    for (const k of [1, -1]) {
      const run = new THREE.Mesh(new THREE.BoxGeometry(len, IN(0.08), IN(0.4)), M.rubber());
      const off = k * IN(0.62);
      run.position.set((wf + motorAt[0]) / 2 - Math.sin(ang) * off, (hy + motorAt[1]) / 2 + Math.cos(ang) * off, s * (W / 2 + IN(0.75)));
      run.rotation.z = ang;
      yawG.add(run);
    }
    const fm = motor(IN(1.1), IN(2.1));
    fm.rotation.x = s * (Math.PI / 2);
    fm.position.set(motorAt[0], motorAt[1], zb + s * IN(0.1));
    yawG.add(fm);
  }
  // Hood around the wheel, pivoting about the wheel axis.
  const hood = new THREE.Group();
  hood.position.set(wf, hy, 0);
  yawG.add(hood);
  const rin = sh.wheelR + 2 * R + IN(0.2);
  hood.add(plate(arcBand(rin, rin + IN(0.15), Math.PI / 2, Math.PI / 2 + 1.2, 12), [], W, look.hood, 0));
  // Hood ribs across the back of the sheet.
  for (const a of [Math.PI / 2 + 0.25, Math.PI / 2 + 0.6, Math.PI / 2 + 0.95]) {
    const rib = tube(W, IN(0.5), IN(0.5), 0x2b2e33);
    rib.rotation.y = Math.PI / 2;
    rib.position.set(Math.cos(a) * (rin + IN(0.42)), Math.sin(a) * (rin + IN(0.42)), 0);
    hood.add(rib);
  }
  const sectorR = rin + IN(1.2);
  for (const z of [W / 2 + IN(0.05), -W / 2 - IN(0.05)]) {
    const hp = plate(arcBand(rin - IN(0.5), rin + IN(0.9), Math.PI / 2 - 0.05, Math.PI / 2 + 1.2, 10), [], IN(0.12), look.hood, 0);
    hp.position.z = z;
    hood.add(hp);
  }
  // Sector gear on the drive side, inside the shooter plate, pinned to the hood side plate (pivots with
  // the hood on the flywheel shaft).
  const zSec = W / 2 - IN(0.13);
  const sector = sectorGear(sectorR, Math.PI / 2, Math.PI / 2 + 1.2, 0x2b2e33, IN(0.19));
  sector.position.z = zSec;
  hood.add(sector);
  const h = sh.hood;
  const toAngle = (f: number) => ('fixed' in h ? h.fixed : h.min + (h.max - h.min) * f);
  const aHi = 'fixed' in h ? h.fixed : h.max;
  // Pinion where the sector is for every hood angle: just inside its leading edge at the highest angle.
  const phi = Math.PI / 2 + aHi + 0.12;
  const hpR = IN(0.45);
  const hpPos: P2 = [wf + Math.cos(phi) * (sectorR + hpR), hy + Math.sin(phi) * (sectorR + hpR)];
  const hoodPinion = plate(spurGear(12, hpR), [circle(0, 0, IN(0.13), 6)], IN(0.25), steel, 0);
  hoodPinion.position.set(hpPos[0], hpPos[1], zSec);
  yawG.add(hoodPinion);
  const hpShaft = zCylinder(IN(0.13), IN(0.75), M.alu(), 6);
  hpShaft.position.set(hpPos[0], hpPos[1], (zSec + W / 2 + IN(0.5)) / 2);
  yawG.add(hpShaft);
  // Link plate from the side plate's rear edge out to the hood motor.
  const anchor: P2 = [-IN(2.2), Math.min(Math.max(hpPos[1], IN(1.2)), topY)];
  const la = Math.atan2(hpPos[1] - anchor[1], hpPos[0] - anchor[0]);
  const ll = Math.hypot(hpPos[0] - anchor[0], hpPos[1] - anchor[1]);
  const link = cncPlate(0, ll + IN(1.6), IN(1.6), IN(1.6), look.plate, { bores: [[ll + IN(0.8), IN(0.8), IN(0.3)]], cells: Math.max(2, Math.round(ll / IN(1.6))) });
  link.position.set(anchor[0] - Math.cos(la) * IN(0.8) + Math.sin(la) * IN(0.8), anchor[1] - Math.sin(la) * IN(0.8) - Math.cos(la) * IN(0.8), W / 2 + IN(0.4));
  link.rotation.z = la;
  yawG.add(link);
  const hm = motor(IN(0.85), IN(1.5));
  hm.rotation.x = Math.PI / 2;
  hm.position.set(hpPos[0], hpPos[1], W / 2 + IN(0.5));
  yawG.add(hm);
  if (look.hoodRoller !== undefined) {
    // In bearings in the hood side plates.
    const hr = rollerAssembly({ r: IN(0.7), len: W - IN(0.3), color: look.hoodRoller, span: W / 2 - IN(0.02) });
    hr.group.position.set(Math.cos(Math.PI / 2 + 0.15) * (rin - IN(0.6)), Math.sin(Math.PI / 2 + 0.15) * (rin - IN(0.6)), 0);
    hood.add(hr.group);
    m.addRoller('hoodRoller', hr.spin);
  }
  if (look.kicker !== undefined) {
    // In bearings in the shooter side plates.
    const k = rollerAssembly({ r: IN(1), len: W * 0.6, color: look.kicker, wheels: 2, wheelColor: look.kicker, span: W / 2 + IN(0.1) });
    k.group.position.set(wf - sh.wheelR - IN(1.4), hy - IN(1.2), 0);
    yawG.add(k.group);
    m.addRoller('feeder', k.spin);
  }
  m.addDriver('hood', (f) => {
    const a = toAngle(f);
    hood.rotation.z = a;
    hoodPinion.rotation.z = (-a * sectorR) / hpR;
  });
  hood.rotation.z = toAngle(0);
  // Crossbar between the side plates (ties them together; the camera sits on it).
  const barY = topY + IN(0.6);
  const bar = tube(W + IN(0.8), IN(1), IN(1), 0x2b2e33);
  bar.rotation.y = Math.PI / 2;
  bar.position.set(-IN(1.4), barY, 0);
  yawG.add(bar);
  if (look.camera) {
    const cam = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(IN(1.6), IN(2.2), IN(3.6)), M.plastic(0x15171a, 0.5));
    cam.add(body);
    const lens = zCylinder(IN(0.45), IN(0.2), M.glow(0x30ff7a, 0.6), 12);
    lens.rotation.set(0, Math.PI / 2, 0);
    lens.position.x = IN(0.85);
    cam.add(lens);
    // L bracket under the camera, bolted to the crossbar.
    const brk = new THREE.Mesh(new THREE.BoxGeometry(IN(1.8), IN(0.12), IN(2.4)), dark);
    brk.position.y = -IN(1.16);
    cam.add(brk);
    cam.position.set(-IN(1.4), barY + IN(0.5) + IN(1.22), 0);
    yawG.add(cam);
  }
  if (look.chain) {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(look.ringR + IN(1.6), IN(0.45), 6, 40, Math.PI * 1.3), M.plastic(0x141516, 0.7));
    chain.rotation.x = Math.PI / 2;
    chain.position.y = IN(1.4);
    yawG.add(chain);
  }
  m.addDriver('turret', (yaw) => {
    yawG.rotation.y = yaw;
    pinG.rotation.y = (-yaw * gearR) / pinR;
  });
  yawG.rotation.y = t.home;
  return yawG;
}

/**
 * Dye rotor: vaned disc on a central hub, spinning about vertical (driver 'rotor' = angle). The vanes
 * sweep at the pile's fin `pitch` (the same angle the FUEL physics uses), the rim is a separate ring,
 * and the hub sits on a bearing + gearbox under the disc, down to the belly pan.
 */
export function dyeRotorModel(m: RobotModel, s: { x: number; z: number; r: number; y: number; color: number; rim?: number; pitch?: number; floor?: number }) {
  const fixed = new THREE.Group();
  fixed.position.set(s.x, s.y, s.z);
  m.root.add(fixed);
  const g = new THREE.Group();
  g.position.set(s.x, s.y, s.z);
  m.root.add(g);
  const holes: P2[][] = [];
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + 0.12;
    const a1 = ((i + 1) / 8) * Math.PI * 2 - 0.12;
    holes.push(arcBand(s.r * 0.36, s.r * 0.86, a0, a1, 6).reverse());
  }
  const mat = M.plastic(s.color, 0.5);
  const rimMat = M.plastic(s.rim ?? s.color, 0.5);
  const disk = plate(circle(0, 0, s.r, 48).reverse(), holes, IN(0.25), mat);
  disk.rotation.x = -Math.PI / 2;
  g.add(disk);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r, IN(2.5), 48, 1, true), rimMat);
  (rim.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  rim.position.y = IN(1.25);
  g.add(rim);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(s.r, IN(0.12), 6, 48), rimMat);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = IN(2.5);
  g.add(lip);
  // Central hub: boss with a bolt circle.
  const hubR = s.r * 0.26;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR, IN(1.2), 28), M.anodized(0x2b2e33));
  hub.position.y = IN(0.6);
  g.add(hub);
  const hubBolts: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    hubBolts.push(new THREE.Vector3(Math.cos(a) * hubR * 0.7, -Math.sin(a) * hubR * 0.7, IN(1.2) + IN(0.05)));
  }
  const hb = boltHeads(hubBolts);
  hb.rotation.x = -Math.PI / 2;
  g.add(hb);
  // Curved vanes from the hub to the rim, swept at the fin pitch.
  const pitch = s.pitch ?? 0.44;
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2;
    const pts: P2[] = [];
    const N = 8;
    for (let k = 0; k <= N; k++) {
      const r = hubR + ((s.r - hubR) * k) / N;
      // Logarithmic spiral: constant angle `pitch` to the radial direction.
      const a = a0 + Math.tan(pitch) * Math.log(r / hubR);
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const vane = new THREE.Group();
    for (let k = 0; k < N; k++) {
      const [ax, az] = pts[k];
      const [bx, bz] = pts[k + 1];
      const seg = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(bx - ax, bz - az) + IN(0.05), IN(1.8), IN(0.25)), rimMat);
      seg.position.set((ax + bx) / 2, IN(0.9), (az + bz) / 2);
      seg.rotation.y = -Math.atan2(bz - az, bx - ax);
      vane.add(seg);
    }
    g.add(vane);
  }
  // Fixed under the disc: bearing housing and the gearbox + motor to the belly pan.
  const floor = s.floor ?? IN(1.2);
  const drop = Math.max(IN(0.6), s.y - floor);
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(hubR * 0.8, hubR * 0.9, drop, 24), M.anodized(0x2b2e33));
  housing.position.y = -drop / 2;
  fixed.add(housing);
  const gbx = new THREE.Mesh(new THREE.BoxGeometry(IN(2.2), Math.min(drop, IN(1.4)), IN(2.2)), M.anodized(0x1c1e22));
  gbx.position.set(hubR + IN(1.2), -drop + Math.min(drop, IN(1.4)) / 2, 0);
  fixed.add(gbx);
  m.addDriver('rotor', (a) => (g.rotation.y = -a));
  return g;
}

let carbonTex: THREE.CanvasTexture | null = null;
/** Carbon-fiber sheet (2x2 twill look; plain dark material outside a browser). */
export function carbon(): THREE.Material {
  if (!carbonTex && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d')!;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#26282c' : '#16171a';
        ctx.fillRect(i * 8, j * 8, 8, 8);
      }
    carbonTex = new THREE.CanvasTexture(c);
    carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping;
    carbonTex.repeat.set(1 / 0.012, 1 / 0.012);
    carbonTex.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshStandardMaterial({ color: 0xffffff, map: carbonTex, roughness: 0.35, metalness: 0.2 });
}

/** Hopper floor slope helper: floor height at x between two points. */
export const floorAt = (a: P2, b: P2) => (x: number) => a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);

export { IN };

/** Slapdown arm from a pivot to the deployed roller center (intake frame), folding up to `stow` (rad). */
export function slapdown(pivot: P2, deployed: P2, stow: number) {
  const dx = deployed[0] - pivot[0];
  const dy = deployed[1] - pivot[1];
  return { kind: 'pivot' as const, pivot, stow, deploy: Math.atan2(dy, dx), roller: [Math.hypot(dx, dy), 0] as P2 };
}

/** Linear intake whose roller travels from `stowed` to `deployed` (intake frame). */
export function linear(stowed: P2, deployed: P2) {
  return { kind: 'slide' as const, roller: stowed, dir: Math.atan2(deployed[1] - stowed[1], deployed[0] - stowed[0]), travel: Math.hypot(deployed[0] - stowed[0], deployed[1] - stowed[1]) };
}
