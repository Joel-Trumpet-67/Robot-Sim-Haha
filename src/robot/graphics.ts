import * as THREE from 'three';
import { textPanel } from '../render/decals';
import { M, plate, type P2 } from './parts';

/**
 * Side panels with team graphics (robot frame: x forward, y up, z right). `outline` is in the
 * panel's x/y plane; the panel is placed at z (both sides when `mirror`). Text is drawn as a
 * decal on the outward face. Sponsor logos are intentionally not reproduced.
 */
export function sidePanels(
  parent: THREE.Object3D,
  outline: P2[],
  z: number,
  mat: THREE.Material,
  opts: { text?: string; textColor?: string; textBox?: [number, number, number, number]; mirror?: boolean; thickness?: number } = {},
) {
  const t = opts.thickness ?? 0.004;
  const out: THREE.Object3D[] = [];
  for (const side of opts.mirror === false ? [1] : [1, -1]) {
    const p = plate(outline, [], t, mat, 0);
    p.position.z = side * z;
    parent.add(p);
    out.push(p);
    if (opts.text && opts.textBox) {
      const [cx, cy, w, h] = opts.textBox;
      const tex = textPanel(opts.text, { fg: opts.textColor ?? '#ffffff', w: 512, h: Math.max(64, Math.round((512 * h) / w)) });
      const d = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      d.position.set(cx, cy, side * (z + t / 2 + 0.002));
      if (side < 0) d.rotation.y = Math.PI;
      parent.add(d);
    }
  }
  return out;
}

/** Smoked polycarbonate (tinted side windows). */
/** Smoked polycarbonate: glossy clearcoat over a dark tint (sharp reflections of the lights). */
export const smoked = () =>
  new THREE.MeshPhysicalMaterial({ color: 0x23262c, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.585, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false });

/** Large pocketed sector gear (arm pivots), in the x/y plane. */
export function sectorGear(r: number, from: number, to: number, color: number, thickness = 0.006): THREE.Mesh {
  const pts: P2[] = [[0, 0]];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    const rr = r * (i % 2 ? 1 : 0.965);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const holes: P2[][] = [];
  for (let k = 1; k < 4; k++) {
    const a = from + ((to - from) * k) / 4;
    const hr = r * 0.17;
    const cx = Math.cos(a) * r * 0.58;
    const cy = Math.sin(a) * r * 0.58;
    const h: P2[] = [];
    for (let i = 0; i < 14; i++) h.push([cx + Math.cos((-i / 14) * Math.PI * 2) * hr, cy + Math.sin((-i / 14) * Math.PI * 2) * hr]);
    holes.push(h);
  }
  return plate(pts, holes, thickness, M.anodized(color));
}

/** LED strip between two points (any orientation). */
export function ledBar(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, color: number, size = 0.009) {
  const d = new THREE.Vector3().subVectors(b, a);
  const s = new THREE.Mesh(new THREE.BoxGeometry(size, d.length(), size), M.glow(color, 2.2));
  s.position.copy(a).addScaledVector(d, 0.5);
  s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  s.userData.noShadow = true;
  parent.add(s);
  return s;
}

/** Straight 2x1-style tube between two points in the x/y plane at depth z (frames, braces). */
export function strut(parent: THREE.Object3D, a: P2, b: P2, z: number, color: number, w = 0.0254, h = 0.0508) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t = new THREE.Mesh(new THREE.BoxGeometry(len, w, h), M.tube(color));
  t.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
  t.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
  t.castShadow = true;
  parent.add(t);
  return t;
}
