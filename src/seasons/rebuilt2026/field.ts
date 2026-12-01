import * as THREE from 'three';
import { RAPIER } from '../../physics/Physics';
import type { FieldBuilder } from '../../field/FieldBuilder';
import { decal, markerTexture } from '../../render/decals';
import { inches } from '../../util/units';
import type { Alliance } from '../types';
import * as C from './constants';

/*
 * REBUILT field, modeled on the 2026 game manual figures (section 5). The signature read is a
 * continuous alliance-colored barrier row across the field at each HUB:
 *   guardrail · TRENCH arm · TRENCH pylon · BUMP · HUB · BUMP · TRENCH pylon · TRENCH arm · guardrail
 * with the dense FUEL block in the NEUTRAL ZONE between the two rows.
 * HUB (5.4): black body with the teal season panel, AprilTags, lit "top angles", a hexagonal
 * opening at 72" and a net behind it. BUMP (5.5): two 15° HDPE ramps. TRENCH (5.6): an arm
 * 22.25" off the carpet on a support pylon. TOWER (5.8): black TOWER WALL + base plate with a
 * powder-coated ladder (two UPRIGHTS, three RUNGS) and gray support arms.
 * Gameplay colliders (HUB walls, net, BUMP hulls, TRENCH arm, UPRIGHTS) are unchanged in spirit:
 * the rules and shot planner depend on them.
 */
type P2 = [number, number];
const L = C.FIELD_LENGTH;
const W = C.FIELD_WIDTH;
const BLUE = '#2f74ff';
const RED = '#ff3b3b';
const TAPE = 0.0508;
const ALLIANCES: Alliance[] = ['blue', 'red'];

/** Space under each TRENCH arm (manual 5.6); the rest of the TRENCH width is its support pylon. */
const TRENCH_LANE = inches(50.34);
const ARM = 0.1; // TRENCH arm box-beam height/depth (est. from figure 5-10)
const ARM_TOP = C.TRENCH_CLEAR + ARM;
const PYLON_H = 0.42; // (est.)
const BODY_H = 1.22; // HUB black body (est. from figure 5-5)
const DECK_H = 1.45; // top of the lit "top angles" (est.)

/** HUB light materials (rules switch them for active/inactive). Rebuilt with each field. */
export const hubLights: Partial<Record<Alliance, THREE.MeshStandardMaterial>> = {};

const P = (a: Alliance, x: number, y: number): P2 => (a === 'blue' ? [x, y] : C.rot(x, y));
/** Field heading for a blue-frame heading. */
const H = (a: Alliance, h: number) => (a === 'blue' ? h : h + Math.PI);

/** Bump lanes (y ranges) beside the hub. */
export function bumpLanes(): [number, number][] {
  return [
    [C.TRENCH_W, C.CENTER_Y - C.HUB_SIZE / 2],
    [C.CENTER_Y + C.HUB_SIZE / 2, W - C.TRENCH_W],
  ];
}

type Mats = ReturnType<typeof makeMats>;
let M: Mats;

function makeMats(b: FieldBuilder) {
  const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    hdpe: { blue: b.mat.hdpeBlue, red: b.mat.hdpeRed } as Record<Alliance, THREE.Material>,
    /** Orange-peel HDPE ramp surface with fastener rows (UVs in meters). */
    ramp: { blue: std(0x2153c8, 0.5, 0.04, { map: hdpeTexture() }), red: std(0xcb252d, 0.5, 0.04, { map: hdpeTexture() }) } as Record<Alliance, THREE.Material>,
    hdpeDark: { blue: std(0x173a8c, 0.5, 0.05), red: std(0x8c171d, 0.5, 0.05) } as Record<Alliance, THREE.Material>,
    /** Powder-coated steel (TOWER ladder, DEPOT barriers). */
    coat: { blue: std(0x1d55d6, 0.32, 0.35), red: std(0xd2232c, 0.32, 0.35) } as Record<Alliance, THREE.Material>,
    black: b.mat.darkPanel,
    frame: std(0xc6cbd1, 0.38, 0.75),
    white: std(0xf0f1f3, 0.55, 0.05),
    funnel: std(0xdfe3e8, 0.42, 0.2, { side: THREE.DoubleSide }),
    interior: std(0x30343a, 0.75, 0.2, { side: THREE.DoubleSide }),
    net: netMaterial(),
  };
}

let hdpeTex: THREE.CanvasTexture | null = null;
function hdpeTexture() {
  if (hdpeTex) return hdpeTex;
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  let seed = 11;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 232 + (seed % 23);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = 'rgba(16,16,20,0.8)';
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) {
      ctx.beginPath();
      ctx.arc(32 + i * 64, 64 + j * 128, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  hdpeTex = new THREE.CanvasTexture(c);
  hdpeTex.wrapS = hdpeTex.wrapT = THREE.RepeatWrapping;
  hdpeTex.repeat.set(2, 2); // 0.5 m tiles
  hdpeTex.colorSpace = THREE.SRGBColorSpace;
  hdpeTex.anisotropy = 8;
  return hdpeTex;
}

function netMaterial() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 64; i += 16) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 64);
    ctx.moveTo(0, i);
    ctx.lineTo(64, i);
  }
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4); // shape UVs are in meters: ~6 cm mesh
  // Translucent rather than alpha-tested: reads as netting up close and a dark veil from afar.
  return new THREE.MeshStandardMaterial({ color: 0x15171a, alphaMap: t, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, roughness: 0.85 });
}

/** Season signage: teal panel with a dashed border, a block emblem and the game name. */
const signCache = new Map<string, THREE.CanvasTexture>();
function signTexture(kind: 'hub' | 'tower'): THREE.CanvasTexture {
  const hit = signCache.get(kind);
  if (hit) return hit;
  const w = 512;
  const h = kind === 'hub' ? 420 : 400;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const path = (inset: number) => {
    const r = 16;
    ctx.beginPath();
    ctx.moveTo(inset + r, inset);
    ctx.lineTo(w - inset - r, inset);
    ctx.quadraticCurveTo(w - inset, inset, w - inset, inset + r);
    ctx.lineTo(w - inset, h - inset);
    if (kind === 'hub') {
      ctx.lineTo(w * 0.6, h - inset);
      ctx.lineTo(w * 0.5, h - inset - 30);
      ctx.lineTo(w * 0.4, h - inset);
    }
    ctx.lineTo(inset, h - inset);
    ctx.lineTo(inset, inset + r);
    ctx.quadraticCurveTo(inset, inset, inset + r, inset);
    ctx.closePath();
  };
  path(4);
  ctx.fillStyle = '#4d94a4';
  ctx.fill();
  ctx.setLineDash([16, 10]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(232,244,246,0.8)';
  path(20);
  ctx.stroke();
  ctx.setLineDash([]);
  // Isometric block emblem
  const cx = w / 2;
  const cy = h * 0.33;
  const s = h * 0.12;
  const face = (pts: [number, number][], col: string) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#121314';
    ctx.stroke();
  };
  face([[cx, cy - s], [cx + s * 1.25, cy - s * 0.38], [cx, cy + s * 0.25], [cx - s * 1.25, cy - s * 0.38]], '#f6bd30');
  face([[cx - s * 1.25, cy - s * 0.38], [cx, cy + s * 0.25], [cx, cy + s * 1.15], [cx - s * 1.25, cy + s * 0.52]], '#ec5b26');
  face([[cx + s * 1.25, cy - s * 0.38], [cx, cy + s * 0.25], [cx, cy + s * 1.15], [cx + s * 1.25, cy + s * 0.52]], '#c2401d');
  ctx.fillStyle = '#121314';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = Math.round(h * 0.22);
  const font = () => `italic 900 ${size}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;
  ctx.font = font();
  while (ctx.measureText('REBUILT').width > w * 0.78 && size > 20) {
    size -= 4;
    ctx.font = font();
  }
  ctx.fillText('REBUILT', cx, h * 0.7);
  ctx.font = `600 ${Math.round(h * 0.055)}px "Barlow", Arial, sans-serif`;
  ctx.fillText('FIRST ROBOTICS COMPETITION · 2026', cx, h * 0.82);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  signCache.set(kind, t);
  return t;
}

function drawMarkings(ctx: CanvasRenderingContext2D) {
  const line = (pts: P2[], color: string, width = TAPE) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  // CENTER LINE (white) and the alliance-colored ROBOT STARTING LINES (manual 5.3)
  line([[C.CENTER_X, 0], [C.CENTER_X, W]], '#e8e8e8');
  line([[C.ALLIANCE_ZONE, 0], [C.ALLIANCE_ZONE, W]], BLUE, TAPE * 1.3);
  line([[L - C.ALLIANCE_ZONE, 0], [L - C.ALLIANCE_ZONE, W]], RED, TAPE * 1.3);
}

export function buildRebuiltField(b: FieldBuilder) {
  M = makeMats(b);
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
  for (const a of ALLIANCES) {
    buildHub(b, a);
    for (const [y0, y1] of bumpLanes()) bump(b, a, y0, y1);
    trench(b, a, true);
    trench(b, a, false);
    buildTower(b, a);
    buildDepot(b, a);
    buildOutpost(b, a);
    buildAllianceEnd(b, a);
  }
}

// ---------------------------------------------------------------------------------- helpers

/** Place a decal plane at a field point, facing field heading `facing`. */
function sign(b: FieldBuilder, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, facing: number) {
  const d = decal(tex, w, h);
  d.position.copy(b.frame.toWorld(x, y, z));
  d.rotation.y = facing + Math.PI / 2;
  b.add(d);
  return d;
}

/** Cylinder between two points (in its parent's frame). */
function tube(p0: THREE.Vector3, p1: THREE.Vector3, r: number, mat: THREE.Material) {
  const d = new THREE.Vector3().subVectors(p1, p0);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat);
  m.position.copy(p0).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  return m;
}

/**
 * A convex (x, h) profile extruded across field y ∈ [y0, y1] at field x. Materials: [end caps,
 * profile faces]. The optional collider profile defaults to the visual one.
 */
function profilePrism(b: FieldBuilder, x: number, y0: number, y1: number, prof: P2[], mats: THREE.Material[], colliderProf: P2[] | null = prof) {
  const shape = new THREE.Shape(prof.map(([px, ph]) => new THREE.Vector2(px, ph)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    // Depth runs from y1 toward y0 so the field→world mapping stays a pure translation
    // (keeps the triangle winding, i.e. faces stay front-facing).
    b.frame.toWorld(x + pos.getX(i), y1 - pos.getZ(i), pos.getY(i), v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mats);
  m.castShadow = true;
  m.receiveShadow = true;
  b.add(m);
  if (colliderProf) {
    const pts: number[] = [];
    for (const [px, ph] of colliderProf)
      for (const y of [y0, y1]) {
        b.frame.toWorld(x + px, y, ph, v);
        pts.push(v.x, v.y, v.z);
      }
    const desc = RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
    if (desc) b.fieldCollider(desc, 0.6, 0);
  }
  return m;
}

// --------------------------------------------------------------------------------------- HUB

function buildHub(b: FieldBuilder, a: Alliance) {
  const s = C.HUB_SIZE;
  const t = 0.05;
  const X = C.HUB_X;
  const Y = C.CENTER_Y;
  const at = (dx: number, dy: number) => P(a, X + dx, Y + dy);
  const vis = { collide: false } as const;
  const front = H(a, Math.PI); // faces own alliance wall
  const back = H(a, 0); // faces the NEUTRAL ZONE
  const [cx, cy] = at(0, 0);

  // Physics: thin walls up to the opening (hollow, so FUEL falls in and is counted).
  for (const [dx, dy, sx, sy] of [
    [s / 2 - t / 2, 0, t, s],
    [-s / 2 + t / 2, 0, t, s],
    [0, s / 2 - t / 2, s, t],
    [0, -s / 2 + t / 2, s, t],
  ] as const) {
    const [px, py] = at(dx, dy);
    b.box(px, py, 0, C.HUB_OPEN_H, sx, sy, 0, b.mat.steel, { invisible: true });
  }

  // Alliance-colored skirt: the BUMP row runs under the HUB.
  b.box(cx, cy, 0, 0.035, s + 0.06, s + 0.06, 0, M.hdpe[a], vis);
  // Black front and back panels; the back has the gray exit manifold at its base.
  const [fx, fy] = at(-s / 2 + 0.012, 0);
  b.box(fx, fy, 0.035, BODY_H, 0.024, s, 0, M.black, vis);
  const [kx, ky] = at(s / 2 - 0.012, 0);
  b.box(kx, ky, 0.25, BODY_H, 0.024, s, 0, M.black, vis);
  b.box(kx, ky, 0.035, 0.25, 0.024, s, 0, b.mat.sheetGray, vis);
  // Side faces: aluminum frame with polycarbonate panels (the internals show through).
  for (const side of [-1, 1]) {
    const [px, py] = at(0, side * (s / 2 - 0.01));
    b.box(px, py, 0.035, BODY_H, s - 0.06, 0.008, 0, b.mat.polycarb, { collide: false, castShadow: false });
    const [rx, ry] = at(0, side * (s / 2 - 0.02));
    for (const h of [0.035, 0.45, 0.86]) b.box(rx, ry, h, h + 0.04, s - 0.04, 0.04, 0, M.frame, vis);
    for (const dx of [-s / 2 + 0.02, 0, s / 2 - 0.02]) {
      const [qx, qy] = at(dx, side * (s / 2 - 0.02));
      b.box(qx, qy, 0.035, BODY_H, 0.04, 0.04, 0, M.frame, vis);
    }
  }
  // Interior ramp toward the exits (seen through the side panels)
  const run = s - 0.1;
  const drop = 0.85;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(run, drop), 0.014, s - 0.12), M.interior);
  ramp.position.copy(b.frame.toWorld(cx, cy, 0.25 + drop / 2));
  ramp.rotation.y = back;
  ramp.rotation.z = -Math.atan2(drop, run);
  b.add(ramp);

  // Lit "top angles": a square frustum from the body to the deck, with DMX light bars.
  const rBot = (s + 0.012) / Math.SQRT2;
  const rTop = 0.86 / Math.SQRT2;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, DECK_H - BODY_H, 4, 1, true), b.mat.sheetGray);
  crown.rotation.y = Math.PI / 4;
  crown.position.copy(b.frame.toWorld(cx, cy, (BODY_H + DECK_H) / 2));
  crown.castShadow = true;
  b.add(crown);
  b.box(cx, cy, DECK_H - 0.012, DECK_H, 0.86, 0.86, 0, M.frame, vis);
  b.box(cx, cy, BODY_H - 0.02, BODY_H + 0.01, s + 0.03, s + 0.03, 0, M.frame, vis);
  const color = a === 'blue' ? 0x2f74ff : 0xff3b3b;
  const lightMat = (hubLights[a] = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8, side: THREE.DoubleSide }));
  const rAt = (h: number) => rBot + ((rTop - rBot) * (h - BODY_H)) / (DECK_H - BODY_H);
  const h1 = BODY_H + 0.07;
  const h2 = BODY_H + 0.15;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(rAt(h2) + 0.008, rAt(h1) + 0.008, h2 - h1, 4, 1, true), lightMat);
  band.rotation.y = Math.PI / 4;
  band.position.copy(b.frame.toWorld(cx, cy, (h1 + h2) / 2));
  b.add(band);

  // Hexagonal opening (corners toward the alliance walls, figure 5-6), 41.7" at 72".
  const R0 = 0.3;
  const R1 = C.HUB_OPEN_R;
  const fh = C.HUB_OPEN_H - DECK_H;
  const funnel = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(R0, 0), new THREE.Vector2(R1, fh), new THREE.Vector2(R1 + 0.006, fh + 0.03)], 6), M.funnel);
  funnel.rotation.y = Math.PI / 6;
  funnel.position.copy(b.frame.toWorld(cx, cy, DECK_H));
  funnel.castShadow = true;
  b.add(funnel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R1 + 0.004, 0.014, 4, 6), M.frame);
  rim.rotation.x = Math.PI / 2;
  rim.position.copy(b.frame.toWorld(cx, cy, C.HUB_OPEN_H + 0.03));
  b.add(rim);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(R0 - 0.01, 6), lightMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.copy(b.frame.toWorld(cx, cy, DECK_H + 0.004));
  b.add(glow);

  // Signage and AprilTags
  const [sx, sy] = at(-s / 2 - 0.004, 0);
  sign(b, signTexture('hub'), 1.0, 0.82, sx, sy, 0.6, front);
  for (const [k, dir] of [
    [0, front],
    [1, back],
  ] as const) {
    for (const off of [-0.32, 0.32]) {
      const px = cx + Math.cos(dir) * (s / 2 + 0.004) - Math.sin(dir) * off;
      const py = cy + Math.sin(dir) * (s / 2 + 0.004) + Math.cos(dir) * off;
      sign(b, markerTexture(k * 2 + (off > 0 ? 1 : 0) + (a === 'blue' ? 20 : 40)), 0.2, 0.2, px, py, 1.08, dir);
    }
  }
  for (const side of [-1, 1]) {
    const dir = side > 0 ? H(a, Math.PI / 2) : H(a, -Math.PI / 2);
    for (const off of [-0.3, 0.3]) {
      const px = cx + Math.cos(dir) * (s / 2 + 0.004) - Math.sin(dir) * off;
      const py = cy + Math.sin(dir) * (s / 2 + 0.004) + Math.cos(dir) * off;
      sign(b, markerTexture(side + off * 10 + (a === 'blue' ? 25 : 45)), 0.2, 0.2, px, py, 1.08, dir);
    }
  }
  // Four exits at the base toward the NEUTRAL ZONE
  const hole = blackTexture();
  for (const off of [-0.42, -0.14, 0.14, 0.42]) {
    const px = cx + Math.cos(back) * (s / 2 + 0.004) - Math.sin(back) * off;
    const py = cy + Math.sin(back) * (s / 2 + 0.004) + Math.cos(back) * off;
    sign(b, hole, 0.22, 0.15, px, py, 0.13, back);
  }

  // Net structure behind the opening (blocks most shots from the wrong side).
  const netH = 1.1;
  const topW = 0.92;
  const g = new THREE.Group();
  const [nx, ny] = at(s / 2 + 0.02, 0);
  g.position.copy(b.frame.toWorld(nx, ny, C.HUB_OPEN_H - 0.02));
  g.rotation.y = back + Math.PI / 2;
  const net = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-s / 2, 0), new THREE.Vector2(s / 2, 0), new THREE.Vector2(topW / 2, netH), new THREE.Vector2(-topW / 2, netH)])),
    M.net,
  );
  g.add(net);
  const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  for (const [p, q] of [
    [V(-s / 2, 0), V(-topW / 2, netH)],
    [V(s / 2, 0), V(topW / 2, netH)],
    [V(-topW / 2, netH), V(topW / 2, netH)],
    [V(-s / 2, 0), V(s / 2, 0)],
  ])
    g.add(tube(p, q, 0.016, b.mat.aluminumDark));
  b.add(g);
  g.updateMatrixWorld(true);
  b.box(nx, ny, C.HUB_OPEN_H, C.HUB_OPEN_H + netH, 0.03, s, 0, b.mat.steel, { invisible: true });
  // Support struts from the front corners of the top angles up to the top of the net
  for (const side of [-1, 1]) {
    const [px, py] = at(-s / 2 + 0.08, side * (s / 2 - 0.05));
    const p0 = b.frame.toWorld(px, py, BODY_H + 0.03);
    const p1 = g.localToWorld(V((side * topW) / 2, netH));
    b.add(tube(p0, p1, 0.014, b.mat.aluminumDark));
  }
}

let holeTex: THREE.CanvasTexture | null = null;
function blackTexture() {
  if (holeTex) return holeTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9aa1a9';
  ctx.fillRect(0, 0, 64, 48);
  const g = ctx.createLinearGradient(0, 0, 0, 48);
  g.addColorStop(0, '#000000');
  g.addColorStop(1, '#1b1d20');
  ctx.fillStyle = g;
  ctx.fillRect(4, 4, 56, 44);
  holeTex = new THREE.CanvasTexture(c);
  holeTex.colorSpace = THREE.SRGBColorSpace;
  return holeTex;
}

// ------------------------------------------------------------------------------ BUMP / TRENCH

/** BUMP (5.5): two 15° HDPE ramps meeting at a ridge, across a bump lane. */
function bump(b: FieldBuilder, a: Alliance, y0: number, y1: number) {
  const half = C.BUMP_D / 2;
  const h = C.BUMP_H;
  const top = 0.03;
  const lip = 0.012;
  const [x, ya, yb] = a === 'blue' ? [C.HUB_X, y0, y1] : [L - C.HUB_X, W - y1, W - y0];
  profilePrism(
    b,
    x,
    ya,
    yb,
    [
      [-half, 0],
      [half, 0],
      [half, lip],
      [top, h],
      [-top, h],
      [-half, lip],
    ],
    [M.hdpeDark[a], M.ramp[a]],
    [
      [-half, 0],
      [half, 0],
      [top, h],
      [-top, h],
    ],
  );
}

/** TRENCH (5.6): support pylon at the BUMP end and an arm out to the guardrail. */
function trench(b: FieldBuilder, a: Alliance, near: boolean) {
  const X = C.HUB_X;
  const vis = { collide: false } as const;
  // Blue frame: `near` is the guardrail at y = 0.
  const lane: P2 = near ? [0, TRENCH_LANE] : [W - TRENCH_LANE, W];
  const py: P2 = near ? [TRENCH_LANE, C.TRENCH_W] : [W - C.TRENCH_W, W - TRENCH_LANE];
  const pyc = (py[0] + py[1]) / 2;
  const pw = py[1] - py[0];
  const half = C.TRENCH_D / 2;
  const [x, ya, yb] = a === 'blue' ? [X, py[0], py[1]] : [L - X, W - py[1], W - py[0]];
  profilePrism(
    b,
    x,
    ya,
    yb,
    [
      [-half, 0],
      [half, 0],
      [half, 0.03],
      [0.17, PYLON_H],
      [-0.17, PYLON_H],
      [-half, 0.03],
    ],
    [M.hdpeDark[a], M.ramp[a]],
  );
  // Cap block carrying the arm
  const [cx, cy] = P(a, X, pyc);
  b.box(cx, cy, PYLON_H, ARM_TOP, 0.34, pw, 0, M.hdpe[a]);
  b.box(cx, cy, ARM_TOP, ARM_TOP + 0.008, 0.36, pw + 0.02, 0, M.hdpeDark[a], vis);
  // Arm over the lane (robots ≤ 22.25" drive underneath)
  const [ax, ay] = P(a, X, (lane[0] + lane[1]) / 2);
  b.box(ax, ay, C.TRENCH_CLEAR, ARM_TOP, ARM, TRENCH_LANE + 0.02, 0, M.hdpe[a]);
  const [gx, gy] = P(a, X, near ? 0.05 : W - 0.05);
  b.box(gx, gy, C.TRENCH_CLEAR - 0.07, ARM_TOP + 0.03, 0.15, 0.1, 0, M.hdpeDark[a], vis);
  // AprilTag holder (tags both ways) and the light/electronics box on top of the pylon
  const [tx, ty] = P(a, X - 0.08, pyc);
  b.box(tx, ty, ARM_TOP, C.TRENCH_H, 0.06, 0.25, 0, M.white, vis);
  for (const f of [0, Math.PI]) {
    const [sx, sy] = P(a, X - 0.08 + Math.cos(f) * 0.032, pyc);
    sign(b, markerTexture((near ? 60 : 70) + (f ? 1 : 0) + (a === 'blue' ? 0 : 5)), 0.2, 0.2, sx, sy, ARM_TOP + 0.19, H(a, f));
  }
  const [ex, ey] = P(a, X + 0.08, pyc);
  b.box(ex, ey, ARM_TOP, ARM_TOP + 0.13, 0.17, 0.17, 0, M.frame, vis);
  b.box(ex, ey, ARM_TOP + 0.16, ARM_TOP + 0.18, 0.05, 0.26, 0, M.black, vis);
  for (const o of [-0.1, 0.1]) {
    const [hx, hy] = P(a, X + 0.08, pyc + o);
    b.box(hx, hy, ARM_TOP + 0.13, ARM_TOP + 0.16, 0.02, 0.02, 0, M.black, vis);
    const p0 = b.frame.toWorld(...P(a, X - 0.14, pyc + o * 0.6), ARM_TOP + 0.08);
    const p1 = b.frame.toWorld(...P(a, X + 0.22, pyc + o * 0.6), ARM_TOP + 0.08);
    b.add(tube(p0, p1, 0.009, b.mat.aluminum));
  }
}

// ------------------------------------------------------------------------------------ TOWER

function buildTower(b: FieldBuilder, a: Alliance) {
  const vis = { collide: false } as const;
  const Y = C.TOWER_Y;
  const face = H(a, 0);
  // TOWER WALL in front of the alliance wall, sign above, AprilTags below.
  const [wx, wy] = P(a, 0.015, Y);
  b.box(wx, wy, 0, C.TOWER_H, 0.03, C.TOWER_W, 0, M.black);
  b.box(wx, wy, C.TOWER_H - 0.03, C.TOWER_H, 0.05, C.TOWER_W + 0.02, 0, M.frame, vis);
  const [sx, sy] = P(a, 0.032, Y);
  sign(b, signTexture('tower'), 1.12, 0.875, sx, sy, 1.47, face);
  for (const [k, off] of [
    [0, -0.21],
    [1, 0.21],
  ] as const) {
    const [tx, ty] = P(a, 0.032, Y + off);
    sign(b, markerTexture(80 + k + (a === 'blue' ? 0 : 5)), 0.2, 0.2, tx, ty, 0.6, face);
  }
  // TOWER BASE plate
  const baseD = inches(45.18);
  const [bx, by] = P(a, baseD / 2, Y);
  b.box(bx, by, 0, 0.008, baseD, inches(39), 0, M.black, vis);
  // UPRIGHTS with support arms to the wall (28.4"–43.4" off the floor)
  const low = inches(28.4);
  const high = inches(43.38);
  for (const side of [-1, 1]) {
    const uy = Y + side * (C.UPRIGHT_SPACING / 2);
    const [ux, uyy] = P(a, C.RUNG_X, uy);
    b.box(ux, uyy, 0, C.UPRIGHT_H, inches(3.5), inches(1.5), 0, M.coat[a]);
    b.box(ux, uyy, 0, 0.012, 0.14, 0.09, 0, M.coat[a], vis);
    const w0 = P(a, 0.03, uy - side * 0.06);
    const u0 = P(a, C.RUNG_X - 0.05, uy);
    b.beam(w0, u0, low, low + 0.05, 0.045, b.mat.sheetGray, vis);
    b.beam(w0, u0, high - 0.05, high, 0.045, b.mat.sheetGray, vis);
    b.add(tube(b.frame.toWorld(w0[0], w0[1], low + 0.05), b.frame.toWorld(u0[0], u0[1], high - 0.05), 0.02, b.mat.sheetGray));
  }
  // RUNGS: 1.66" OD, extend 5.875" past each UPRIGHT
  const rungLen = C.UPRIGHT_SPACING + 2 * inches(0.75 + 5.875);
  for (const rh of C.RUNG_H) {
    const p0 = P(a, C.RUNG_X, Y - rungLen / 2);
    const p1 = P(a, C.RUNG_X, Y + rungLen / 2);
    b.add(tube(b.frame.toWorld(p0[0], p0[1], rh), b.frame.toWorld(p1[0], p1[1], rh), inches(1.66) / 2, M.coat[a]));
  }
}

// ---------------------------------------------------------------------------- DEPOT / OUTPOST

function buildDepot(b: FieldBuilder, a: Alliance) {
  const vis = { collide: false } as const;
  const y0 = C.DEPOT_Y - C.DEPOT_W / 2;
  const y1 = C.DEPOT_Y + C.DEPOT_W / 2;
  const [cx, cy] = P(a, C.DEPOT_D / 2, C.DEPOT_Y);
  b.box(cx, cy, 0, 0.004, C.DEPOT_D, C.DEPOT_W, 0, M.hdpeDark[a], vis);
  // 3" wide, 1" tall powder-coated barriers on the three open sides
  const bw = inches(3);
  const bh = inches(1.125);
  for (const [p, q] of [
    [P(a, 0, y0 + bw / 2), P(a, C.DEPOT_D, y0 + bw / 2)],
    [P(a, 0, y1 - bw / 2), P(a, C.DEPOT_D, y1 - bw / 2)],
    [P(a, C.DEPOT_D - bw / 2, y0), P(a, C.DEPOT_D - bw / 2, y1)],
  ] as [P2, P2][])
    b.beam(p, q, 0, bh, bw, M.coat[a], vis);
}

const fuelMat = new THREE.MeshStandardMaterial({ color: 0xffd21a, roughness: 0.75 });
const fuelGeo = new THREE.SphereGeometry(C.FUEL_R, 14, 10);

/** OUTPOST (5.9): corner assembly with the 15° CHUTE, its door, and the CORRAL slot. */
function buildOutpost(b: FieldBuilder, a: Alliance) {
  const vis = { collide: false } as const;
  const face = H(a, 0);
  const Y = C.OUTPOST_Y;
  const open = inches(31.8);
  const depth = 0.72;
  // Tube frame behind the wall line
  for (const fx of [-0.04, -depth])
    for (const fy of [Y - 0.5, Y + 0.5]) {
      const [x, y] = P(a, fx, fy);
      b.box(x, y, 0, 1.85, 0.05, 0.05, 0, b.mat.aluminum, vis);
    }
  for (const h of [0.02, 1.0, 1.82]) {
    for (const fx of [-0.04, -depth]) b.beam(P(a, fx, Y - 0.5), P(a, fx, Y + 0.5), h, h + 0.035, 0.04, b.mat.aluminum, vis);
    for (const fy of [Y - 0.5, Y + 0.5]) b.beam(P(a, -0.04, fy), P(a, -depth, fy), h, h + 0.035, 0.04, b.mat.aluminum, vis);
  }
  // CHUTE: 15° slope down to the 28.1" opening, FUEL waiting on it
  const slope = (15 * Math.PI) / 180;
  const len = depth / Math.cos(slope);
  const zLow = C.OUTPOST_FEED_H;
  const chute = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, open), b.mat.sheetGray);
  const [mx, my] = P(a, -depth / 2, Y);
  chute.position.copy(b.frame.toWorld(mx, my, zLow + (depth / 2) * Math.tan(slope)));
  chute.rotation.y = face;
  chute.rotation.z = -slope; // rises away from the field
  b.add(chute);
  for (const side of [-1, 1]) {
    const [wx, wy] = P(a, -depth / 2, Y + (side * open) / 2);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 0.01), b.mat.polycarb);
    wall.position.copy(b.frame.toWorld(wx, wy, zLow + (depth / 2) * Math.tan(slope) + 0.1));
    wall.rotation.y = face;
    wall.rotation.z = -slope;
    b.add(wall);
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 5; j++) {
      const fx = -0.1 - i * 0.155;
      const [x, y] = P(a, fx, Y - 0.31 + j * 0.155);
      const ball = new THREE.Mesh(fuelGeo, fuelMat);
      ball.position.copy(b.frame.toWorld(x, y, zLow + -fx * Math.tan(slope) + C.FUEL_R + 0.01));
      ball.castShadow = true;
      b.add(ball);
    }
  // CHUTE DOOR: black V-shaped HDPE arm in front of the chute
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.46, 0.09), M.black);
    const [x, y] = P(a, -0.07, Y + side * 0.15);
    arm.position.copy(b.frame.toWorld(x, y, zLow + 0.3));
    arm.rotation.x = side * (a === 'blue' ? -0.62 : 0.62); // tops splay outward: a V
    arm.castShadow = true;
    b.add(arm);
  }
  // Field face: sheet panel, the feed opening, the CORRAL slot at the base, AprilTags
  const hole = blackTexture();
  const [fx, fy] = P(a, 0.004, Y);
  sign(b, hole, open, inches(7), fx, fy, zLow + inches(3.5), face);
  sign(b, hole, inches(32), inches(7), fx, fy, inches(1.88 + 3.5), face);
  for (const [k, off] of [
    [0, -0.2],
    [1, 0.2],
  ] as const) {
    const [tx, ty] = P(a, 0.004, Y + off);
    sign(b, markerTexture(90 + k + (a === 'blue' ? 0 : 5)), 0.2, 0.2, tx, ty, 0.43, face);
  }
}

function buildAllianceEnd(b: FieldBuilder, a: Alliance) {
  const wallX = a === 'blue' ? 0 : L;
  const s = a === 'blue' ? 1 : -1;
  const vis = { collide: false } as const;
  b.box(wallX - s * 0.08, W / 2, C.ALLIANCE_WALL_HEIGHT, C.ALLIANCE_WALL_HEIGHT + 0.08, 0.1, W, 0, a === 'blue' ? b.mat.blueGlow : b.mat.redGlow, vis);
  // DRIVER STATION shelves behind the wall (figure 5-15)
  for (const dy of C.DRIVER_STATIONS_Y) {
    const y = a === 'blue' ? dy : W - dy;
    b.box(wallX - s * 0.2, y, 0.78, 0.82, 0.32, inches(69), 0, b.mat.aluminum, vis);
    b.box(wallX - s * 0.2, y, 0, 0.78, 0.04, inches(69) - 0.1, 0, b.mat.steel, vis);
  }
  b.box(wallX - s * 0.3, W / 2, 3.2, 3.3, 0.25, W + 1.5, 0, b.mat.aluminumDark, { collide: false, castShadow: false });
}
