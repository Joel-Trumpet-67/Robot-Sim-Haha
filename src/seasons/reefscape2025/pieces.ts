import * as THREE from 'three';
import type { GamePieceType } from '../types';
import { ALGAE_MASS, ALGAE_R, CORAL_ID, CORAL_LENGTH, CORAL_MASS, CORAL_OD } from './constants';

let coralGeo: THREE.LatheGeometry | null = null;
let coralMat: THREE.MeshStandardMaterial | null = null;

/** Hollow PVC tube (lathed), axis along local Y. */
function coralGeometry() {
  if (coralGeo) return coralGeo;
  const ro = CORAL_OD / 2;
  const ri = CORAL_ID / 2;
  const h = CORAL_LENGTH / 2;
  const prof = [new THREE.Vector2(ri, -h), new THREE.Vector2(ro, -h), new THREE.Vector2(ro, h), new THREE.Vector2(ri, h), new THREE.Vector2(ri, -h)];
  coralGeo = new THREE.LatheGeometry(prof, 24);
  coralGeo.computeVertexNormals();
  return coralGeo;
}

export const CORAL: GamePieceType = {
  id: 'coral',
  name: 'CORAL',
  mass: CORAL_MASS,
  color: '#f3efe2',
  shape: { kind: 'cylinder', radius: CORAL_OD / 2, halfHeight: CORAL_LENGTH / 2 },
  friction: 0.55,
  restitution: 0.1,
  linearDamping: 0.6,
  angularDamping: 1.2,
  createMesh() {
    coralMat ??= new THREE.MeshStandardMaterial({ color: 0xf3efe2, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
    const m = new THREE.Mesh(coralGeometry(), coralMat);
    m.castShadow = true;
    m.receiveShadow = true;
    const g = new THREE.Group();
    g.add(m);
    return g;
  },
};

const algaeGeo = new THREE.SphereGeometry(ALGAE_R, 28, 18);
const algaeMat = new THREE.MeshStandardMaterial({ color: 0x1fae7a, roughness: 0.75, metalness: 0 });

export const ALGAE: GamePieceType = {
  id: 'algae',
  name: 'ALGAE',
  mass: ALGAE_MASS,
  color: '#2fd18f',
  shape: { kind: 'ball', radius: ALGAE_R },
  friction: 0.8,
  restitution: 0.45,
  linearDamping: 0.35,
  angularDamping: 0.6,
  createMesh() {
    const m = new THREE.Mesh(algaeGeo, algaeMat);
    m.castShadow = true;
    m.receiveShadow = true;
    const g = new THREE.Group();
    g.add(m);
    return g;
  },
};
