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
 *
 * Clear (untinted) sheet is drawn as glass, see `clearSheet`.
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

/** Clear sheet materials (glass model): meshes made only of these cast no shadow. */
const clear = new WeakSet<THREE.Material>();

/**
 * Clear polycarbonate as glass. Real clear sheet passes about 90% of the light and scatters almost
 * none, so it has no diffuse color of its own: it is seen only through its reflections (the arena
 * lights, and a sheen at grazing angles). A light grey tint is the same glass taking more light. Drawn as light plastic at 16-24% opacity (two faces per
 * sheet), it added about +50 grey to everything behind it: the field perimeter read as a frosted grey
 * band and the robot-select preview washed out behind it. Here the diffuse color is black, the opacity
 * is only the light the sheet takes from what is behind it, and the shader's reflections are added
 * at full strength (source factor ONE) instead of being scaled down by that opacity. The extruded
 * sheet already has a front and a back face (the two reflecting surfaces), so no clearcoat.
 */
function clearSheet(mat: THREE.MeshStandardMaterial, absorb: number) {
  clear.add(mat);
  mat.color.setRGB(0.004, 0.005, 0.006);
  mat.opacity = absorb;
  mat.roughness = Math.min(mat.roughness, 0.06);
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.depthWrite = false;
  if (mat instanceof THREE.MeshPhysicalMaterial) {
    mat.ior = 1.585;
    mat.specularIntensity = 1;
    mat.clearcoat = 0;
  }
  mat.needsUpdate = true;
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
    // Clear sheet is glass taking 10% of the light; a light grey tint ("light smoke") is glass taking
    // its opacity, at most half; a colored mid tint is capped near 0.5 (a color needs the plain blend);
    // dark smoke keeps its opacity. Lightness here is of the linear color (sRGB 0xb8c4cc is 0.54).
    // Textured see-through parts (nets, decals) are left as drawn.
    const hsl = { h: 0, s: 0, l: 0 };
    mat.color.getHSL(hsl);
    if (!mat.map && !mat.alphaMap) {
      if (hsl.l > 0.55) {
        clearSheet(mat, 0.1);
        return;
      }
      if (hsl.l > 0.3 && hsl.s < 0.35) {
        clearSheet(mat, Math.min(mat.opacity, 0.5));
        return;
      }
      if (hsl.l > 0.3) mat.opacity = Math.min(mat.opacity, 0.5);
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
    // Clear sheet passes nearly all the light: no shadow (smoked sheet still casts one).
    if (mats.every((m) => clear.has(m))) mesh.castShadow = false;
  });
}
