import type { SwerveConfig } from './drivetrain/SwerveDrivetrain';
import type { TankConfig } from './drivetrain/TankDrivetrain';
import type { RobotModel } from './RobotModel';
import type { Alliance } from '../seasons/types';

export type DrivetrainConfig = SwerveConfig | TankConfig;

/** 1–10 ratings shown on robot cards (authored per robot from its capabilities). */
export interface RobotRatings {
  speed: number;
  scoring: number;
  auto: number;
  endgame: number;
  defense: number;
}

/**
 * A robot in a season roster. `mech` is season-specific mechanism configuration that only the
 * season's MechanismSystem interprets; the engine treats it as opaque.
 */
export interface RobotDefinition<Mech = unknown> {
  id: string;
  season: string;
  teamNumber: string;
  teamName: string;
  robotName: string;
  location?: string;
  /** Strategy archetype, e.g. "High-speed L4 specialist". */
  archetype: string;
  summary: string;
  /** Attribution for robots inspired by real teams (never claimed as exact replicas). */
  inspiredBy?: string;
  mechanisms: { name: string; description: string }[];
  ratings: RobotRatings;
  drivetrain: DrivetrainConfig;
  /** Frame perimeter without bumpers (m). */
  frameLength: number;
  frameWidth: number;
  bumperThickness: number;
  /** Bumper thickness on the front (intake) side when it differs from the other sides (m). */
  bumperFront?: number;
  /** Bumper bottom/top heights above carpet (m). */
  bumperBottom: number;
  bumperTop: number;
  /** Stowed height (m). Matters for driving under field elements. */
  height: number;
  /** Total mass including bumpers and battery (kg). */
  mass: number;
  colors: { primary: number; accent: number; frame: number };
  /** Load what buildModel needs (e.g. a .glb file); awaited once while the season loads. */
  preload?(): Promise<void>;
  buildModel(alliance: Alliance): RobotModel;
  mech: Mech;
}
