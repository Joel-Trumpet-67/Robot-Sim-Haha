import * as THREE from 'three';
import type { GamePieceType } from '../types';
import { NOTE_INNER_R, NOTE_MASS, NOTE_OUTER_R, NOTE_THICKNESS } from './constants';

let sharedGeo: THREE.TorusGeometry | null = null;
let sharedMat: THREE.MeshStandardMaterial | null = null;

export const NOTE: GamePieceType = {
  id: 'note',
  name: 'NOTE',
  mass: NOTE_MASS,
  color: '#ff7a1a',
  shape: { kind: 'cylinder', radius: NOTE_OUTER_R, halfHeight: NOTE_THICKNESS / 2 },
  friction: 0.7,
  restitution: 0.15,
  createMesh() {
    sharedGeo ??= new THREE.TorusGeometry((NOTE_OUTER_R + NOTE_INNER_R) / 2, (NOTE_OUTER_R - NOTE_INNER_R) / 2, 14, 40);
    sharedMat ??= new THREE.MeshStandardMaterial({ color: 0xff6a13, roughness: 0.85, metalness: 0 });
    const mesh = new THREE.Mesh(sharedGeo, sharedMat);
    mesh.rotation.x = Math.PI / 2; // lie flat
    // squash slightly: foam notes are a bit thinner than they are wide in cross-section
    mesh.scale.set(1, 1, NOTE_THICKNESS / (NOTE_OUTER_R - NOTE_INNER_R));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const g = new THREE.Group();
    g.add(mesh);
    return g;
  },
};
