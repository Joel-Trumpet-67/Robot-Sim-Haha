import type { GamePiece } from '../game/GamePiece';
import type { FieldFrame } from '../util/coords';
import type { Alliance, FieldPoint, MatchPhase, Pose2d } from '../seasons/types';
import type { RobotModel } from './RobotModel';

/**
 * Engine ↔ season contract for robot mechanisms. The engine knows nothing about NOTES, CORAL
 * or FUEL: each season implements a MechanismSystem that turns driver buttons into intake,
 * scoring and climbing behavior, animates the robot model and reports HUD state.
 */
export interface MechInput {
  /** Run the intake (hold). */
  intake: boolean;
  /** Score / shoot (hold): context-sensitive, may auto-align. */
  score: boolean;
  /** Secondary action (hold): pass, eject, algae, ... (season-defined). */
  alt: boolean;
  /** Climb / release (edge). */
  climb: boolean;
  /** Toggle game-piece mode, e.g. CORAL ↔ ALGAE (edge). */
  cycle: boolean;
  /** Bring the intake in (edge): for intakes that stay out after the intake button is released. */
  stow?: boolean;
  /** Selected scoring level 1..4 (season-defined meaning). */
  level: number;
}

export const NO_INPUT: MechInput = { intake: false, score: false, alt: false, climb: false, cycle: false, level: 4 };

export type MechEvent =
  | { type: 'intake'; label?: string }
  | { type: 'shot'; label?: string }
  | { type: 'place'; label?: string }
  | { type: 'eject'; label?: string }
  | { type: 'trap'; label?: string }
  | { type: 'mode'; label: string }
  | { type: 'climb-start'; label?: string }
  | { type: 'climbed'; label?: string }
  | { type: 'climb-fail'; label: string }
  | { type: 'fail'; label: string };

export interface MechContext {
  alliance: Alliance;
  pose: Pose2d;
  /** Field-frame velocity (m/s, rad/s). */
  velocity: { x: number; y: number; omega: number };
  enabled: boolean;
  phase: MatchPhase;
  pieces: GamePiece[];
  frame: FieldFrame;
  /** Take a piece of `type` from the pool and launch it (field frame, h = vertical). */
  spawn(type: string, at: FieldPoint, velocity: FieldPoint): GamePiece | null;
  /** Forward a special scoring action to the season rules (e.g. TRAP). */
  action(name: string, data?: unknown): boolean;
}

/** Driving help requested by the mechanism (auto-align). */
export interface DriveAssist {
  /** Field heading the robot should hold, or null for driver control. */
  heading: number | null;
  /** Field position the robot should drive to (driver translation is overridden), or null. */
  target: { x: number; y: number } | null;
}

export interface HeldPieceView {
  label: string;
  color: string;
}

export interface MechHud {
  held: HeldPieceView[];
  /** Capacity for counting pieces (e.g. FUEL hopper). */
  capacity?: number;
  /** Current mode label (e.g. "CORAL"). */
  mode?: string;
  /** What the score button will do right now. */
  action: string;
  /** Selected level and its labels, if the season uses levels. */
  level?: number;
  levelLabels?: string[];
}

/** A bar (capsule along the robot's z axis) that pushes game pieces, e.g. a deployed intake roller. */
export interface ContactBar {
  /** Center in the robot frame (x forward, y up, z right). */
  x: number;
  y: number;
  z: number;
  halfLength: number;
  r: number;
  on: boolean;
}

export interface MechanismSystem {
  readonly assist: DriveAssist;
  /** Drivetrain disabled (e.g. hanging). */
  readonly driveLocked: boolean;
  /** Robot body lift above the carpet (climbing), meters. */
  readonly liftHeight: number;
  /** Drive speed multiplier (e.g. tall elevator up → slower). */
  readonly speedScale: number;
  /** Endgame state for the rules (e.g. 'onstage', 'deep', 'L3'), or null. */
  readonly climbLevel: string | null;
  /** Extra height above the robot's stowed height right now (e.g. FUEL heaped in a net), meters. */
  readonly extraHeight?: number;
  /** Mechanism parts that physically push game pieces (deployed intake rollers). */
  readonly contacts?: ContactBar[];
  update(dt: number, input: MechInput, ctx: MechContext): MechEvent[];
  /** Pose the model (and any pieces carried inside it) for rendering; `alpha` interpolates physics steps. */
  animate(model: RobotModel, dt: number, alpha?: number): void;
  hud(): MechHud;
  /** Reset to the start-of-match state (preload handled by the caller). */
  reset(): void;
  /** Give the robot a piece at match start (preload). Returns true if accepted. */
  preload(piece: GamePiece): boolean;
}

/** Shared helper: transform a field point into the robot frame. */
export function toRobotFrame(pose: Pose2d, x: number, y: number) {
  const dx = x - pose.x;
  const dy = y - pose.y;
  const c = Math.cos(pose.heading);
  const s = Math.sin(pose.heading);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

/** Shared helper: robot-frame offset → field point. */
export function toFieldFrame(pose: Pose2d, lx: number, ly: number) {
  const c = Math.cos(pose.heading);
  const s = Math.sin(pose.heading);
  return { x: pose.x + lx * c - ly * s, y: pose.y + lx * s + ly * c };
}
