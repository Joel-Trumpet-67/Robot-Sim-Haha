import * as THREE from 'three';
import { inches } from '../../../util/units';
import { M, plate, roundedRect, tube } from '../../../robot/parts';
import type { RobotModel } from '../../../robot/RobotModel';
import { FUEL_R } from '../constants';

export const BUMPER_T = inches(3.25);
export const BUMPER_BOTTOM = inches(1.5);
export const BUMPER_TOP = inches(6);

const fuelGeo = new THREE.SphereGeometry(FUEL_R, 12, 8);
const fuelMat = new THREE.MeshStandardMaterial({ color: 0xffd21a, roughness: 0.8 });

/**
 * Polycarbonate hopper with a tube frame; 24 FUEL visuals fill it bottom-up (showHeld('fuel')).
 * x0/x1: front/back extent, width (z), floor height and wall height.
 */
export function hopper(m: RobotModel, s: { x0: number; x1: number; width: number; floor: number; height: number; color: number }) {
  const g = new THREE.Group();
  m.root.add(g);
  const len = Math.abs(s.x1 - s.x0);
  const cx = (s.x0 + s.x1) / 2;
  const wallMat = M.polycarb();
  const side = (w: number, h: number, x: number, z: number, ry: number) => {
    const p = plate(roundedRect(0, 0, w, h, inches(0.4)), [], inches(0.12), wallMat, 0);
    p.position.set(x, s.floor + h / 2, z);
    p.rotation.y = ry;
    g.add(p);
  };
  side(len, s.height, cx, s.width / 2, 0);
  side(len, s.height, cx, -s.width / 2, 0);
  side(s.width, s.height, s.x0, 0, Math.PI / 2);
  side(s.width, s.height, s.x1, 0, Math.PI / 2);
  for (const z of [s.width / 2, -s.width / 2]) {
    for (const y of [s.floor + s.height, s.floor]) {
      const t = tube(len, inches(1), inches(1), s.color);
      t.position.set(cx, y, z);
      g.add(t);
    }
  }
  // FUEL inside: 24 balls in layers
  const nx = Math.max(2, Math.floor(len / (FUEL_R * 2.1)));
  const nz = Math.max(2, Math.floor(s.width / (FUEL_R * 2.1)));
  let k = 0;
  for (let layer = 0; layer < 4 && k < 24; layer++) {
    for (let i = 0; i < nx && k < 24; i++) {
      for (let j = 0; j < nz && k < 24; j++) {
        const b = new THREE.Mesh(fuelGeo, fuelMat);
        b.position.set(Math.min(s.x0, s.x1) + FUEL_R * 1.1 + i * FUEL_R * 2.05, s.floor + FUEL_R + layer * FUEL_R * 1.8, -s.width / 2 + FUEL_R * 1.1 + j * FUEL_R * 2.05 + (layer % 2) * FUEL_R * 0.5);
        g.add(b);
        m.addHeld('fuel', b);
        k++;
      }
    }
  }
  return g;
}
