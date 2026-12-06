import * as THREE from 'three';
import { brushedTexture, grainTexture } from './textures';

/*
 * Surface finish pass, run once over a finished robot model or field. Real parts are never perfectly
 * uniform: anodized plates, powder coat and plastic show soft roughness blotches, bare metal shows brushing,
 * and polycarbonate sheet reflects the venue. Adds those to every material that does not set its own,
 * so the roster's per-robot materials all get them without each file changing. Visual only.
 */

const done = new WeakSet<THREE.Material>();

function finishMaterial(mat: THREE.Material) {
  if (done.has(mat)) return;
  done.add(mat);
  if (!(mat instanceof THREE.MeshStandardMaterial)) return;
  const emissive = mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0;
  if (emissive) return;

  // See-through sheet (polycarbonate, smoked panels): crisper, stronger reflections of the arena lights.
  if (mat.transparent && mat.opacity < 0.95) {
    mat.envMapIntensity = 1.1;
    mat.roughness = Math.min(mat.roughness, 0.12);
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      // Glossy clearcoat on every polycarbonate sheet (per-robot tints included).
      mat.ior = 1.585;
      mat.specularIntensity = 1;
      mat.clearcoat = 1;
      mat.clearcoatRoughness = 0.03;
    }
    mat.needsUpdate = true;
    return;
  }

  if (!mat.roughnessMap) {
    const bare = mat.metalness >= 0.85 && !mat.map;
    mat.roughnessMap = bare ? brushedTexture() : grainTexture();
    // The map scales roughness down a little; lift the base so the average stays where it was.
    mat.roughness = Math.min(1, mat.roughness * (bare ? 1.15 : 1.1));
    mat.needsUpdate = true;
  }
}

export function applyFinish(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(finishMaterial);
  });
}
