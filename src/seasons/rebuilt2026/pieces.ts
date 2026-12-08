import * as THREE from 'three';
import { foamTexture } from '../../render/textures';
import type { GamePieceType } from '../types';
import { FUEL_MASS, FUEL_R } from './constants';

/**
 * Molded foam is never a perfect sphere: a few percent of low-frequency lumpiness and a soft light/dark
 * mottling (darker in the dips) make a pile read as foam balls instead of identical billiard balls.
 * Each ball tumbles, so one shared shape still looks different ball to ball. Visual only: the physics
 * ball stays a sphere of FUEL_R.
 */
function foamBall(r: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, 28, 18);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const n = new THREE.Vector3();
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    const f =
      0.5 * Math.sin(5.1 * n.x + 1.3) * Math.sin(4.3 * n.y + 0.7) +
      0.3 * Math.sin(7.7 * n.z - 2.1) * Math.sin(6.1 * n.x + 0.4) +
      0.2 * Math.sin(11.3 * n.y + 9.1 * n.z - 1.1); // about -1..1
    const t = 0.5 + 0.5 * f;
    pos.setXYZ(i, n.x * r * (0.975 + 0.025 * t), n.y * r * (0.975 + 0.025 * t), n.z * r * (0.975 + 0.025 * t));
    const v = 0.86 + 0.14 * t;
    col[3 * i] = v;
    col[3 * i + 1] = v * (0.97 + 0.03 * t);
    col[3 * i + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
export const fuelGeometry = foamBall(FUEL_R);
// High-density foam: matte, with fine surface pits (bump) so the balls don't read as plastic.
export const fuelMaterial = new THREE.MeshStandardMaterial({ color: 0xffd60a, roughness: 0.7, metalness: 0, vertexColors: true });
if (typeof document !== 'undefined') {
  // Canvas texture: browser only (unit tests import this module without a DOM).
  const foam = foamTexture().clone();
  foam.needsUpdate = true;
  foam.repeat.set(3, 2);
  fuelMaterial.bumpMap = foam;
  fuelMaterial.bumpScale = 0.35;
}

/** FUEL: 5.91" high-density foam ball. Drawn instanced (hundreds on the field). */
export const FUEL: GamePieceType = {
  id: 'fuel',
  name: 'FUEL',
  mass: FUEL_MASS,
  color: '#ffd21a',
  shape: { kind: 'ball', radius: FUEL_R },
  friction: 0.7,
  restitution: 0.35,
  linearDamping: 0.5,
  angularDamping: 1.0,
  instanced: { geometry: fuelGeometry, material: fuelMaterial },
  createMesh() {
    const m = new THREE.Mesh(fuelGeometry, fuelMaterial);
    m.castShadow = true;
    return m;
  },
};
