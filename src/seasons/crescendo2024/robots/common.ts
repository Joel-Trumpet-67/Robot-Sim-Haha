import * as THREE from 'three';
import { inches } from '../../../util/units';
import { MOTORS } from '../../../robot/drivetrain/MotorModel';
import type { SwerveConfig } from '../../../robot/drivetrain/SwerveDrivetrain';
import type { RobotModel } from '../../../robot/RobotModel';
import { NOTE } from '../pieces';

export const BUMPER_T = inches(3.25);
export const BUMPER_BOTTOM = inches(0.75);
export const BUMPER_TOP = inches(5.75);

/** Standard square-ish swerve config generator. */
export function swerveConfig(length: number, width: number, opts: Partial<SwerveConfig> & { inset?: number } = {}): SwerveConfig {
  const inset = opts.inset ?? inches(2.625);
  const mx = length / 2 - inset;
  const my = width / 2 - inset;
  return {
    kind: 'swerve',
    modules: [
      { x: mx, y: my },
      { x: mx, y: -my },
      { x: -mx, y: my },
      { x: -mx, y: -my },
    ],
    driveMotor: MOTORS.krakenX60,
    driveRatio: 6.75,
    wheelRadius: inches(2),
    driveCurrentLimit: 70,
    steerRate: 20,
    wheelMu: 1.1,
    maxOmega: 2.25 * Math.PI,
    ...opts,
  };
}

/** NOTE shown inside the robot while held. */
export function heldNote(m: RobotModel, x: number, y: number, tilt = -0.35) {
  const n = NOTE.createMesh();
  n.position.set(x, y, 0);
  n.rotation.z = tilt;
  n.scale.setScalar(0.92);
  m.root.add(n);
  m.addHeld('note', n);
  return n as THREE.Object3D;
}
