import { G } from '../../util/units';
import { wrapAngle } from '../../util/math';
import type { Drivetrain, DriveRequest, WheelTelemetry } from './Drivetrain';
import { WheelMotor, type MotorSpec } from './MotorModel';
import { desaturate, optimize, toModuleStates, type ModuleLocation, type ModuleState } from './SwerveKinematics';
import { solveWheelContacts, type ChassisState, type WheelContact } from './WheelContactSolver';

export interface SwerveConfig {
  kind: 'swerve';
  /** Module positions relative to the robot center (m, +x forward, +y left). */
  modules: ModuleLocation[];
  driveMotor: MotorSpec;
  /** Drive gear reduction (e.g. 6.75 for an L2 module). */
  driveRatio: number;
  wheelRadius: number;
  driveCurrentLimit: number;
  /** Max azimuth slew rate (rad/s). */
  steerRate: number;
  /** Tire coefficient of friction on carpet. */
  wheelMu: number;
  /** Yaw rate the drive software allows (rad/s). */
  maxOmega: number;
}

export class SwerveDrivetrain implements Drivetrain {
  readonly kind = 'swerve' as const;
  readonly maxSpeed: number;
  readonly maxOmega: number;
  readonly wheels: WheelTelemetry[];
  readonly positions: { x: number; y: number }[];
  private readonly motor: WheelMotor;
  private previous: ModuleState[];

  constructor(readonly config: SwerveConfig) {
    this.motor = new WheelMotor(config.driveMotor, config.driveRatio, config.wheelRadius, config.driveCurrentLimit);
    this.maxSpeed = this.motor.freeSpeed;
    this.maxOmega = config.maxOmega;
    this.positions = config.modules;
    this.wheels = config.modules.map(() => ({ angle: 0, commandedSpeed: 0, speed: 0, spin: 0, slipping: false }));
    this.previous = config.modules.map(() => ({ speed: 0, angle: 0 }));
  }

  get motorModel() {
    return this.motor;
  }

  reset(): void {
    for (const w of this.wheels) {
      w.angle = 0;
      w.commandedSpeed = 0;
      w.speed = 0;
    }
    this.previous = this.config.modules.map(() => ({ speed: 0, angle: 0 }));
  }

  /** Desired module states for a request (before azimuth slew). */
  targetStates(req: DriveRequest): ModuleState[] {
    const mods = this.config.modules;
    if (req.brakeLock) {
      // Wheels point at the robot center: any push is sideways to some wheels.
      return mods.map((m) => ({ speed: 0, angle: Math.atan2(m.y, m.x) }));
    }
    const raw = toModuleStates(req, mods, this.previous);
    return desaturate(raw, this.maxSpeed);
  }

  step(req: DriveRequest, state: ChassisState, dt: number) {
    const cfg = this.config;
    const targets = this.targetStates(req);
    const normal = (state.mass * G) / cfg.modules.length;
    const contacts: WheelContact[] = [];

    targets.forEach((target, i) => {
      const w = this.wheels[i];
      const opt = optimize(target, w.angle);
      // Steering motor slews toward the target heading.
      const err = wrapAngle(opt.angle - w.angle);
      const maxStep = cfg.steerRate * dt;
      w.angle = wrapAngle(w.angle + Math.max(-maxStep, Math.min(maxStep, err)));
      // Cosine compensation: don't drive hard while the module is still pointing the wrong way.
      const remaining = wrapAngle(opt.angle - w.angle);
      const speed = opt.speed * Math.max(0, Math.cos(remaining));
      w.commandedSpeed = speed;
      contacts.push({
        px: cfg.modules[i].x,
        py: cfg.modules[i].y,
        angle: w.angle,
        targetSpeed: speed,
        maxForce: (v) => this.motor.maxForce(v),
        minForce: (v) => this.motor.minForce(v),
        normalForce: normal,
        mu: cfg.wheelMu,
        lateralGrip: 1,
      });
    });

    if (!req.brakeLock) this.previous = targets;

    const result = solveWheelContacts(state as ChassisState, contacts, dt);
    result.wheels.forEach((r, i) => {
      const w = this.wheels[i];
      // A slipping wheel spins at its commanded speed rather than the ground speed.
      w.speed = r.slipping ? w.commandedSpeed : r.groundSpeed;
      w.spin += (w.speed / cfg.wheelRadius) * dt;
      w.slipping = r.slipping;
    });
    return result;
  }
}
