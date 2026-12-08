import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { brushedTexture, fabricTexture, treadTexture, tubeTexture } from '../render/textures';
import { inches } from '../util/units';

/*
 * Reusable FRC part library for procedural robot models. Everything is built in the robot's
 * local frame: +X forward, +Y up, +Z right. Dimensions in meters.
 */

const shared = new Map<string, THREE.Material>();
function once<T extends THREE.Material>(key: string, make: () => T): T {
  if (!shared.has(key)) shared.set(key, make());
  return shared.get(key) as T;
}

export const M = {
  tube: (color = 0xc9ced4) =>
    once(`tube${color}`, () => {
      const map = tubeTexture().clone();
      map.needsUpdate = true;
      // The hole pattern doubles as a bump map so the drilled holes read as recessed.
      return new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: 1.5, roughness: 0.38, metalness: 0.85 });
    }),
  alu: () => once('alu', () => new THREE.MeshStandardMaterial({ color: 0xc3c8ce, roughness: 0.3, metalness: 0.9 })),
  /** Anodized CNC plate: satin metal with fine machining/brush marks. */
  anodized: (color: number) =>
    once(`ano${color}`, () => {
      // Colored anodize: dyed oxide over aluminum, part metal, part dye (less metallic than bare stock).
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.6 });
      if (typeof document !== 'undefined') {
        // Fine grain (~1 mm streaks): reads as satin up close instead of banding.
        const brush = brushedTexture().clone();
        brush.needsUpdate = true;
        brush.repeat.set(4, 4);
        mat.roughnessMap = brush;
      }
      return mat;
    }),
  /** Powder-coated frame rail / gusset: matte, almost no metallic sheen. */
  powder: (color: number) => once(`pow${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.12 })),
  plastic: (color: number, rough = 0.55) => once(`pl${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 })),
  rubber: () => once('rubber', () => new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.95 })),
  polycarb: () =>
    once('pc', () => new THREE.MeshPhysicalMaterial({ color: 0xdfe9f2, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.585, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })),
  glow: (color: number, i = 2) => once(`glow${color}${i}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.4 })),
};

/** Rectangular aluminum tube (e.g. 2x1). Axis along X. Holes every inch on the wide faces. */
export function tube(length: number, height = inches(1), width = inches(2), color = 0xc9ced4): THREE.Mesh {
  // Extruded tube has radiused corners (~1/16"): the edge highlight is what makes it read as metal stock.
  const geo = new RoundedBoxGeometry(length, height, width, 2, Math.min(0.0016, height * 0.2, width * 0.2));
  // UV-scale: one hole per inch along the length.
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const n = length / inches(1);
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
  const m = new THREE.Mesh(geo, M.tube(color));
  return m;
}

/** Tube from point a to point b (in the XZ plane at height y), e.g. frame rails. */
export function tubeBetween(ax: number, az: number, bx: number, bz: number, y: number, h = inches(1), w = inches(2), color?: number) {
  const len = Math.hypot(bx - ax, bz - az);
  const t = tube(len, h, w, color);
  t.position.set((ax + bx) / 2, y, (az + bz) / 2);
  t.rotation.y = -Math.atan2(bz - az, bx - ax);
  return t;
}

export type P2 = [number, number];

/**
 * Flat plate from an outline with lightening holes, extruded `thickness` along local Z.
 * Plate lies in the XY plane (side plate orientation) centered on z = 0.
 */
export function plate(outline: P2[], holes: P2[][], thickness: number, mat: THREE.Material, bevel = 0.0015): THREE.Mesh {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 10,
  });
  geo.translate(0, 0, -thickness / 2 + bevel);
  return new THREE.Mesh(geo, mat);
}

export const circle = (cx: number, cy: number, r: number, n = 18): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (-i / n) * Math.PI * 2; // clockwise for holes
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

export const roundedRect = (cx: number, cy: number, w: number, h: number, r: number, cw = false): P2[] => {
  const pts: P2[] = [];
  const corners: [number, number, number][] = [
    [cx + w / 2 - r, cy + h / 2 - r, 0],
    [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2],
    [cx - w / 2 + r, cy - h / 2 + r, Math.PI],
    [cx + w / 2 - r, cy - h / 2 + r, Math.PI * 1.5],
  ];
  for (const [x, y, a0] of corners) for (let k = 0; k <= 4; k++) pts.push([x + Math.cos(a0 + (k / 4) * (Math.PI / 2)) * r, y + Math.sin(a0 + (k / 4) * (Math.PI / 2)) * r]);
  return cw ? pts.reverse() : pts;
};

/**
 * Rectangle centered on the origin with rounded +x corners and chamfered -x corners (leg `c`),
 * e.g. a frame or bumper outline with chamfered rear corners. Counter-clockwise unless `cw`.
 */
export const chamferRect = (w: number, h: number, r: number, c: number, cw = false): P2[] => {
  const hx = w / 2;
  const hy = h / 2;
  const pts: P2[] = [];
  const arc = (cx: number, cy: number, a0: number) => {
    for (let k = 0; k <= 4; k++) pts.push([cx + Math.cos(a0 + (k / 4) * (Math.PI / 2)) * r, cy + Math.sin(a0 + (k / 4) * (Math.PI / 2)) * r]);
  };
  arc(hx - r, hy - r, 0);
  pts.push([-hx + c, hy], [-hx, hy - c], [-hx, -hy + c], [-hx + c, -hy]);
  arc(hx - r, -hy + r, -Math.PI / 2);
  return cw ? pts.reverse() : pts;
};

/** Triangle pocket (clockwise), for truss-style lightening. */
export const triPocket = (a: P2, b: P2, c: P2): P2[] => [a, c, b];

/** Cylinder along local Z (shafts, rollers, wheels). */
export function zCylinder(r: number, len: number, mat: THREE.Material, seg = 24): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Wrap a Z-axis cylinder mesh in a group so the group can be spun about Z freely. */
export function spinner(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}

/** FRC wheel: lathed tire with tread + pocketed hub. Axle along Z. */
export function wheel(radius: number, width: number, hubColor: number): THREE.Group {
  const g = new THREE.Group();
  const prof: THREE.Vector2[] = [];
  const r0 = radius * 0.72;
  const sh = Math.min(width * 0.22, radius * 0.18);
  prof.push(new THREE.Vector2(r0, -width / 2));
  prof.push(new THREE.Vector2(radius - sh, -width / 2));
  for (let k = 1; k <= 4; k++) {
    const a = (k / 4) * (Math.PI / 2);
    prof.push(new THREE.Vector2(radius - sh + Math.sin(a) * sh, -width / 2 + sh - Math.cos(a) * sh));
  }
  for (let k = 0; k <= 4; k++) {
    const a = (k / 4) * (Math.PI / 2);
    prof.push(new THREE.Vector2(radius - sh + Math.cos(a) * sh, width / 2 - sh + Math.sin(a) * sh));
  }
  prof.push(new THREE.Vector2(r0, width / 2));
  const tireGeo = new THREE.LatheGeometry(prof, 32);
  const tread = treadTexture().clone();
  tread.needsUpdate = true;
  tread.repeat.set(1, 3);
  const tire = new THREE.Mesh(tireGeo, new THREE.MeshStandardMaterial({ map: tread, bumpMap: tread, bumpScale: 2, roughness: 0.92, metalness: 0 }));
  tire.rotation.x = Math.PI / 2;
  g.add(tire);
  // Hub: disc with 5 pockets on each face.
  const holes = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    return circle(Math.cos(a) * r0 * 0.55, Math.sin(a) * r0 * 0.55, r0 * 0.2, 12);
  });
  const hub = plate(circle(0, 0, r0, 28).reverse(), holes, width * 0.9, M.anodized(hubColor), 0.001);
  g.add(hub);
  const bore = zCylinder(r0 * 0.18, width * 1.05, M.alu(), 6);
  g.add(bore);
  return g;
}

/** Brushless motor (Kraken/NEO-like) standing along +Y from its mounting face. */
export function motor(r = inches(1.2), len = inches(2.4), body = 0x16181b, cap = 0xc3c8ce): THREE.Group {
  const g = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len * 0.82, 24), M.plastic(body, 0.4));
  can.position.y = len * 0.41;
  const fins = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, len * 0.25, 24), M.anodized(0x2b2e33));
  fins.position.y = len * 0.3;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, len * 0.12, 24), M.anodized(cap));
  top.position.y = len * 0.88;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.12, len * 0.12, 8), M.alu());
  pin.position.y = len * 0.98;
  g.add(can, fins, top, pin);
  return g;
}

/**
 * Rounded bumper ring with fabric texture. Returns the mesh; its material is tinted per alliance.
 * `chamfer` > 0: the rear (-x) corners are chamfered, with that leg on the OUTER outline.
 */
export function bumperRing(outerL: number, outerW: number, thickness: number, height: number, bottom: number, color: number, chamfer = 0): THREE.Mesh {
  // Bevel at most 30% of the ring's thickness (a thin backing ring would otherwise invert).
  const bev = Math.min(0.018, height * 0.2, thickness * 0.3);
  const r = 0.035;
  // Offsetting a 45° chamfer inward by d shortens its leg by d(2 - √2).
  const leg = (d: number) => Math.max(0.001, chamfer - d * (2 - Math.SQRT2));
  const outer = chamfer > 0 ? chamferRect(outerL - 2 * bev, outerW - 2 * bev, r, leg(bev)) : roundedRect(0, 0, outerL - 2 * bev, outerW - 2 * bev, r);
  const inner =
    chamfer > 0
      ? chamferRect(outerL - 2 * thickness + 2 * bev, outerW - 2 * thickness + 2 * bev, 0.005, leg(thickness - bev), true)
      : roundedRect(0, 0, outerL - 2 * thickness + 2 * bev, outerW - 2 * thickness + 2 * bev, 0.005, true);
  const shape = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(new THREE.Path(inner.map(([x, y]) => new THREE.Vector2(x, y))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bottom + bev, 0);
  const map = fabricTexture().clone();
  map.needsUpdate = true;
  map.repeat.set(30, 30);
  // Cordura weave: the same texture as a bump map gives the fabric its tooth.
  const mat = new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: 0.8, roughness: 0.92, metalness: 0 });
  return new THREE.Mesh(geo, mat);
}

// ---------------------------------------------------------------------------------------------
// Hardware and assemblies (superstructure detail)

const hexGeo = new Map<string, THREE.CylinderGeometry>();
/** Socket/hex bolt heads at the given points, axis along local Z, as one instanced mesh. */
export function boltHeads(points: THREE.Vector3[], r = inches(0.16), h = inches(0.1), mat: THREE.Material = M.anodized(0x9aa1a9)): THREE.InstancedMesh {
  const key = `${r}:${h}`;
  let geo = hexGeo.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(r, r, h, 6);
    geo.rotateX(Math.PI / 2);
    hexGeo.set(key, geo);
  }
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, points.length));
  const m = new THREE.Matrix4();
  points.forEach((p, i) => inst.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  inst.count = points.length;
  return inst;
}

/** Points every `pitch` along a segment, inset `end` from each end (bolt rows). */
export function boltRow(a: THREE.Vector3, b: THREE.Vector3, pitch = inches(3), end = inches(0.75)): THREE.Vector3[] {
  const len = a.distanceTo(b);
  const usable = len - 2 * end;
  if (usable <= 0) return [a.clone().lerp(b, 0.5)];
  const n = Math.max(1, Math.round(usable / pitch));
  return Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, (end + (usable * i) / n) / len));
}

/**
 * CNC-routed side plate (plate plane = local XY, thickness along Z): runs from x0 to x1, height h0 at x0
 * tapering to h1 at x1 (bottom edge at y = 0), corners radiused. Pocketed with alternating triangles
 * between a top and bottom web, and round holes at `bores` (bearing / shaft locations, radius each)
 * with a solid boss around each one.
 */
export function cncPlate(
  x0: number,
  x1: number,
  h0: number,
  h1: number,
  mat: THREE.Material,
  opts: { t?: number; web?: number; bores?: [number, number, number][]; cells?: number } = {},
): THREE.Mesh {
  const t = opts.t ?? inches(0.19);
  const web = opts.web ?? inches(0.45);
  const bores = opts.bores ?? [];
  const top = (x: number) => h0 + ((h1 - h0) * (x - x0)) / (x1 - x0);
  const rc = Math.min(inches(0.4), (x1 - x0) * 0.1, Math.min(h0, h1) * 0.25);
  const outline: P2[] = [];
  const arc = (cx: number, cy: number, a0: number) => {
    for (let k = 0; k <= 4; k++) outline.push([cx + Math.cos(a0 + (k / 4) * (Math.PI / 2)) * rc, cy + Math.sin(a0 + (k / 4) * (Math.PI / 2)) * rc]);
  };
  arc(x1 - rc, rc, -Math.PI / 2);
  arc(x1 - rc, top(x1) - rc, 0);
  arc(x0 + rc, top(x0) - rc, Math.PI / 2);
  arc(x0 + rc, rc, Math.PI);
  const holes: P2[][] = [];
  const boss = (x: number, y: number) => bores.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br + web * 1.6);
  const cells = opts.cells ?? Math.max(2, Math.round((x1 - x0) / (Math.min(h0, h1) * 0.9)));
  const dx = (x1 - x0 - 2 * web) / cells;
  for (let i = 0; i < cells; i++) {
    const a = x0 + web + i * dx;
    const b = a + dx;
    const ya = top(a) - web;
    const yb = top(b) - web;
    // Two triangles per cell (one pointing up, one down), each inset by half a web.
    const tris: P2[][] =
      i % 2
        ? [
            [[a, web], [b, web], [a, ya]],
            [[b, web], [b, yb], [a, ya]],
          ]
        : [
            [[a, web], [b, web], [b, yb]],
            [[a, web], [b, yb], [a, ya]],
          ];
    for (const tri of tris) {
      const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
      const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      const shrink = tri.map(([x, y]) => {
        const d = Math.hypot(x - cx, y - cy);
        const k = Math.max(0, (d - web * 0.9) / d);
        return [cx + (x - cx) * k, cy + (y - cy) * k] as P2;
      });
      const area = Math.abs((shrink[1][0] - shrink[0][0]) * (shrink[2][1] - shrink[0][1]) - (shrink[2][0] - shrink[0][0]) * (shrink[1][1] - shrink[0][1])) / 2;
      if (area < inches(0.5) ** 2 || shrink.some(([x, y]) => boss(x, y)) || boss(cx, cy)) continue;
      // Clockwise for a hole.
      const cw = (shrink[1][0] - shrink[0][0]) * (shrink[2][1] - shrink[0][1]) - (shrink[2][0] - shrink[0][0]) * (shrink[1][1] - shrink[0][1]) > 0;
      holes.push(cw ? [shrink[0], shrink[2], shrink[1]] : shrink);
    }
  }
  for (const [bx, by, br] of bores) holes.push(circle(bx, by, br, 16));
  return plate(outline, holes, t, mat);
}

export interface RollerAssemblyOpts {
  /** Roller (tube or wheel stack) outer radius and length between the hubs. */
  r: number;
  len: number;
  color: number;
  /** Distance from roller center to each support plate's inner face (default len/2 + 1/4"). */
  span?: number;
  /** Compliant wheels instead of a sleeve (count). */
  wheels?: number;
  wheelColor?: number;
  /** Drive side (+1 = +z end, -1 = -z end) and the motor position relative to the roller axis (x, y). */
  drive?: { side: 1 | -1; at: P2; motorColor?: number };
  /** Support plates (pocketed bearing plates) carrying the bearings, hanging from this height above the axle. */
  plates?: { up: number; back: number; mat: THREE.Material };
  shaft?: number;
}

/**
 * Roller with its hardware: 1/2" hex shaft through the roller, flanged bearings in the support plates on
 * both ends, a timing pulley + belt on the drive end to a motor on a mount plate. The roller axis is
 * local Z. `spin` is the part that turns (register it with addRoller); `group` is the whole assembly.
 */
export function rollerAssembly(o: RollerAssemblyOpts): { group: THREE.Group; spin: THREE.Group } {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  group.add(spin);
  const span = o.span ?? o.len / 2 + inches(0.25);
  const hex = o.shaft ?? inches(0.25);
  const steel = M.anodized(0x9aa1a9);
  const dark = M.anodized(0x2b2e33);
  // Hex shaft (6-sided cylinder) through everything, retaining collars outside the bearings.
  spin.add(zCylinder(hex, 2 * span + inches(1), M.alu(), 6));
  if (o.wheels && o.wheels > 0) {
    for (let k = 0; k < o.wheels; k++) {
      const w = zCylinder(o.r, inches(0.9), M.plastic(o.wheelColor ?? o.color, 0.8), 14);
      w.position.z = o.wheels === 1 ? 0 : -o.len / 2 + inches(0.5) + (k * (o.len - inches(1))) / (o.wheels - 1);
      spin.add(w);
    }
    spin.add(zCylinder(o.r * 0.45, o.len, M.plastic(o.color, 0.6), 12));
  } else {
    spin.add(zCylinder(o.r, o.len, M.plastic(o.color, 0.6), 22));
    // End hubs, recessed a little, so the tube reads as a tube on hubs.
    for (const s of [1, -1]) {
      const hub = zCylinder(o.r * 0.92, inches(0.3), M.plastic(0x15171a, 0.6), 18);
      hub.position.z = s * (o.len / 2 - inches(0.1));
      spin.add(hub);
    }
  }
  for (const s of [1, -1]) {
    const collar = zCylinder(hex * 2.1, inches(0.35), dark, 14);
    collar.position.z = s * (span + inches(0.45));
    spin.add(collar);
    // Flanged bearing pressed into the plate (does not spin with the shaft).
    const brg = zCylinder(inches(0.56), inches(0.28), steel, 18);
    brg.position.z = s * (span + inches(0.1));
    group.add(brg);
    const flange = zCylinder(inches(0.68), inches(0.06), steel, 18);
    flange.position.z = s * (span - inches(0.03));
    group.add(flange);
  }
  if (o.plates) {
    const { up, back, mat } = o.plates;
    for (const s of [1, -1]) {
      const p = cncPlate(-back, inches(1), up + inches(1), inches(2), mat, { bores: [[0, inches(1), inches(0.56)]], cells: 2 });
      p.position.set(0, -inches(1), s * (span + inches(0.12)));
      group.add(p);
    }
  }
  if (o.drive) {
    const z = o.drive.side * (span + inches(0.75));
    const [mx, my] = o.drive.at;
    const pulley = new THREE.Group();
    pulley.add(zCylinder(inches(0.7), inches(0.4), dark, 20));
    for (const f of [-inches(0.22), inches(0.22)]) {
      const fl = zCylinder(inches(0.82), inches(0.05), dark, 20);
      fl.position.z = f;
      pulley.add(fl);
    }
    pulley.position.z = z;
    spin.add(pulley);
    const mp = zCylinder(inches(0.45), inches(0.4), dark, 16);
    mp.position.set(mx, my, z);
    group.add(mp);
    // Belt: two straight runs tangent to both pulleys.
    const len = Math.hypot(mx, my);
    const ang = Math.atan2(my, mx);
    const ra = inches(0.72);
    const rb = inches(0.47);
    const tilt = Math.asin((ra - rb) / len);
    for (const sgn of [1, -1]) {
      const n = ang + sgn * (Math.PI / 2 - tilt);
      const a = new THREE.Vector3(Math.cos(n) * ra, Math.sin(n) * ra, z);
      const b = new THREE.Vector3(mx + Math.cos(n) * rb, my + Math.sin(n) * rb, z);
      const run = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b), inches(0.08), inches(0.35)), M.rubber());
      run.position.copy(a).lerp(b, 0.5);
      run.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      group.add(run);
    }
    // Motor (NEO/Kraken-size can) on a mount plate, motor body inboard.
    const mount = plate(roundedRect(0, 0, inches(2.6), inches(2.6), inches(0.3)), [circle(0, 0, inches(0.6), 16)], inches(0.19), M.anodized(0x1c1e22));
    mount.position.set(mx, my, o.drive.side * (span + inches(0.12)));
    group.add(mount);
    const mot = motor(inches(1.1), inches(2.2), o.drive.motorColor ?? 0x16181b);
    // motor() stands along +Y from its face: turn it so it runs inboard from the plate.
    mot.rotation.x = -o.drive.side * (Math.PI / 2);
    mot.position.set(mx, my, o.drive.side * span);
    group.add(mot);
    group.add(boltHeads([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => new THREE.Vector3(mx + u * inches(1), my + v * inches(1), o.drive!.side * (span + inches(0.26))))));
  }
  return { group, spin };
}

/** Spur gear outline (CCW, meters): n teeth on pitch radius rp, addendum/dedendum. */
export function spurGear(n: number, rp: number, add = rp * (2 / n), ded = rp * (2.5 / n)): P2[] {
  const pts: P2[] = [];
  const s = (2 * Math.PI) / n;
  for (let i = 0; i < n; i++) {
    const a = i * s;
    for (const [f, r] of [[0, rp - ded], [0.16, rp - ded], [0.34, rp + add], [0.56, rp + add], [0.74, rp - ded]] as const)
      pts.push([Math.cos(a + s * f) * r, Math.sin(a + s * f) * r]);
  }
  return pts;
}

/** Rope/cord along a polyline (closed or open), one tube mesh. */
export function cord(points: THREE.Vector3[], r: number, mat: THREE.Material, closed = false): THREE.Mesh {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const pts = closed ? [...points, points[0]] : points;
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  const geo = new THREE.TubeGeometry(path, Math.max(1, pts.length - 1) * 6, r, 5, false);
  return new THREE.Mesh(geo, mat);
}
