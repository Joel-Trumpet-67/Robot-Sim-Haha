/**
 * Coordinate conventions
 * ----------------------
 * FIELD frame (2D, matches WPILib): origin at the blue alliance wall / right-hand corner,
 *   +x toward the red alliance wall, +y to the left when standing at the blue driver station,
 *   heading measured counter-clockwise from +x.
 * WORLD frame (Three.js / Rapier): Y is up, field center at the origin.
 *   world.x = field.x - L/2,  world.y = height,  world.z = -(field.y - W/2)
 * A field heading theta maps to a rotation of theta about +Y in world space.
 */
import * as THREE from 'three';

export interface FieldDims {
  length: number;
  width: number;
}

export class FieldFrame {
  constructor(readonly dims: FieldDims) {}

  toWorld(fx: number, fy: number, h = 0, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(fx - this.dims.length / 2, h, -(fy - this.dims.width / 2));
  }

  fromWorld(wx: number, wz: number): { x: number; y: number } {
    return { x: wx + this.dims.length / 2, y: -wz + this.dims.width / 2 };
  }
}

/** World-plane (x,z) <-> 2D planar (x, y) used by the drivetrain solver. */
export const planarFromWorld = (wx: number, wz: number) => ({ x: wx, y: -wz });
export const worldFromPlanar = (px: number, py: number) => ({ x: px, z: -py });

/** Extract yaw (rotation about +Y) from a quaternion that only rotates about Y. */
export function yawFromQuat(q: { x: number; y: number; z: number; w: number }): number {
  // General formula, robust even if tiny pitch/roll creep in.
  const siny = 2 * (q.w * q.y + q.x * q.z);
  const cosy = 1 - 2 * (q.y * q.y + q.z * q.z);
  return Math.atan2(siny, cosy);
}
