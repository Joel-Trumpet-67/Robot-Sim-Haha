import * as THREE from 'three';
import { inches } from '../../../util/units';
import { MOTORS } from '../../../robot/drivetrain/MotorModel';
import type { SwerveConfig } from '../../../robot/drivetrain/SwerveDrivetrain';
import type { RobotModel } from '../../../robot/RobotModel';
import { NOTE } from '../pieces';
import type { RobotDefinition } from '../../../robot/types';
import type { CrescendoMech } from '../mechanisms';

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

/** Reference note shown on the robot card (sources are listed in docs/ROBOT_REFERENCES.md). */
export const modeledOn = (team: string, name?: string) =>
  `Modeled on Team ${team}'s 2024 robot${name ? ` ${name}` : ''} from public photos and team media (sources in docs/ROBOT_REFERENCES.md). Simplified for the game; not an exact reproduction.`;

/** Under-the-bumper ground intake capture box for a frame of this size. */
export const underIntake = (len: number, wid: number, reach = 0.24) => ({ xMin: len / 2 + BUMPER_T - 0.07, xMax: len / 2 + BUMPER_T + reach, halfWidth: wid / 2 - inches(1.5), maxHeight: 0.12 });

/** Fill in the CRESCENDO-wide fields of a robot definition. */
export function def2024(
  d: Omit<RobotDefinition<CrescendoMech>, 'season' | 'bumperThickness' | 'bumperBottom' | 'bumperTop'>,
): RobotDefinition<CrescendoMech> {
  return { season: 'crescendo-2024', bumperThickness: BUMPER_T, bumperBottom: BUMPER_BOTTOM, bumperTop: BUMPER_TOP, ...d };
}
