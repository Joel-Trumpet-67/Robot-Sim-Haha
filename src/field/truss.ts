import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);

function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/**
 * Box truss along local +X from 0 to `length`, cross-section `w` (Z) by `h` (Y), centered on
 * the X axis: four chords, ring members at each panel point and zig-zag diagonals on all faces.
 * Returned as a single merged geometry (one draw call).
 */
export function trussGeometry(length: number, w: number, h: number, panel = 0.3, chordR = 0.018, webR = 0.008): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const n = Math.max(1, Math.round(length / panel));
  const step = length / n;
  const corners: [number, number][] = [
    [h / 2, w / 2],
    [h / 2, -w / 2],
    [-h / 2, -w / 2],
    [-h / 2, w / 2],
  ];
  const P = (x: number, c: number) => new THREE.Vector3(x, corners[c][0], corners[c][1]);
  for (let c = 0; c < 4; c++) parts.push(strut(P(0, c), P(length, c), chordR, 8));
  for (let i = 0; i <= n; i++) {
    const x = i * step;
    for (let c = 0; c < 4; c++) parts.push(strut(P(x, c), P(x, (c + 1) % 4), webR));
    if (i < n) {
      const x2 = x + step;
      for (let c = 0; c < 4; c++) {
        const flip = (i + c) % 2 === 0;
        parts.push(flip ? strut(P(x, c), P(x2, (c + 1) % 4), webR) : strut(P(x, (c + 1) % 4), P(x2, c), webR));
      }
    }
  }
  const merged = mergeGeometries(parts.map((g) => g.toNonIndexed()));
  parts.forEach((g) => g.dispose());
  return merged!;
}
