import * as THREE from 'three';
import { decal } from '../render/decals';
import type { FieldBuilder } from './FieldBuilder';

/*
 * Season-agnostic detail helpers for field elements: decals, tubes, netting and openings.
 */

/** Place a decal plane at a field point, facing field heading `facing`. */
export function sign(b: FieldBuilder, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, facing: number) {
  const d = decal(tex, w, h);
  d.position.copy(b.frame.toWorld(x, y, z));
  d.rotation.y = facing + Math.PI / 2;
  b.add(d);
  return d;
}

/** Cylinder between two points (in its parent's frame). */
export function tube(p0: THREE.Vector3, p1: THREE.Vector3, r: number, mat: THREE.Material, segments = 10) {
  const d = new THREE.Vector3().subVectors(p1, p0);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), segments), mat);
  m.position.copy(p0).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  return m;
}

const netTextures = new Map<number, THREE.CanvasTexture>();
/**
 * Knit netting / wire mesh. Geometry UVs are expected in meters; `cell` is the mesh pitch.
 * Translucent rather than alpha-tested: reads as netting up close and as a dark veil from afar.
 */
export function netMaterial(color = 0x15171a, cell = 0.0625, opacity = 0.95) {
  let t = netTextures.get(cell);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 64; i += 16) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 64);
      ctx.moveTo(0, i);
      ctx.lineTo(64, i);
    }
    ctx.stroke();
    t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / (4 * cell), 1 / (4 * cell)); // 4 cells per tile
    netTextures.set(cell, t);
  }
  return new THREE.MeshStandardMaterial({ color, alphaMap: t, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, roughness: 0.85 });
}

let holeTex: THREE.CanvasTexture | null = null;
/** A dark opening with a thin sheet-metal border (feed slots, exits). */
export function holeTexture() {
  if (holeTex) return holeTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9aa1a9';
  ctx.fillRect(0, 0, 64, 48);
  const g = ctx.createLinearGradient(0, 0, 0, 48);
  g.addColorStop(0, '#000000');
  g.addColorStop(1, '#1b1d20');
  ctx.fillStyle = g;
  ctx.fillRect(4, 4, 56, 40);
  holeTex = new THREE.CanvasTexture(c);
  holeTex.colorSpace = THREE.SRGBColorSpace;
  return holeTex;
}

/** Hexagonal ring/frustum (open), corners on the field ±y axis like `LatheGeometry` with 6 segments. */
export function hexLathe(points: [number, number][], mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), 6), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
