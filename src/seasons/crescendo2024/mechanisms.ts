import * as THREE from 'three';
import type { GamePiece } from '../../game/GamePiece';
import type { DriveAssist, MechanismSystem, MechContext, MechEvent, MechHud, MechInput } from '../../robot/mechanism';
import { toRobotFrame } from '../../robot/mechanism';
import type { RobotModel } from '../../robot/RobotModel';
import { PieceTransfer } from '../../robot/PieceTransfer';
import type { Alliance, Pose2d } from '../types';
import { clamp, wrapAngle } from '../../util/math';
import { G } from '../../util/units';
import * as C from './constants';
import { stageLegs } from './field';

/** Per-robot CRESCENDO mechanism parameters (robot frame: +x forward, heights above carpet). */
export interface CrescendoMech {
  /** Ground pickup capture box (robot-frame x range; negative x = intake on the back). */
  intake: { xMin: number; xMax: number; halfWidth: number; maxHeight: number };
  intakeTransfer?: { storage: { x: number; y: number; h: number }; seconds: number };
  shooter: {
    /** 'pivot': fixed yaw, robot turns to aim. 'turret': shooter yaws on its own. */
    mount: 'pivot' | 'turret';
    /** Shooter yaw in the robot frame when centered: 0 = fires forward, π = out the back. */
    yaw: number;
    pivotX: number;
    pivotH: number;
    length: number;
    minAngle: number;
    maxAngle: number;
    exitSpeed: number;
    pivotRate: number;
    spinUpTime: number;
    /** Max distance (m) at which the robot will take a SPEAKER shot. */
    range: number;
    turretRate?: number;
    turretLimit?: number;
    /** Fixed-angle shooter: speed varies instead of angle. */
    fixedAngle?: number;
  };
  amp: boolean;
  trap: boolean;
  /** Can lob passes to its own wing (alt button). */
  pass: boolean;
  climber: { extendTime: number; liftTime: number; liftHeight: number } | null;
  /** Elevator (visual + AMP/TRAP reach), travel 0..1 when scoring AMP/TRAP. */
  elevator?: boolean;
}

type Climb = 'stowed' | 'extending' | 'lifting' | 'hanging' | 'lowering' | 'retracting';
type Plan = { kind: 'speaker' | 'amp' | 'pass'; label: string; x: number; y: number; h: number; speed: number; tolerance: number; lob: boolean };

const wallX = (a: Alliance) => (a === 'blue' ? 0 : C.FIELD_LENGTH);
const into = (a: Alliance) => (a === 'blue' ? 1 : -1);
const ampX = (a: Alliance) => (a === 'blue' ? C.AMP_X : C.mirrorX(C.AMP_X));
const AMP_FACE_Y = C.FIELD_WIDTH - 0.18;
const windowH = (dx: number) => C.SPEAKER_OPENING_LOW + (dx / C.SPEAKER_HOOD_DEPTH) * (C.SPEAKER_OPENING_HIGH - C.SPEAKER_OPENING_LOW);

/** Low-arc (or high-arc) launch elevation for distance/rise at speed v; null if out of reach. */
export function solveElevation(dist: number, rise: number, v: number, high = false): number | null {
  const v2 = v * v;
  const disc = v2 * v2 - G * (G * dist * dist + 2 * rise * v2);
  if (disc < 0 || dist < 1e-3) return null;
  return Math.atan((v2 + (high ? 1 : -1) * Math.sqrt(disc)) / (G * dist));
}

/** Launch speed needed to reach (dist, rise) at a fixed elevation; null if impossible. */
function speedForAngle(dist: number, rise: number, angle: number): number | null {
  const c = Math.cos(angle);
  const den = 2 * c * c * (dist * Math.tan(angle) - rise);
  if (den <= 0) return null;
  return Math.sqrt((G * dist * dist) / den);
}

export function canClimbStage(a: Alliance, pose: Pose2d): boolean {
  const legs = stageLegs(a);
  for (let i = 0; i < 3; i++) {
    const p = legs[i];
    const q = legs[(i + 1) % 3];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len2 = dx * dx + dy * dy;
    const t = ((pose.x - p[0]) * dx + (pose.y - p[1]) * dy) / len2;
    if (t < 0.2 || t > 0.8) continue;
    if (Math.abs((pose.x - p[0]) * dy - (pose.y - p[1]) * dx) / Math.sqrt(len2) < 0.35) return true;
  }
  return false;
}

export class CrescendoMechanisms implements MechanismSystem {
  holding: GamePiece | null = null;
  private readonly transfer = new PieceTransfer<GamePiece>();
  intakeDown = 0;
  intakeRunning = false;
  pivot: number;
  pivotTarget: number;
  /** Shooter yaw in the robot frame (turret) or fixed. */
  shooterYaw: number;
  flywheel = 0;
  elevator = 0;
  climb: Climb = 'stowed';
  climbExt = 0;
  lift = 0;
  aimError = 0;
  plan: Plan | null = null;
  shotReady = false;
  readonly assist: DriveAssist = { heading: null, target: null };
  private cooldown = 0;
  private lastPose: Pose2d = { x: 0, y: 0, heading: 0 };
  private alliance: Alliance = 'blue';
  private readonly tmp = new THREE.Vector3();

  constructor(readonly cfg: CrescendoMech) {
    this.pivot = this.pivotTarget = cfg.shooter.minAngle;
    this.shooterYaw = cfg.shooter.yaw;
  }

  get driveLocked() {
    return this.climb !== 'stowed';
  }
  get liftHeight() {
    return this.lift * (this.cfg.climber?.liftHeight ?? 0);
  }
  get speedScale() {
    return 1 - 0.35 * this.elevator;
  }
  get climbLevel() {
    return this.climb === 'hanging' ? 'onstage' : null;
  }

  reset() {
    this.transfer.cancel();
    if (this.holding) this.holding.held = false;
    this.holding = null;
    this.intakeDown = 0;
    this.flywheel = 0;
    this.elevator = 0;
    this.climb = 'stowed';
    this.climbExt = 0;
    this.lift = 0;
    this.assist.heading = null;
    this.assist.target = null;
    this.plan = null;
    this.shotReady = false;
    this.pivot = this.pivotTarget = this.cfg.shooter.minAngle;
    this.shooterYaw = this.cfg.shooter.yaw;
  }

  preload(piece: GamePiece) {
    if (this.holding) return false;
    piece.deactivate();
    piece.held = true;
    this.holding = piece;
    return true;
  }

  /** Shooter tip in field coordinates for a pivot angle and shooter yaw. */
  exitPoint(pose: Pose2d, pivot = this.pivot, yaw = this.shooterYaw) {
    const s = this.cfg.shooter;
    const reach = s.length * Math.cos(pivot);
    const lx = s.pivotX + Math.cos(yaw) * reach;
    const ly = Math.sin(yaw) * reach;
    const c = Math.cos(pose.heading);
    const sn = Math.sin(pose.heading);
    return { x: pose.x + lx * c - ly * sn, y: pose.y + lx * sn + ly * c, h: s.pivotH + s.length * Math.sin(pivot) + 0.25 * this.elevator };
  }

  private planShot(a: Alliance, pose: Pose2d, alt: boolean): Plan | null {
    const s = this.cfg.shooter;
    if (alt) {
      if (!this.cfg.pass) return null;
      // Lob to our wing, in front of the SPEAKER.
      return { kind: 'pass', label: 'PASS', x: wallX(a) + into(a) * 2.4, y: C.SPEAKER_Y + 0.6, h: 0.2, speed: s.exitSpeed, tolerance: 0.12, lob: true };
    }
    const ax = ampX(a);
    if (this.cfg.amp && Math.abs(pose.x - ax) < 0.7 && pose.y > C.FIELD_WIDTH - 1.1) {
      return { kind: 'amp', label: 'AMP', x: ax, y: AMP_FACE_Y + 0.05, h: 0.8, speed: 3.2, tolerance: 0.12, lob: false };
    }
    const tx = wallX(a) + into(a) * (C.SPEAKER_HOOD_DEPTH / 2);
    const dist = Math.hypot(tx - pose.x, C.SPEAKER_Y - pose.y);
    if (dist > s.range) return null;
    return { kind: 'speaker', label: 'SPEAKER', x: tx, y: C.SPEAKER_Y, h: windowH(C.SPEAKER_HOOD_DEPTH / 2) + 0.025, speed: s.exitSpeed, tolerance: 0.035, lob: false };
  }

  private solve(plan: Plan, pose: Pose2d, yaw: number, pivot: number): { elev: number; speed: number } | null {
    const e = this.exitPoint(pose, pivot, yaw);
    const d = Math.hypot(plan.x - e.x, plan.y - e.y);
    if (plan.lob) {
      const ang = clamp(0.85, this.cfg.shooter.minAngle, this.cfg.shooter.maxAngle);
      const v = speedForAngle(d, plan.h - e.h, ang);
      return v === null ? null : { elev: ang, speed: Math.min(v, this.cfg.shooter.exitSpeed) };
    }
    const fixed = this.cfg.shooter.fixedAngle;
    if (fixed !== undefined && plan.kind !== 'amp') {
      const v = speedForAngle(d, plan.h - e.h, fixed);
      return v === null || v > this.cfg.shooter.exitSpeed ? null : { elev: fixed, speed: v };
    }
    const sol = solveElevation(d, plan.h - e.h, plan.speed);
    return sol === null ? null : { elev: sol, speed: plan.speed };
  }

  update(dt: number, input: MechInput, ctx: MechContext): MechEvent[] {
    const ev: MechEvent[] = [];
    const s = this.cfg.shooter;
    const pose = ctx.pose;
    this.lastPose = pose;
    this.alliance = ctx.alliance;
    const enabled = ctx.enabled;
    this.cooldown = Math.max(0, this.cooldown - dt);
    const stored = this.transfer.update(enabled ? dt : 0, pose, ctx.frame, this.cfg.intakeTransfer?.storage ?? { x: 0, y: 0, h: 0.3 });
    if (stored) {
      stored.finishTransfer();
      this.holding = stored;
      ev.push({ type: 'intake' });
    }

    // ---- Climber -------------------------------------------------------------------------
    const c = this.cfg.climber;
    if (input.climb && enabled) {
      if (!c) ev.push({ type: 'climb-fail', label: 'This robot has no climber' });
      else if (this.climb === 'stowed') {
        if (canClimbStage(ctx.alliance, pose)) {
          this.climb = 'extending';
          ev.push({ type: 'climb-start' });
        } else ev.push({ type: 'climb-fail', label: 'Drive under one of your STAGE chains to climb' });
      } else if (this.climb === 'hanging') this.climb = 'lowering';
    }
    if (c) {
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
            ev.push({ type: 'climbed', label: 'Onstage!' });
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
    }

    // ---- Intake ---------------------------------------------------------------------------
    this.intakeRunning = enabled && input.intake && !this.holding && this.climb === 'stowed';
    this.intakeDown = clamp(this.intakeDown + (this.intakeRunning ? dt * 6 : -dt * 4), 0, 1);
    if (this.intakeRunning && !this.transfer.active && this.intakeDown > 0.6) {
      const ic = this.cfg.intake;
      for (const p of ctx.pieces) {
        if (!p.active || p.pinned) continue;
        const f = p.fieldPos();
        if (f.h > ic.maxHeight) continue;
        const r = toRobotFrame(pose, f.x, f.y);
        if (r.x >= ic.xMin && r.x <= ic.xMax && Math.abs(r.y) <= ic.halfWidth) {
          this.transfer.begin(p, pose, ctx.frame, this.cfg.intakeTransfer?.storage ?? { x: 0, y: 0, h: 0.3 }, this.cfg.intakeTransfer?.seconds ?? 0.35);
          break;
        }
      }
    }

    // ---- TRAP (score while hanging) ------------------------------------------------------
    this.elevator = clamp(this.elevator + ((this.climb === 'hanging' && this.cfg.trap && this.holding) || this.plan?.kind === 'amp' ? dt * 2.5 : -dt * 2.5), 0, this.cfg.elevator ? 1 : 0);
    if (this.climb === 'hanging' && input.score && this.holding && this.cooldown <= 0) {
      if (this.cfg.trap) {
        this.holding.held = false;
        this.holding = null;
        this.cooldown = 0.6;
        if (ctx.action('trap')) ev.push({ type: 'trap', label: 'TRAP' });
      } else ev.push({ type: 'fail', label: 'This robot cannot score the TRAP' });
    }

    // ---- Shooter ---------------------------------------------------------------------------
    const wantShot = enabled && (input.score || input.alt) && !!this.holding && this.climb === 'stowed';
    this.assist.heading = null;
    this.shotReady = false;
    this.plan = wantShot ? this.planShot(ctx.alliance, pose, input.alt && !input.score) : null;
    if (wantShot && !this.plan && input.score && this.cooldown <= 0) {
      ev.push({ type: 'fail', label: this.cfg.pass ? 'Out of range: get closer or pass (J)' : 'Out of range: get closer' });
      this.cooldown = 1.2;
    }
    if (this.plan) {
      const plan = this.plan;
      const travel = Math.atan2(plan.y - pose.y, plan.x - pose.x);
      // Aim: turret yaws within its limit; pivot robots turn the whole robot.
      if (s.mount === 'turret') {
        const lim = s.turretLimit ?? Math.PI;
        const want = wrapAngle(travel - pose.heading);
        const rel = wrapAngle(want - s.yaw);
        const target = s.yaw + clamp(rel, -lim, lim);
        const rate = (s.turretRate ?? 6) * dt;
        this.shooterYaw += clamp(wrapAngle(target - this.shooterYaw), -rate, rate);
        if (Math.abs(rel) > lim) this.assist.heading = wrapAngle(travel - s.yaw);
      } else {
        this.assist.heading = wrapAngle(travel - s.yaw);
      }
      // The exit point moves with the pivot, so solve the fixed point with a relaxed iteration
      // (plain iteration oscillates at short range, e.g. the AMP).
      let ang = clamp(this.pivot, s.minAngle, s.maxAngle);
      let sol = this.solve(plan, pose, this.shooterYaw, ang);
      for (let i = 0; i < 8 && sol; i++) {
        ang = clamp(ang + 0.5 * (sol.elev - ang), s.minAngle, s.maxAngle);
        sol = this.solve(plan, pose, this.shooterYaw, ang);
      }
      if (sol) this.pivotTarget = clamp(sol.elev, s.minAngle, s.maxAngle);
      this.aimError = wrapAngle(pose.heading + this.shooterYaw - travel);
      this.flywheel = Math.min(1, this.flywheel + dt / s.spinUpTime);
      this.shotReady =
        !!sol && Math.abs(this.aimError) < plan.tolerance && Math.abs(this.pivot - this.pivotTarget) < 0.02 && this.flywheel >= 1 && (plan.kind !== 'amp' || this.elevator >= (this.cfg.elevator ? 0.95 : 0));
      if (this.shotReady && this.cooldown <= 0) {
        const piece = this.holding!;
        const e = this.exitPoint(pose);
        const fin = this.solve(plan, pose, this.shooterYaw, this.pivot) ?? { elev: this.pivot, speed: plan.speed };
        const dir = Math.atan2(plan.y - e.y, plan.x - e.x);
        const vh = fin.speed * Math.cos(fin.elev);
        const pos = ctx.frame.toWorld(e.x, e.y, e.h, this.tmp).clone();
        piece.held = false;
        piece.launch(pos, new THREE.Vector3(vh * Math.cos(dir), fin.speed * Math.sin(fin.elev), -vh * Math.sin(dir)), 0.35);
        this.holding = null;
        this.cooldown = 0.4;
        ev.push({ type: 'shot', label: plan.label });
      }
    } else {
      this.flywheel = Math.max(0, this.flywheel - dt * 0.8);
      if (!this.holding) this.pivotTarget = s.minAngle;
      if (s.mount === 'turret') {
        const rate = (s.turretRate ?? 6) * dt;
        this.shooterYaw += clamp(wrapAngle(s.yaw - this.shooterYaw), -rate, rate);
      }
    }
    this.pivot += clamp(this.pivotTarget - this.pivot, -s.pivotRate * dt, s.pivotRate * dt);
    return ev;
  }

  animate(model: RobotModel, dt: number) {
    model.spin('intake', this.intakeRunning ? 40 : 0, dt);
    model.spin('indexer', this.intakeRunning || this.shotReady ? 30 : 0, dt);
    model.spin('flywheel', this.flywheel * 300, dt);
    model.setPivot('shooter', this.pivot);
    model.setPivot('turret', wrapAngle(this.shooterYaw - this.cfg.shooter.yaw));
    model.setPivot('intake', 1 - this.intakeDown);
    model.setSlide('climber', this.climbExt);
    model.setSlide('elevator', this.elevator);
    model.showHeld('note', this.holding ? 1 : 0);
  }

  hud(): MechHud {
    const held = this.holding ? [{ label: 'NOTE', color: '#ff7a1a' }] : [];
    let action = 'Intake (Space)';
    if (this.climb !== 'stowed') action = this.climb === 'hanging' ? (this.holding && this.cfg.trap ? 'TRAP (K)' : 'Hanging · L to release') : `Climbing: ${this.climb}`;
    else if (this.plan) action = this.shotReady ? `FIRE · ${this.plan.label}` : `Aiming ${this.plan.label} ${Math.abs((this.aimError * 180) / Math.PI).toFixed(0)}°`;
    else if (this.holding) {
      const p = this.planShot(this.alliance, this.lastPose, false);
      action = p ? `${p.label} ready (K)` : this.cfg.pass ? 'Out of range · J to pass' : 'Out of range';
    }
    return { held, action };
  }
}
