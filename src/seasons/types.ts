import type * as THREE from 'three';
import type { FieldBuilder } from '../field/FieldBuilder';
import type { FieldDims } from '../util/coords';
import type { MechanismSystem } from '../robot/mechanism';
import type { RobotDefinition } from '../robot/types';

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
  /** HUD color for this piece (CSS). */
  color: string;
  /** Builds the visual; origin at the piece's center of mass. */
  createMesh(): THREE.Object3D;
  /** If set, all pieces of this type are drawn with one InstancedMesh (geometry centered). */
  instanced?: { geometry: THREE.BufferGeometry; material: THREE.Material };
  linearDamping?: number;
  angularDamping?: number;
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
  /** Optional world-space rotation (quaternion). */
  rotation?: { x: number; y: number; z: number; w: number };
  /** Start fixed in place (e.g. ALGAE resting on the REEF). */
  pinned?: boolean;
  tag?: string;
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
  /**
   * Where the menu camera looks from: field direction from the robot to the camera (rad, CCW from +x)
   * and how far it sways either side. Pick a view whose sway stays in open field (no field element
   * between the camera and the robot).
   */
  showcaseView: { yaw: number; sweep: number };
  buildField(builder: FieldBuilder): void;
  initialPieces(): PieceSpawn[];
  /** Extra pooled pieces the engine pre-allocates (for human player feeding etc.). */
  poolSize: number;
  /** Pieces each robot starts the match holding. */
  preload: { type: string; count: number };
  createRules(): SeasonRules;
  /** Season robot roster. */
  robots: RobotDefinition[];
  /** Build the mechanism system for one of this season's robots. */
  createMechanisms(robot: RobotDefinition): MechanismSystem;
  /** Map a blue-alliance pose to the given alliance (mirror or 180° rotation). */
  forAlliance(pose: Pose2d, alliance: Alliance): Pose2d;
  /** Selectable autonomous routines (authored for blue). */
  autos: AutoRoutine[];
  /** HUD labels for scoring levels (index 0 = level 1), if the season uses levels. */
  levelLabels?: string[];
  /** Season-specific control reference: [key, action]. */
  controls?: [string, string][];
  /** Mini-map shapes (field coords). */
  minimap?: { fill: string; poly: [number, number][] }[];
}

/** One step of a scripted autonomous routine (blue-alliance field coordinates). */
export type AutoStep =
  | { kind: 'drive'; x: number; y: number; heading: number; intake?: boolean; maxSpeed?: number; until?: 'arrived' | 'holding'; timeout?: number }
  | { kind: 'score'; level?: number; hold?: number; timeout?: number }
  | { kind: 'intake'; timeout: number }
  | { kind: 'wait'; seconds: number }
  | { kind: 'climb' };

export interface AutoRoutine {
  id: string;
  name: string;
  description: string;
  /** Starting pose (blue coordinates). */
  start: Pose2d;
  steps: AutoStep[];
  /** Restrict to robots with these capabilities (checked by the season), optional. */
  requires?: (robot: RobotDefinition) => boolean;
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
  /** Endgame state reported by the mechanism (e.g. 'onstage', 'deep', 'L3'), or null. */
  climbLevel: string | null;
  /** Height of the bumper bottom above the carpet (m). */
  bumperBottom: number;
  /** Labels of the pieces the robot holds (from its mechanism HUD). */
  held: string[];
}

/** What the rules see of a game piece. */
export interface PieceView {
  readonly type: GamePieceType;
  readonly active: boolean;
  readonly pinned: boolean;
  readonly held: boolean;
  tag: string | null;
  fieldPos(): FieldPoint;
  deactivate(): void;
}

export interface RulesContext {
  phase: MatchPhase;
  /** Seconds elapsed / remaining in the current phase. */
  phaseElapsed: number;
  phaseRemaining: number;
  robots: RobotView[];
  pieces: PieceView[];
  /** Put a pooled piece into play (world-space position/velocity are computed by the engine). */
  spawnPiece(type: string, at: FieldPoint, velocity: FieldPoint): boolean;
  emit(event: GameEvent): void;
}

export type GameEvent =
  | { type: 'score'; alliance: Alliance; points: number; label: string }
  | { type: 'feed'; alliance: Alliance }
  | { type: 'amplify'; alliance: Alliance; on: boolean }
  | { type: 'banner'; text: string; tone?: 'blue' | 'red' | 'neutral' };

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
  /** A robot used its mechanism for a special scoring action (e.g. TRAP). Returns true if accepted. */
  onRobotAction(action: string, robot: RobotView, ctx: RulesContext, data?: unknown): boolean;
  score(alliance: Alliance): AllianceScore;
  /** Short live status strings for the HUD (e.g. "AMPLIFIED 7s"). */
  status(alliance: Alliance): string[];
  /** Ranking points earned so far (for the results screen). */
  rankingPoints?(alliance: Alliance): { label: string; earned: boolean; detail: string }[];
}
