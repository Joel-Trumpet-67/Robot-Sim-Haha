import * as THREE from 'three';
import type { GamePieceType } from '../types';
import { FUEL_MASS, FUEL_R } from './constants';

const geo = new THREE.SphereGeometry(FUEL_R, 14, 10);
const mat = new THREE.MeshStandardMaterial({ color: 0xffd21a, roughness: 0.8, metalness: 0 });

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
  instanced: { geometry: geo, material: mat },
  createMesh() {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  },
};
