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
  /** Extra pooled pieces the engine pre-allocates (for human player feeding etc.). */
  poolSize: number;
  createRules(): SeasonRules;
}

// ---------------------------------------------------------------------------------------------
// Gameplay contracts between the engine and a season's rules.

export type MatchPhase = 'free' | 'pre' | 'auto' | 'transition' | 'teleop' | 'post';

/** A point in field coordinates with height. */
export interface FieldPoint {
  x: number;
  y: number;
  h: number;
}

/** Where and how the shooter should send a piece. */
export interface ShotTarget {
  kind: string;
  label: string;
  /** Point the piece's center should pass through. */
  target: FieldPoint;
  /** Launch speed (m/s). */
  speed: number;
  /** Allowed heading error (rad) before firing. */
  tolerance: number;
}

/** What the rules see of a robot. */
export interface RobotView {
  alliance: Alliance;
  pose: Pose2d;
  climbed: boolean;
}

/** What the rules see of a game piece. */
export interface PieceView {
  readonly type: GamePieceType;
  readonly active: boolean;
  fieldPos(): FieldPoint;
  deactivate(): void;
}

export interface RulesContext {
  phase: MatchPhase;
  robots: RobotView[];
  pieces: PieceView[];
  /** Put a pooled piece into play (world-space position/velocity are computed by the engine). */
  spawnPiece(type: string, at: FieldPoint, velocity: FieldPoint): boolean;
  emit(event: GameEvent): void;
}

export type GameEvent =
  | { type: 'score'; alliance: Alliance; points: number; label: string }
  | { type: 'feed'; alliance: Alliance }
  | { type: 'amplify'; alliance: Alliance; on: boolean };

export interface ScoreLine {
  label: string;
  count: number;
  points: number;
}

export interface AllianceScore {
  total: number;
  lines: ScoreLine[];
}

/** Season-specific match rules. One instance per match. */
export interface SeasonRules {
  reset(): void;
  /** Called every physics step while pieces/robots can interact with scoring elements. */
  step(ctx: RulesContext, dt: number): void;
  /** Called when the match enters a new phase. */
  onPhase(phase: MatchPhase, ctx: RulesContext): void;
  /** A robot used its mechanism for a special scoring action (e.g. TRAP). Returns true if it scored. */
  onRobotAction(action: 'trap', robot: RobotView, ctx: RulesContext): boolean;
  score(alliance: Alliance): AllianceScore;
  /** Short live status strings for the HUD (e.g. "AMPLIFIED 7s"). */
  status(alliance: Alliance): string[];
  /** Pick the shot for a robot at this position (context sensitive: speaker vs amp). */
  planShot(alliance: Alliance, pose: Pose2d): ShotTarget;
  /** Can a robot at this pose start climbing? */
  canClimb(alliance: Alliance, pose: Pose2d): boolean;
}
