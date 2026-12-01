import type { SwerveConfig } from './drivetrain/SwerveDrivetrain';
import type { RobotModel } from './RobotModel';
import type { Alliance } from '../seasons/types';

/** Functional mechanism parameters (robot frame: +x forward; heights above carpet). */
export interface MechanismConfig {
  /** Ground pickup capture box in front of the robot. */
  intake: { xMin: number; xMax: number; halfWidth: number; maxHeight: number };
  /** Pivoting shooter that fires out the BACK of the robot. Angles are elevation (rad). */
  shooter: { pivotX: number; pivotH: number; length: number; minAngle: number; maxAngle: number; exitSpeed: number; pivotRate: number; spinUpTime: number };
  climber: { extendTime: number; liftTime: number; liftHeight: number };
}

export interface RobotDefinition {
  id: string;
  teamNumber: string;
  teamName: string;
  robotName: string;
  /** Short pitch shown on the robot card. */
  summary: string;
  /** Mechanisms, in plain words. Each is marked with the phase that makes it functional. */
  mechanisms: { name: string; description: string; functional: boolean }[];
  drivetrain: SwerveConfig;
  /** Frame perimeter without bumpers (m). */
  frameLength: number;
  frameWidth: number;
  bumperThickness: number;
  /** Bumper bottom/top heights above carpet (m). */
  bumperBottom: number;
  bumperTop: number;
  /** Stowed height (m). Matters for driving under field elements. */
  height: number;
  /** Total mass including bumpers and battery (kg). */
  mass: number;
  colors: { primary: number; accent: number; frame: number };
  /** Season this robot was built for. */
  season: string;
  buildModel(alliance: Alliance): RobotModel;
  mechanism: MechanismConfig;
}
