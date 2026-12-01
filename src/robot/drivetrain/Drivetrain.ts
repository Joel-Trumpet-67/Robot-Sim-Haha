import type { ChassisState, SolveResult } from './WheelContactSolver';

/** What the driver (or autonomous code) asks the drivetrain to do. */
export interface DriveRequest {
  /** Desired velocity in the ROBOT frame (m/s). */
  vx: number;
  vy: number;
  /** Desired yaw rate (rad/s, CCW). */
  omega: number;
  /** Hold position with the wheels locked in an X (swerve) / brake (tank). */
  brakeLock: boolean;
}

/** Live per-wheel data used for visuals and telemetry. */
export interface WheelTelemetry {
  /** Wheel heading relative to the chassis (rad). */
  angle: number;
  /** Commanded surface speed (m/s). */
  commandedSpeed: number;
  /** Measured surface speed (m/s). */
  speed: number;
  /** Accumulated wheel rotation for rendering (rad). */
  spin: number;
  slipping: boolean;
}

export interface Drivetrain {
  readonly kind: 'swerve' | 'tank';
  /** Theoretical top speed (m/s). */
  readonly maxSpeed: number;
  /** Max useful yaw rate (rad/s). */
  readonly maxOmega: number;
  readonly wheels: WheelTelemetry[];
  /** Wheel/module positions in the robot frame (+x forward, +y left). */
  readonly positions: { x: number; y: number }[];
  /** Advance internal actuator state and compute the new chassis velocity. */
  step(request: DriveRequest, state: ChassisState, dt: number): SolveResult;
  /** Reset actuator state (module angles etc.). */
  reset(): void;
}
