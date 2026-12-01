import { G } from '../../util/units';
import { clamp, wrapAngle } from '../../util/math';
import type { Drivetrain, DriveRequest, WheelTelemetry } from './Drivetrain';
import { WheelMotor, type MotorSpec } from './MotorModel';
import { solveWheelContacts, type ChassisState, type WheelContact } from './WheelContactSolver';

/** West-coast style 6-wheel drop-center tank drive. */
export interface TankConfig {
  kind: 'tank';
  trackWidth: number;
  wheelbase: number;
  /** Center wheel drop (m): corner wheels carry less load and scrub less. */
  dropCenter: number;
  driveMotor: MotorSpec;
  motorsPerSide: number;
  driveRatio: number;
  wheelRadius: number;
  driveCurrentLimit: number;
  wheelMu: number;
  maxOmega: number;
}

/**
 * Tank drive on the shared wheel-contact solver. Accepts the same robot-frame requests as
 * swerve: when a sideways component is requested (field-relative driving), it turns toward
 * the requested direction and drives forward/back along it ("point and shoot" driving).
 */
export class TankDrivetrain implements Drivetrain {
  readonly kind = 'tank' as const;
  readonly maxSpeed: number;
  readonly maxOmega: number;
  readonly wheels: WheelTelemetry[];
  readonly positions: { x: number; y: number }[];
  private readonly motor: WheelMotor;

  constructor(readonly config: TankConfig) {
    // Each side's motors are chained to its three wheels.
    this.motor = new WheelMotor(config.driveMotor, config.driveRatio, config.wheelRadius, config.driveCurrentLimit, 0.9, config.motorsPerSide / 3);
    this.maxSpeed = this.motor.freeSpeed;
    this.maxOmega = config.maxOmega;
    const hw = config.trackWidth / 2;
    const hb = config.wheelbase / 2;
    this.positions = [];
    for (const y of [hw, -hw]) for (const x of [hb, 0, -hb]) this.positions.push({ x, y });
    this.wheels = this.positions.map(() => ({ angle: 0, commandedSpeed: 0, speed: 0, spin: 0, slipping: false }));
  }

  reset() {
    for (const w of this.wheels) {
      w.commandedSpeed = 0;
      w.speed = 0;
    }
  }

  step(req: DriveRequest, state: ChassisState, dt: number) {
    const cfg = this.config;
    let vx = req.vx;
    let omega = req.omega;
    if (Math.abs(req.vy) > 0.05) {
      // Turn toward the requested direction (or its reverse, whichever is closer).
      const mag = Math.hypot(req.vx, req.vy);
      let a = Math.atan2(req.vy, req.vx);
      let dir = 1;
      if (Math.abs(a) > Math.PI / 2) {
        a = wrapAngle(a + Math.PI);
        dir = -1;
      }
      omega = clamp(req.omega + 6 * a, -this.maxOmega, this.maxOmega);
      vx = dir * mag * Math.max(0, Math.cos(a));
    }
    if (req.brakeLock) {
      vx = 0;
      omega = 0;
    }
    // Desaturate side speeds
    const hw = cfg.trackWidth / 2;
    let left = vx - omega * hw;
    let right = vx + omega * hw;
    const peak = Math.max(Math.abs(left), Math.abs(right));
    if (peak > this.maxSpeed) {
      left *= this.maxSpeed / peak;
      right *= this.maxSpeed / peak;
    }
    const weight = state.mass * G;
    // Drop center: the middle wheels carry half of each side's load.
    const centerShare = cfg.dropCenter > 0 ? 0.5 : 1 / 3;
    const cornerShare = (1 - centerShare) / 2;
    const contacts: WheelContact[] = this.positions.map((p, i) => {
      const side = p.y > 0 ? left : right;
      const center = p.x === 0;
      this.wheels[i].commandedSpeed = side;
      return {
        px: p.x,
        py: p.y,
        angle: 0,
        targetSpeed: side,
        maxForce: (v) => this.motor.maxForce(v),
        minForce: (v) => this.motor.minForce(v),
        normalForce: (weight / 2) * (center ? centerShare : cornerShare),
        mu: cfg.wheelMu,
        lateralGrip: center ? 1 : 0.75,
      };
    });
    const result = solveWheelContacts(state, contacts, dt);
    result.wheels.forEach((r, i) => {
      const w = this.wheels[i];
      w.speed = r.slipping ? w.commandedSpeed : r.groundSpeed;
      w.spin += (w.speed / cfg.wheelRadius) * dt;
      w.slipping = r.slipping;
    });
    return result;
  }
}
