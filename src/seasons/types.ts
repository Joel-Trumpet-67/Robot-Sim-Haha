import type * as THREE from 'three';
import type { FieldBuilder } from '../field/FieldBuilder';
import type { FieldDims } from '../util/coords';

export type Alliance = 'blue' | 'red';

export interface Pose2d {
  x: number;
  y: number;
  heading: number;
}

/** Match phase lengths in seconds (FRC standard: 15 / 3 / 135). */
export interface MatchTiming {
  auto: number;
  transition: number;
  teleop: number;
  /** Final seconds of teleop that count as endgame. */
  endgame: number;
}

export interface GamePieceType {
  id: string;
  name: string;
  mass: number;
  /** Builds the visual; origin at the piece's center of mass. */
  createMesh(): THREE.Object3D;
  /** Physics shape description. */
  shape: { kind: 'cylinder'; radius: number; halfHeight: number } | { kind: 'ball'; radius: number } | { kind: 'cuboid'; hx: number; hy: number; hz: number };
  friction: number;
  restitution: number;
}

export interface PieceSpawn {
  type: string;
  x: number;
  y: number;
  /** Height of the piece's center above the carpet. */
  h: number;
}

/**
 * Everything specific to one FRC game lives behind this interface. The engine (physics,
 * rendering, drivetrains, cameras, UI) never references a particular season directly.
 */
export interface SeasonDefinition {
  id: string;
  year: number;
  name: string;
  tagline: string;
  field: FieldDims;
  timing: MatchTiming;
  pieceTypes: Record<string, GamePieceType>;
  /** Driver station eye positions per alliance (field coords, 3 stations each). */
  driverStations: Record<Alliance, { x: number; y: number }[]>;
  /** Field-relative "forward" heading for each alliance's drivers. */
  allianceForward: Record<Alliance, number>;
  startPoses: Record<Alliance, Pose2d[]>;
  /** An open spot on the field where the menu shows off the robot. */
  showcasePose: Pose2d;
  buildField(builder: FieldBuilder): void;
  initialPieces(): PieceSpawn[];
}
