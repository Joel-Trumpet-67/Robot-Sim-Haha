import * as THREE from 'three';
import { diamondPlateTexture } from '../render/textures';

/** Shared materials for field construction. Created once and reused to keep draw state small. */
export function createFieldMaterials() {
  const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    aluminum: std(0xb9bec4, 0.35, 0.85),
    aluminumDark: std(0x6c727a, 0.45, 0.8),
    steel: std(0x2b2e33, 0.55, 0.7),
    blackPlastic: std(0x16181b, 0.7, 0.1),
    whitePanel: std(0xe9ebee, 0.6, 0.05),
    diamondPlate: (() => {
      const t = diamondPlateTexture();
      t.repeat.set(6, 3);
      return std(0xffffff, 0.35, 0.85, { map: t });
    })(),
    polycarb: new THREE.MeshPhysicalMaterial({
      color: 0xdfeaf2,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    blue: std(0x1f5fd6, 0.55, 0.15),
    red: std(0xd8262f, 0.55, 0.15),
    blueGlow: std(0x1f5fd6, 0.4, 0.1, { emissive: 0x1f5fd6, emissiveIntensity: 0.9 }),
    redGlow: std(0xd8262f, 0.4, 0.1, { emissive: 0xd8262f, emissiveIntensity: 0.9 }),
    chain: std(0x8f949a, 0.35, 0.9),
    darkPanel: std(0x1a1c20, 0.6, 0.25),
    sheetGray: std(0x9aa1a9, 0.45, 0.55),
    hdpeRed: std(0xc8232b, 0.38, 0.05),
    hdpeBlue: std(0x1f4fc4, 0.38, 0.05),
    tinted: new THREE.MeshPhysicalMaterial({ color: 0x20242a, roughness: 0.15, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    wood: std(0x7a5a3a, 0.8, 0.0),
  };
}

export type FieldMaterials = ReturnType<typeof createFieldMaterials>;
