import { rpmToRadPerSec } from '../../util/units';

/** Brushless DC motor characteristics (12 V nominal). */
export interface MotorSpec {
  name: string;
  freeSpeedRpm: number;
  stallTorqueNm: number;
  stallCurrentA: number;
}

export const MOTORS = {
  krakenX60: { name: 'Kraken X60', freeSpeedRpm: 6000, stallTorqueNm: 7.09, stallCurrentA: 366 },
  neo: { name: 'NEO', freeSpeedRpm: 5676, stallTorqueNm: 2.6, stallCurrentA: 105 },
  neoVortex: { name: 'NEO Vortex', freeSpeedRpm: 6784, stallTorqueNm: 3.6, stallCurrentA: 211 },
  falcon500: { name: 'Falcon 500', freeSpeedRpm: 6380, stallTorqueNm: 4.69, stallCurrentA: 257 },
} satisfies Record<string, MotorSpec>;

/**
 * A motor driving a wheel through a gearbox, reduced to the forces it can put on the ground.
 *
 * DC motor torque is linear in speed for a fixed voltage: T = Ts * (V/12 - w/wf).
 * With the voltage limited to +/-12 V and a stator current limit, the force the wheel can
 * apply at ground speed v lies in [minForce(v), maxForce(v)].
 */
export class WheelMotor {
  readonly freeSpeed: number; // m/s at the wheel surface
  readonly stallForce: number; // N at the wheel surface (one motor)
  readonly currentLimitForce: number; // N at the current limit

  constructor(
    motor: MotorSpec,
    gearRatio: number,
    wheelRadius: number,
    currentLimitA: number,
    /** Lumped drivetrain efficiency (friction, battery sag). */
    efficiency = 0.9,
    motorsPerWheel = 1,
  ) {
    this.freeSpeed = (rpmToRadPerSec(motor.freeSpeedRpm) / gearRatio) * wheelRadius * efficiency;
    this.stallForce = ((motor.stallTorqueNm * gearRatio) / wheelRadius) * efficiency * motorsPerWheel;
    const limitFraction = Math.min(1, currentLimitA / motor.stallCurrentA);
    this.currentLimitForce = this.stallForce * limitFraction;
  }

  /** Most positive force available at wheel speed v (full +12 V, current limited). */
  maxForce(v: number): number {
    return Math.min(this.currentLimitForce, this.stallForce * (1 - v / this.freeSpeed));
  }

  /** Most negative force available at wheel speed v (full -12 V, current limited). */
  minForce(v: number): number {
    return Math.max(-this.currentLimitForce, -this.stallForce * (1 + v / this.freeSpeed));
  }
}
