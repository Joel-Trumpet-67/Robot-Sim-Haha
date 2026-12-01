import * as THREE from 'three';
import type { GamePiece } from '../game/GamePiece';
import type { FieldFrame } from '../util/coords';
import { clamp, wrapAngle } from '../util/math';
import { G } from '../util/units';
import type { Pose2d, ShotTarget } from '../seasons/types';
import type { MechanismConfig } from './types';

export interface MechInput {
  intake: boolean;
  shoot: boolean;
  /** Edge-triggered. */
  climb: boolean;
}

export type ClimbState = 'stowed' | 'extending' | 'lifting' | 'hanging' | 'lowering' | 'retracting';

export type MechEvent =
  | { type: 'intake' }
  | { type: 'shot'; kind: string }
  | { type: 'trap' }
  | { type: 'climb-start' }
  | { type: 'climbed' }
  | { type: 'climb-fail' };

export interface MechContext {
  pose: Pose2d;
  enabled: boolean;
  pieces: GamePiece[];
  frame: FieldFrame;
  planShot(pose: Pose2d): ShotTarget;
  canClimb(pose: Pose2d): boolean;
}

/**
 * Functional intake → indexer → pivoting shooter → climber, driven by the robot's
 * MechanismConfig. The shooter auto-aims: the season supplies a target, this solves the
 * ballistic launch angle and asks the drivetrain to face the target.
 */
export class Mechanisms {
  holding: GamePiece | null = null;
  intakeDown = 0;
  intakeRunning = false;
  pivot: number;
  pivotTarget: number;
  /** Flywheel speed as a fraction of shot speed. */
  flywheel = 0;
  climb: ClimbState = 'stowed';
  climbExt = 0;
  lift = 0;
  /** Desired robot heading while aiming (field frame), or null. */
  aimHeading: number | null = null;
  aimError = 0;
  plan: ShotTarget | null = null;
  shotReady = false;
  private cooldown = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(readonly cfg: MechanismConfig) {
    this.pivot = cfg.shooter.minAngle;
    this.pivotTarget = cfg.shooter.minAngle;
  }

  get driveLocked() {
    return this.climb !== 'stowed';
  }

  reset() {
    // A held piece goes back to the pool rather than leaking.
    if (this.holding) this.holding.held = false;
    this.holding = null;
    this.intakeDown = 0;
    this.flywheel = 0;
    this.climb = 'stowed';
    this.climbExt = 0;
    this.lift = 0;
    this.aimHeading = null;
    this.plan = null;
    this.shotReady = false;
    this.pivot = this.pivotTarget = this.cfg.shooter.minAngle;
  }

  /** Shooter tip position in field coordinates for the current pivot angle. */
  exitPoint(pose: Pose2d, pivot = this.pivot) {
    const s = this.cfg.shooter;
    const lx = s.pivotX - s.length * Math.cos(pivot);
    return { x: pose.x + lx * Math.cos(pose.heading), y: pose.y + lx * Math.sin(pose.heading), h: s.pivotH + s.length * Math.sin(pivot) };
  }

  /** Low-arc launch elevation from `from` to `to` at speed v (null if out of range). */
  static solveElevation(dist: number, rise: number, v: number): number | null {
    const v2 = v * v;
    const disc = v2 * v2 - G * (G * dist * dist + 2 * rise * v2);
    if (disc < 0 || dist < 1e-3) return null;
    return Math.atan((v2 - Math.sqrt(disc)) / (G * dist));
  }

  update(dt: number, input: MechInput, ctx: MechContext): MechEvent[] {
    const ev: MechEvent[] = [];
    const s = this.cfg.shooter;
    const pose = ctx.pose;
    const enabled = ctx.enabled;
    this.cooldown = Math.max(0, this.cooldown - dt);

    // ---- Climber --------------------------------------------------------------------------
    const c = this.cfg.climber;
    if (input.climb && enabled) {
      if (this.climb === 'stowed') {
        if (ctx.canClimb(pose)) {
          this.climb = 'extending';
          ev.push({ type: 'climb-start' });
        } else ev.push({ type: 'climb-fail' });
      } else if (this.climb === 'hanging') this.climb = 'lowering';
    }
    switch (this.climb) {
      case 'extending':
        this.climbExt = Math.min(1, this.climbExt + dt / c.extendTime);
        if (this.climbExt >= 1) this.climb = 'lifting';
        break;
      case 'lifting':
        this.lift = Math.min(1, this.lift + dt / c.liftTime);
        this.climbExt = 1 - 0.65 * this.lift;
        if (this.lift >= 1) {
          this.climb = 'hanging';
          ev.push({ type: 'climbed' });
        }
        break;
      case 'lowering':
        this.lift = Math.max(0, this.lift - dt / c.liftTime);
        this.climbExt = 1 - 0.65 * this.lift;
        if (this.lift <= 0) this.climb = 'retracting';
        break;
      case 'retracting':
        this.climbExt = Math.max(0, this.climbExt - dt / c.extendTime);
        if (this.climbExt <= 0) this.climb = 'stowed';
        break;
    }

    // ---- Intake ---------------------------------------------------------------------------
    this.intakeRunning = enabled && input.intake && !this.holding && this.climb === 'stowed';
    this.intakeDown = clamp(this.intakeDown + (this.intakeRunning ? dt * 6 : -dt * 4), 0, 1);
    if (this.intakeRunning && this.intakeDown > 0.6) {
      const ic = this.cfg.intake;
      const ch = Math.cos(pose.heading);
      const sh = Math.sin(pose.heading);
      for (const p of ctx.pieces) {
        if (!p.active) continue;
        const f = p.fieldPos();
        if (f.h > ic.maxHeight) continue;
        const dx = f.x - pose.x;
        const dy = f.y - pose.y;
        const rx = dx * ch + dy * sh;
        const ry = -dx * sh + dy * ch;
        if (rx >= ic.xMin && rx <= ic.xMax && Math.abs(ry) <= ic.halfWidth) {
          p.deactivate();
          p.held = true;
          this.holding = p;
          ev.push({ type: 'intake' });
          break;
        }
      }
    }

    // ---- Trap (shooting while hanging) ----------------------------------------------------
    if (this.climb === 'hanging' && input.shoot && this.holding && this.cooldown <= 0) {
      this.holding.held = false;
      this.holding = null;
      this.cooldown = 0.6;
      ev.push({ type: 'trap' });
    }

    // ---- Shooter --------------------------------------------------------------------------
    const aiming = enabled && input.shoot && !!this.holding && this.climb === 'stowed';
    this.aimHeading = null;
    this.shotReady = false;
    if (aiming) {
      const plan = ctx.planShot(pose);
      this.plan = plan;
      // Solve elevation; the exit point depends on the pivot, so iterate.
      let elev = this.pivotTarget;
      for (let i = 0; i < 3; i++) {
        const e = this.exitPoint(pose, elev);
        const d = Math.hypot(plan.target.x - e.x, plan.target.y - e.y);
        const sol = Mechanisms.solveElevation(d, plan.target.h - e.h, plan.speed);
        elev = clamp(sol ?? Math.PI / 4, s.minAngle, s.maxAngle);
      }
      this.pivotTarget = elev;
      const travel = Math.atan2(plan.target.y - pose.y, plan.target.x - pose.x);
      this.aimHeading = wrapAngle(travel + Math.PI); // shooter faces the back
      this.aimError = wrapAngle(pose.heading - this.aimHeading);
      this.flywheel = Math.min(1, this.flywheel + dt / s.spinUpTime);
      this.shotReady = Math.abs(this.aimError) < plan.tolerance && Math.abs(this.pivot - this.pivotTarget) < 0.02 && this.flywheel >= 1;
      if (this.shotReady && this.cooldown <= 0) {
        const piece = this.holding!;
        const e = this.exitPoint(pose);
        const sol = Mechanisms.solveElevation(Math.hypot(plan.target.x - e.x, plan.target.y - e.y), plan.target.h - e.h, plan.speed);
        const elevation = sol ?? this.pivot;
        // Launch along the line from the exit point to the target (software shoot-on-the-move).
        const dir = Math.atan2(plan.target.y - e.y, plan.target.x - e.x);
        const vh = plan.speed * Math.cos(elevation);
        const pos = ctx.frame.toWorld(e.x, e.y, e.h, this.tmp).clone();
        const vel = new THREE.Vector3(vh * Math.cos(dir), plan.speed * Math.sin(elevation), -vh * Math.sin(dir));
        piece.held = false;
        piece.launch(pos, vel, 0.35);
        this.holding = null;
        this.cooldown = 0.4;
        ev.push({ type: 'shot', kind: plan.kind });
      }
    } else {
      this.plan = null;
      this.flywheel = Math.max(0, this.flywheel - dt * 0.8);
      if (!this.holding) this.pivotTarget = s.minAngle;
    }
    const dp = this.pivotTarget - this.pivot;
    this.pivot += clamp(dp, -s.pivotRate * dt, s.pivotRate * dt);
    return ev;
  }
}
