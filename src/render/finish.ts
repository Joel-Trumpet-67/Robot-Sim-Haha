import * as THREE from 'three';
import { brushedTexture, grainTexture } from './textures';

/*
 * Surface finish pass, run once over a finished robot model or field. Real parts are never perfectly
 * uniform: anodized plates, powder coat and plastic show soft roughness blotches, bare metal shows brushing,
 * and polycarbonate sheet reflects the venue. Adds those to every material that does not set its own,
 * so the roster's per-robot materials all get them without each file changing. Visual only.
 *
 * Reflection strength per finish: with only `scene.environment` set, three.js gives every material the
 * scene's single `environmentIntensity`, so metal, plastic and polycarbonate all reflect the arena
 * equally and nothing reads as metal. Each finished material therefore gets the environment map itself
 * and its own strength: bare metal strongest, anodized a little less, matte parts (plastic, powder coat,
 * rubber, fabric) and sheet a faint 0.3-0.35.
 */

let environment: THREE.Texture | null = null;

/** The prefiltered arena reflection map (set once by the renderer, before models are built). */
export function setFinishEnvironment(env: THREE.Texture) {
  environment = env;
}

const done = new WeakSet<THREE.Material>();

/** Reflection strength for a material by its finish (see the header). */
function reflection(mat: THREE.MeshStandardMaterial, sheet: boolean): number {
  // Sheet stays faint: the reflection map is a bright room, and a strong reflection on clear sheet
  // turns it milky at grazing angles (the arena itself is dark).
  if (sheet) return 0.35;
  if (mat.metalness >= 0.85) return 1.0; // bare / clear-anodized aluminum, steel, brass
  if (mat.metalness >= 0.45) return 0.8; // colored anodize
  return 0.3; // plastic, powder coat, rubber, fabric, foam
}

function finishMaterial(mat: THREE.Material) {
  if (done.has(mat)) return;
  done.add(mat);
  if (!(mat instanceof THREE.MeshStandardMaterial)) return;
  const emissive = mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0;
  if (emissive) return;
  const see = mat.transparent && mat.opacity < 0.95;
  if (environment && !mat.envMap) {
    mat.envMap = environment;
    // A material that chose its own strength keeps it.
    if (mat.envMapIntensity === 1) mat.envMapIntensity = reflection(mat, see);
  }

  // See-through sheet (polycarbonate, smoked panels): crisper, stronger reflections of the arena lights.
  if (see) {
    // Real sheet is clear, not frosted: it adds almost no diffuse color of its own, only reflections.
    // A light sheet drawn at 30-45% opacity reads as milky white plastic and whitens everything
    // behind it (FUEL, the mechanism), so light (clear) sheet is capped near 0.2 and mid-tone smoke near
    // 0.5; dark smoke keeps its opacity. Textured see-through parts (nets, decals) are left as drawn.
    const hsl = { h: 0, s: 0, l: 0 };
    mat.color.getHSL(hsl);
    if (!mat.map && !mat.alphaMap) {
      if (hsl.l > 0.55) mat.opacity = Math.min(mat.opacity, 0.16 + 0.08 * hsl.s);
      else if (hsl.l > 0.3) mat.opacity = Math.min(mat.opacity, 0.5);
    }
    mat.roughness = Math.min(mat.roughness, 0.08);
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
  }
  mat.needsUpdate = true;
}

export function applyFinish(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(finishMaterial);
  });
}
