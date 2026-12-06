import * as THREE from 'three';
import { foamTexture } from '../../render/textures';
import type { GamePieceType } from '../types';
import { FUEL_MASS, FUEL_R } from './constants';

export const fuelGeometry = new THREE.SphereGeometry(FUEL_R, 20, 14);
// High-density foam: matte, with fine surface pits (bump) so the balls don't read as plastic.
export const fuelMaterial = new THREE.MeshStandardMaterial({ color: 0xffd60a, roughness: 0.55, metalness: 0 });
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
