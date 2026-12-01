import type { MechInput } from '../robot/mechanism';
import type { Robot } from '../robot/Robot';
import type { AutoRoutine, AutoStep, Pose2d } from '../seasons/types';
import { clamp, wrapAngle } from '../util/math';

export interface AutoOutput {
  /** Field-frame velocity command (m/s, rad/s). */
  vx: number;
  vy: number;
  omega: number;
  input: MechInput;
}

/**
 * Runs a scripted autonomous routine on a robot: drive-to-pose (trapezoid-limited P control),
 * intake, score, wait, climb. Steps are authored for blue and mapped with `transform`.
 */
export class AutoController {
  private i = 0;
  private t = 0;
  private startHeld = 0;
  done = false;

  constructor(
    readonly routine: AutoRoutine,
    private readonly transform: (p: Pose2d) => Pose2d,
    private readonly heldCount: () => number,
  ) {}

  get stepIndex() {
    return this.i;
  }

  private next() {
    this.i++;
    this.t = 0;
    this.startHeld = this.heldCount();
    if (this.i >= this.routine.steps.length) this.done = true;
  }

  update(dt: number, robot: Robot): AutoOutput {
    const out: AutoOutput = { vx: 0, vy: 0, omega: 0, input: { intake: false, score: false, alt: false, climb: false, cycle: false, level: 4 } };
    if (this.done) return out;
    if (this.t === 0) this.startHeld = this.heldCount();
    this.t += dt;
    const step: AutoStep = this.routine.steps[this.i];
    const pose = robot.pose;

    switch (step.kind) {
      case 'drive': {
        const target = this.transform({ x: step.x, y: step.y, heading: step.heading });
        const dx = target.x - pose.x;
        const dy = target.y - pose.y;
        const dist = Math.hypot(dx, dy);
        const vmax = step.maxSpeed ?? robot.drivetrain.maxSpeed * 0.85;
        // Decelerate so we arrive without overshoot (a ≈ 6 m/s²).
        const speed = Math.min(vmax, Math.sqrt(2 * 6 * dist), 4 * dist);
        if (dist > 1e-4) {
          out.vx = (dx / dist) * speed;
          out.vy = (dy / dist) * speed;
        }
        const herr = wrapAngle(target.heading - pose.heading);
        out.omega = clamp(5 * herr, -robot.drivetrain.maxOmega * 0.7, robot.drivetrain.maxOmega * 0.7);
        out.input.intake = !!step.intake;
        const arrived = dist < 0.06 && Math.abs(herr) < 0.08;
        const gotPiece = step.until === 'holding' && this.heldCount() > this.startHeld;
        if (gotPiece || (step.until !== 'holding' && arrived) || this.t > (step.timeout ?? 6)) this.next();
        break;
      }
      case 'score': {
        out.input.score = true;
        out.input.level = step.level ?? 4;
        const released = this.heldCount() < this.startHeld || (this.startHeld === 0 && this.t > 0.2);
        if (step.hold !== undefined ? this.t >= step.hold : released || this.t > (step.timeout ?? 3)) this.next();
        break;
      }
      case 'intake':
        out.input.intake = true;
        if (this.heldCount() > this.startHeld || this.t > step.timeout) this.next();
        break;
      case 'wait':
        if (this.t >= step.seconds) this.next();
        break;
      case 'climb':
        out.input.climb = true;
        this.next();
        break;
    }
    return out;
  }
}
