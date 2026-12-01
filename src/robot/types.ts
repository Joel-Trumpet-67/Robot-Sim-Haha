import type { SwerveConfig } from './drivetrain/SwerveDrivetrain';
import type { RobotModel } from './RobotModel';
import type { Alliance } from '../seasons/types';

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
}
