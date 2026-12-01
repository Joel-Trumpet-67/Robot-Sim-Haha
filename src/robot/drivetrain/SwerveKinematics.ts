import { wrapAngle } from '../../util/math';

/** Desired chassis motion in the robot frame (+x forward, +y left, omega CCW). */
export interface ChassisSpeeds {
  vx: number;
  vy: number;
  omega: number;
}

export interface ModuleState {
  speed: number; // m/s
  angle: number; // rad, robot frame
}

export interface ModuleLocation {
  x: number;
  y: number;
}

/** Inverse kinematics: chassis speeds -> per-module velocity vectors. */
export function toModuleStates(speeds: ChassisSpeeds, modules: ModuleLocation[], previous?: ModuleState[]): ModuleState[] {
  return modules.map((m, i) => {
    const vx = speeds.vx - speeds.omega * m.y;
    const vy = speeds.vy + speeds.omega * m.x;
    const speed = Math.hypot(vx, vy);
    // With no motion requested, hold the previous heading instead of snapping to 0.
    const angle = speed < 1e-4 && previous ? previous[i].angle : Math.atan2(vy, vx);
    return { speed, angle };
  });
}

/** Scale all modules down together so none exceeds maxSpeed (preserves the motion's shape). */
export function desaturate(states: ModuleState[], maxSpeed: number): ModuleState[] {
  const peak = Math.max(...states.map((s) => s.speed));
  if (peak <= maxSpeed || peak === 0) return states;
  const k = maxSpeed / peak;
  return states.map((s) => ({ speed: s.speed * k, angle: s.angle }));
}

/**
 * Module optimization: never rotate a module more than 90 degrees; reverse the wheel instead.
 */
export function optimize(desired: ModuleState, currentAngle: number): ModuleState {
  const delta = wrapAngle(desired.angle - currentAngle);
  if (Math.abs(delta) > Math.PI / 2) {
    return { speed: -desired.speed, angle: wrapAngle(desired.angle + Math.PI) };
  }
  return desired;
}

/** Forward kinematics (least squares) from measured module states. */
export function toChassisSpeeds(states: ModuleState[], modules: ModuleLocation[]): ChassisSpeeds {
  let vx = 0;
  let vy = 0;
  for (const s of states) {
    vx += s.speed * Math.cos(s.angle);
    vy += s.speed * Math.sin(s.angle);
  }
  vx /= states.length;
  vy /= states.length;
  let num = 0;
  let den = 0;
  modules.forEach((m, i) => {
    const s = states[i];
    const mvx = s.speed * Math.cos(s.angle) - vx;
    const mvy = s.speed * Math.sin(s.angle) - vy;
    // omega x r = (-w*y, w*x)
    num += -mvx * m.y + mvy * m.x;
    den += m.x * m.x + m.y * m.y;
  });
  return { vx, vy, omega: den > 0 ? num / den : 0 };
}
