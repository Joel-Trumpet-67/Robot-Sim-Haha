import { G } from '../util/units';
import { WheelMotor } from './drivetrain/MotorModel';
import type { RobotDefinition } from './types';

/** Robot performance numbers derived from the same physics model the sim uses. */
export function robotStats(r: RobotDefinition) {
  const d = r.drivetrain;
  const wheels = d.kind === 'swerve' ? d.modules.length : 6;
  const motor =
    d.kind === 'swerve'
      ? new WheelMotor(d.driveMotor, d.driveRatio, d.wheelRadius, d.driveCurrentLimit)
      : new WheelMotor(d.driveMotor, d.driveRatio, d.wheelRadius, d.driveCurrentLimit, 0.9, d.motorsPerSide / 3);
  return {
    topSpeed: motor.freeSpeed,
    accel: Math.min(d.wheelMu * G, (motor.currentLimitForce * wheels) / r.mass),
    maxOmegaDeg: (d.maxOmega * 180) / Math.PI,
    massLb: r.mass / 0.45359237,
    drivetrain: d.kind === 'swerve' ? `Swerve · ${d.driveMotor.name}` : `${d.motorsPerSide * 2}-motor tank · ${d.driveMotor.name}`,
    gearing: `${d.driveRatio}:1 · ${((d.wheelRadius * 2) / 0.0254).toFixed(0)}" wheels`,
  };
}
