import * as THREE from 'three';
import type { P2 } from '../parts';
import { arcPoints } from './motion';

/*
 * Ground intake kinematics shared by the model builder and the mechanism. Geometry is given in the
 * INTAKE FRAME: x points outward from the robot center through the intake side, y up, z to the
 * right when looking outward. `side` maps it onto the robot (+1 front, -1 back).
 */

export type IntakeMotion =
  | {
      /** Slapdown: an arm on a pivot swings the rollers down over the bumper. */
      kind: 'pivot';
      pivot: P2;
      /** Arm angle stowed / deployed (rad, CCW from +x in the intake frame). */
      stow: number;
      deploy: number;
      /** Main roller center in the arm frame (arm x runs along the arm). */
      roller: P2;
    }
  | {
      /** Linear (rack-and-pinion) intake sliding out over the bumper. */
      kind: 'slide';
      /** Main roller center when stowed. */
      roller: P2;
      /** Travel direction (rad from +x; negative slopes down toward the carpet) and length. */
      dir: number;
      travel: number;
    }
  | {
      /** Four-bar: two parallel links; the coupler carrying the rollers keeps its orientation. */
      kind: 'fourbar';
      a: P2;
      b: P2;
      link: number;
      stow: number;
      deploy: number;
      /** Main roller center relative to the end of link a. */
      roller: P2;
    };

export interface IntakeSpec {
  side: 1 | -1;
  motion: IntakeMotion;
  /** Roller length (capture width) and main roller radius. */
  width: number;
  rollerR: number;
  /** Seconds for a full deploy or retract. */
  deployTime: number;
  /** Speed a FUEL travels over the rollers into the robot (m/s). */
  speed: number;
  /** Ball-center path over the roller into the robot, as offsets from the deployed roller center. */
  entry: P2[];
  /**
   * The roller rides on top of the FUEL and squeezes it underneath (compression) instead of
   * pulling it over the top: the captured path runs under the roller, then along `entry`.
   */
  under?: boolean;
  /** Deploys once at the start of the match and stays latched down (e.g. 4414). */
  latch?: boolean;
  /**
   * Stays out once deployed (the intake button deploys it) until the driver brings it in with the
   * separate stow input (e.g. 4414's rack slides, which are held where they stop).
   */
  stayOut?: boolean;
  /** Seconds the intake stays out after the button is released. */
  holdTime?: number;
  /**
   * Physical bars that push game pieces (e.g. a scoop's bars), in the intake frame at deploy
   * fraction u, so parts that swing as the intake moves are described once for the model, the
   * colliders (u = 1) and the tests. Default: the deployed main roller at ball height.
   */
  bars?: (u: number) => IntakeBar[];
  /**
   * Ball-center path (intake frame, deployed) for a roller that pulls FUEL in UNDERNEATH it, from the
   * first contact on the carpet into the robot. Replaces the path round the roller + `entry`.
   */
  route?: P2[];
  /**
   * Second roller on its own swinging arm (4414's bottom roller). It drops in front of the bumper
   * once, when the robot is first enabled, and stays down; the intake waits until it is clear.
   */
  drop?: DropRoller;
  /** How far out (0..1) the resting intake stays with this many FUEL aboard (an extending hopper). */
  rest?: (stored: number) => number;
  /** How far the intake's front edge (its side plates) reaches ahead of the roller axis (m): FUEL the roller is not taking is held ahead of it. */
  front?: number;
  /**
   * Half-width of the hopper the path ends in (m), when it is narrower than the roller (e.g. 5000's front
   * intake is wider than its hopper): the entry points steer the ball in to it.
   */
  pathHalfW?: number;
}

export interface DropRoller {
  pivot: P2;
  /** Roller center in the arm frame when down, its radius and length. */
  roller: P2;
  rollerR: number;
  width: number;
  /** Arm angle when stowed (rad, 0 = down), and the seconds it takes to drop. */
  stow: number;
  time: number;
  /** Fraction of the drop after which the intake may move out. */
  clear: number;
}

export interface IntakeBar {
  at: P2;
  r: number;
  /** Half its length (default: the main roller's). */
  half?: number;
  /** Belongs to the drop-down arm, so it is there whenever the arm is down. */
  drop?: boolean;
}

/** Arm/link angle at deploy fraction u (pivot and four-bar intakes). */
export function intakeAngle(spec: IntakeSpec, u: number) {
  const m = spec.motion;
  return m.kind === 'slide' ? 0 : m.stow + (m.deploy - m.stow) * u;
}

/** Main roller center (intake frame) at deploy fraction u. */
export function rollerAt(spec: IntakeSpec, u: number): P2 {
  const m = spec.motion;
  if (m.kind === 'pivot') {
    const a = intakeAngle(spec, u);
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [m.pivot[0] + c * m.roller[0] - s * m.roller[1], m.pivot[1] + s * m.roller[0] + c * m.roller[1]];
  }
  if (m.kind === 'slide') return [m.roller[0] + Math.cos(m.dir) * m.travel * u, m.roller[1] + Math.sin(m.dir) * m.travel * u];
  const a = intakeAngle(spec, u);
  return [m.a[0] + Math.cos(a) * m.link + m.roller[0], m.a[1] + Math.sin(a) * m.link + m.roller[1]];
}

/** Drop-down roller center (intake frame) at drop fraction v (0 stowed, 1 down). */
export function dropRollerAt(d: DropRoller, v: number): P2 {
  const a = d.stow * (1 - v);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [d.pivot[0] + c * d.roller[0] - s * d.roller[1], d.pivot[1] + s * d.roller[0] + c * d.roller[1]];
}

/** Slide offset (intake frame) at deploy fraction u: what an intake-mounted hopper wall rides on. */
export function intakeShift(spec: IntakeSpec, u: number): P2 {
  const [x0, y0] = rollerAt(spec, 0);
  const [x1, y1] = rollerAt(spec, u);
  return [x1 - x0, y1 - y0];
}

/** Intake frame → robot frame (a back intake is the front one turned 180° about vertical). */
export function intakeToRobot(spec: IntakeSpec, x: number, y: number, z: number, out = new THREE.Vector3()) {
  return out.set(spec.side * x, y, spec.side * z);
}

/**
 * Does a FUEL (robot-frame center `p`, radius `r`) touch the deployed main roller? Contact is
 * measured from the roller axis, so a ball is taken only when it physically reaches the roller.
 */
export function touchesRoller(spec: IntakeSpec, u: number, p: THREE.Vector3, r: number, margin = 0.012) {
  const xi = spec.side * p.x;
  const zi = spec.side * p.z;
  if (Math.abs(zi) > spec.width / 2 - r * 0.25) return false;
  const [rx, ry] = rollerAt(spec, u);
  return Math.hypot(xi - rx, p.y - ry) <= spec.rollerR + r + margin;
}

/** Gap between a ball (robot-frame center) and the main roller surface: 0 or less = touching. */
export function rollerGap(spec: IntakeSpec, u: number, p: THREE.Vector3, r: number) {
  const [rx, ry] = rollerAt(spec, u);
  return Math.hypot(spec.side * p.x - rx, p.y - ry) - (spec.rollerR + r);
}

/**
 * Robot-frame path a captured FUEL follows: from where it touched the roller, around the top of
 * the roller (it is pulled over it), then along the intake's entry guides into the robot. An intake
 * with a measured `route` follows that instead.
 */
export function capturePath(spec: IntakeSpec, u: number, p: THREE.Vector3, r: number): THREE.Vector3[] {
  const [rx, ry] = rollerAt(spec, u);
  const xi = spec.side * p.x;
  const zi = Math.max(-spec.width / 2 + r, Math.min(spec.width / 2 - r, spec.side * p.z));
  if (spec.route) {
    // Join the route at the first point still ahead of the ball, easing it off the side plates.
    const z0 = spec.side * p.z;
    const first = spec.route.findIndex(([x]) => x < xi - 0.004);
    const rest = first < 0 ? spec.route.slice(-1) : spec.route.slice(first);
    const pts = [new THREE.Vector3(xi, p.y, z0), ...rest.map(([x, y], k) => new THREE.Vector3(x, y, z0 + (zi - z0) * Math.min(1, (k + 1) / 3)))];
    return pts.map((q) => intakeToRobot(spec, q.x, q.y, q.z, q));
  }
  const rr = spec.rollerR + r;
  const at = Math.atan2(p.y - ry, xi - rx);
  const a0 = Math.max(-0.4, at);
  // Start exactly where the ball is (no jump), then ride the roller toward the intake's center:
  // over its top, or (compression intakes) squeezed under it.
  const arc = spec.under ? arcPoints(rx, ry, zi, rr, at, Math.min(at, -Math.PI * 0.75), 6) : arcPoints(rx, ry, zi, rr, a0, Math.max(a0, Math.PI * 0.62), 5);
  const pts = [new THREE.Vector3(xi, p.y, spec.side * p.z), ...arc];
  const hw = spec.pathHalfW;
  const ze = hw === undefined ? zi : Math.max(-hw + r, Math.min(hw - r, zi));
  for (const [ex, ey] of spec.entry) pts.push(new THREE.Vector3(rx + ex, ry + ey, ze));
  return pts.map((q) => intakeToRobot(spec, q.x, q.y, q.z, q));
}
