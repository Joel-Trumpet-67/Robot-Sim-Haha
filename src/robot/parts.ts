import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fabricTexture, treadTexture, tubeTexture } from '../render/textures';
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
  anodized: (color: number) => once(`ano${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.7 })),
  plastic: (color: number, rough = 0.55) => once(`pl${color}${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 })),
  rubber: () => once('rubber', () => new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.95 })),
  polycarb: () =>
    once('pc', () => new THREE.MeshPhysicalMaterial({ color: 0xdfe9f2, roughness: 0.12, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })),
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
