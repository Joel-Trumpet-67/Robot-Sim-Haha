import * as THREE from 'three';
import type { GamePiece } from '../../game/GamePiece';
import type { DriveAssist, MechanismSystem, MechContext, MechEvent, MechHud, MechInput } from '../../robot/mechanism';
import { toRobotFrame } from '../../robot/mechanism';
import type { RobotModel } from '../../robot/RobotModel';
import { PieceTransfer } from '../../robot/PieceTransfer';
import type { Pose2d } from '../types';
import { clamp, wrapAngle } from '../../util/math';
import { G } from '../../util/units';
import * as C from './constants';
import { bargeSide, cages, faceFrame, nearestFace, processor, scoringPose, slot } from './geometry';

/** Per-robot REEFSCAPE capabilities (robot frame: +x forward). */
export interface ReefMech {
  /** Front capture box for CORAL/ALGAE. */
  intake: { xMin: number; xMax: number; halfWidth: number };
  /** Seconds for an over-bumper intake to deploy or retract; zero for fixed intakes. */
  intakeDeploySeconds?: number;
  intakeTransfer?: { storage: { x: number; y: number; h: number }; seconds: number };
  coralGround: boolean;
  algaeGround: boolean;
  algaeReef: boolean;
  /** CORAL levels this robot can score (1–4). */
  levels: number[];
  processor: boolean;
  net: boolean;
  /** End-effector height range and travel speed. */
  elevator: { stow: number; max: number; speed: number };
  climb: 'deep' | 'shallow' | null;
  climbTime: number;
  /** Seconds to seat a CORAL once aligned. */
  placeTime: number;
}

/** End-effector height needed per CORAL level and per REEF ALGAE level. */
const LEVEL_H: Record<number, number> = { 1: 0.55, 2: 0.86, 3: 1.26, 4: 1.86 };
const ALGAE_H: Record<number, number> = { 2: 0.98, 3: 1.38 };
const Y_UP = new THREE.Vector3(0, 1, 0);

type ClimbState = 'none' | 'extending' | 'lifting' | 'hanging' | 'lowering';

export class ReefscapeMechanisms implements MechanismSystem {
  coral: GamePiece | null = null;
  algae: GamePiece | null = null;
  private readonly transfer = new PieceTransfer<GamePiece>();
  private readonly placement = new PieceTransfer<GamePiece>();
  private pendingPlacement: { key: string; level: number; pos: { x: number; y: number; h: number }; rotation: THREE.Quaternion } | null = null;
  mode: 'coral' | 'algae' = 'coral';
  elev: number;
  private elevTarget: number;
  readonly assist: DriveAssist = { heading: null, target: null };
  climbState: ClimbState = 'none';
  private climbExt = 0;
  private lift = 0;
  private cageDeep = true;
  private intakeRunning = false;
  private intakeDeploy = 0;
  private placeT = 0;
  private failCd = 0;
  private level = 4;
  private action = '';

  constructor(
    readonly cfg: ReefMech,
    /** Robot center to bumper face distance (+ a small gap) when touching a structure. */
    private readonly standoff: number,
    /** Swerve can translate while holding heading; tank drives to the point, then turns. */
    private readonly holonomic = true,
  ) {
    this.elev = this.elevTarget = cfg.elevator.stow;
  }

  get driveLocked() {
    return this.climbState !== 'none';
  }
  get liftHeight() {
    return this.lift * (this.cageDeep ? 0.32 : 0.26);
  }
  get speedScale() {
    const e = this.cfg.elevator;
    return 1 - 0.55 * clamp((this.elev - e.stow) / (e.max - e.stow), 0, 1);
  }
  get climbLevel() {
    return this.climbState === 'hanging' ? (this.cageDeep ? 'deep' : 'shallow') : null;
  }

  reset() {
    this.transfer.cancel();
    this.placement.cancel();
    this.pendingPlacement = null;
    for (const p of [this.coral, this.algae]) if (p) p.held = false;
    this.coral = this.algae = null;
    this.mode = 'coral';
    this.elev = this.elevTarget = this.cfg.elevator.stow;
    this.climbState = 'none';
    this.climbExt = this.lift = 0;
    this.intakeDeploy = 0;
    this.assist.heading = this.assist.target = null;
    this.placeT = 0;
  }

  preload(piece: GamePiece) {
    if (this.coral || piece.type.id !== 'coral') return false;
    piece.deactivate();
    piece.held = true;
    this.coral = piece;
    return true;
  }

  private beginHold(p: GamePiece, ctx: MechContext) {
    this.transfer.begin(p, ctx.pose, ctx.frame, this.cfg.intakeTransfer?.storage ?? { x: 0, y: 0, h: 0.3 }, this.cfg.intakeTransfer?.seconds ?? 0.35);
  }

  /** Align with a pose: drive assist + returns true when within tolerance. */
  private align(pose: Pose2d, target: Pose2d, tol = 0.045) {
    const dist = Math.hypot(target.x - pose.x, target.y - pose.y);
    const herr = Math.abs(wrapAngle(target.heading - pose.heading));
    if (this.holonomic) {
      this.assist.target = { x: target.x, y: target.y };
      this.assist.heading = target.heading;
      return dist < tol && herr < 0.06;
    }
    // Tank: drive to the point first, then turn in place onto the scoring heading.
    if (dist > tol + 0.02) this.assist.target = { x: target.x, y: target.y };
    else this.assist.heading = target.heading;
    return dist < tol + 0.03 && herr < 0.08;
  }

  private release(p: GamePiece, ctx: MechContext, fwd: number, h: number, vFwd: number, vUp: number) {
    const pose = ctx.pose;
    const c = Math.cos(pose.heading);
    const s = Math.sin(pose.heading);
    p.held = false;
    p.launch(ctx.frame.toWorld(pose.x + c * fwd, pose.y + s * fwd, h), new THREE.Vector3(c * vFwd + ctx.velocity.x, vUp, -(s * vFwd + ctx.velocity.y)), 0.3);
  }

  update(dt: number, input: MechInput, ctx: MechContext): MechEvent[] {
    const ev: MechEvent[] = [];
    const cfg = this.cfg;
    const a = ctx.alliance;
    const pose = ctx.pose;
    const en = ctx.enabled;
    this.level = input.level;
    this.failCd = Math.max(0, this.failCd - dt);
    const fail = (label: string) => {
      this.action = label;
      if (this.failCd <= 0) {
        ev.push({ type: 'fail', label });
        this.failCd = 1.5;
      }
    };
    this.assist.heading = this.assist.target = null;
    this.elevTarget = cfg.elevator.stow;
    this.action = '';
    const stored = this.transfer.update(ctx.enabled ? dt : 0, pose, ctx.frame, cfg.intakeTransfer?.storage ?? { x: 0, y: 0, h: 0.3 });
    if (stored) {
      stored.finishTransfer();
      if (stored.type.id === 'coral') this.coral = stored;
      else this.algae = stored;
      ev.push({ type: 'intake', label: stored.type.id.toUpperCase() });
    }
    const pending = this.pendingPlacement;
    const placed = this.placement.update(ctx.enabled ? dt : 0, pose, ctx.frame, pending?.pos ?? { x: 0, y: 0, h: 0 });
    const placementCompleted = placed !== null;
    if (placed && pending) {
      const pos = ctx.frame.toWorld(pending.pos.x, pending.pos.y, pending.pos.h);
      if (ctx.action('place', { key: pending.key, level: pending.level })) {
        placed.pin(pos, pending.rotation, `coral:${pending.key}`);
        ev.push({ type: 'place', label: `L${pending.level}` });
      } else {
        placed.release();
        fail(`CORAL placement at L${pending.level} was blocked`);
      }
      this.pendingPlacement = null;
    }

    if (input.cycle) {
      this.mode = this.mode === 'coral' ? 'algae' : 'coral';
      ev.push({ type: 'mode', label: `${this.mode.toUpperCase()} mode` });
    }
    this.intakeRunning = en && input.intake && this.climbState === 'none';
    const deploySeconds = cfg.intakeDeploySeconds ?? 0;
    const deployStep = dt <= 0 ? 0 : deploySeconds > 0 ? dt / deploySeconds : 1;
    this.intakeDeploy = clamp(this.intakeDeploy + (this.intakeRunning ? deployStep : -deployStep), 0, 1);

    // ---- Climb (BARGE CAGES) ---------------------------------------------------------------
    if (input.climb && en) {
      if (this.climbState === 'none') {
        if (!cfg.climb) fail('This robot does not climb, so PARK in the BARGE ZONE');
        else {
          const want = cfg.climb === 'deep';
          const cage = cages(a).filter((c) => c.deep === want).find((c) => Math.hypot(c.x - pose.x, c.y - pose.y) < 0.75);
          if (cage) {
            this.cageDeep = cage.deep;
            this.climbState = 'extending';
            ev.push({ type: 'climb-start' });
          } else fail(`Drive under one of your ${want ? 'DEEP' : 'SHALLOW'} CAGES to climb`);
        }
      } else if (this.climbState === 'hanging') this.climbState = 'lowering';
    }
    if (this.climbState !== 'none') {
      if (this.climbState === 'extending') {
        this.climbExt = Math.min(1, this.climbExt + dt / 0.5);
        if (this.climbExt >= 1) this.climbState = 'lifting';
      } else if (this.climbState === 'lifting') {
        this.lift = Math.min(1, this.lift + dt / cfg.climbTime);
        if (this.lift >= 1) {
          this.climbState = 'hanging';
          ev.push({ type: 'climbed', label: this.cageDeep ? 'DEEP CAGE!' : 'SHALLOW CAGE!' });
        }
      } else if (this.climbState === 'lowering') {
        this.lift = Math.max(0, this.lift - dt / cfg.climbTime);
        this.climbExt = this.lift;
        if (this.lift <= 0) this.climbState = 'none';
      }
      this.action = this.climbState === 'hanging' ? 'Hanging · L to release' : 'Climbing…';
      this.stepElevator(dt);
      return ev;
    }

    // ---- Intake -------------------------------------------------------------------------
    if (this.intakeRunning) {
      const ic = cfg.intake;
      if (this.intakeDeploy >= 1 && this.mode === 'coral' && !this.coral && !this.transfer.active) {
        this.action = 'Intaking CORAL…';
        for (const p of ctx.pieces) {
          if (!p.active || p.pinned || p.type.id !== 'coral') continue;
          const f = p.fieldPos();
          const r = toRobotFrame(pose, f.x, f.y);
          const ground = f.h < 0.3;
          if ((ground && !cfg.coralGround) || f.h > 1.4) continue;
          if (r.x >= ic.xMin && r.x <= ic.xMax + 0.1 && Math.abs(r.y) <= ic.halfWidth + 0.05) {
            this.beginHold(p, ctx);
            break;
          }
        }
      } else if (this.intakeDeploy >= 1 && this.mode === 'algae' && !this.algae && !this.transfer.active) {
        this.action = 'Intaking ALGAE…';
        let got = false;
        if (cfg.algaeGround) {
          for (const p of ctx.pieces) {
            if (!p.active || p.pinned || p.type.id !== 'algae') continue;
            const f = p.fieldPos();
            const r = toRobotFrame(pose, f.x, f.y);
            if (f.h < 0.6 && r.x >= ic.xMin && r.x <= ic.xMax + 0.25 && Math.abs(r.y) <= ic.halfWidth + 0.1) {
              this.beginHold(p, ctx);
              got = true;
              break;
            }
          }
        }
        if (!got && cfg.algaeReef) {
          const nf = nearestFace(a, pose.x, pose.y);
          if (nf.dist < 2.4) {
            const piece = ctx.pieces.find((p) => p.pinned && p.active && p.tag?.startsWith(`ralgae:${a}:${nf.face}:`));
            if (piece) {
              const lvl = Number(piece.tag!.split(':')[3]);
              this.elevTarget = ALGAE_H[lvl];
              this.action = 'Removing ALGAE from the REEF…';
              if (this.align(pose, scoringPose(a, nf.face, 0, this.standoff)) && Math.abs(this.elev - this.elevTarget) < 0.03) {
                piece.release();
                this.beginHold(piece, ctx);
              }
            } else this.action = 'No ALGAE on this REEF face';
          }
        }
      }
    }

    // ---- Score ---------------------------------------------------------------------------
    if (this.pendingPlacement) {
      this.elevTarget = LEVEL_H[this.pendingPlacement.level];
      this.action = `Placing CORAL L${this.pendingPlacement.level}…`;
    } else if (input.score && en && !placementCompleted) this.score(ev, ctx, input.level, fail, dt);
    else if (!input.score) this.placeT = 0;

    // ---- Eject (alt) ---------------------------------------------------------------------
    if (input.alt && en && !this.pendingPlacement) {
      const p = this.mode === 'coral' ? this.coral : this.algae;
      if (p) {
        this.release(p, ctx, this.standoff, p.type.id === 'coral' ? 0.35 : 0.3, 1.4, 0.3);
        if (p === this.coral) this.coral = null;
        else this.algae = null;
        ev.push({ type: 'eject', label: 'Eject' });
      }
    }

    if (!this.action) {
      if (this.mode === 'coral') this.action = this.coral ? `K: score CORAL L${input.level} on your REEF` : 'Space: intake CORAL (station' + (cfg.coralGround ? ' or ground)' : ')');
      else this.action = this.algae ? `K: ${cfg.net ? 'NET or ' : ''}PROCESSOR` : 'Space: take ALGAE from the REEF' + (cfg.algaeGround ? ' or ground' : '');
    }
    this.stepElevator(dt);
    return ev;
  }

  private stepElevator(dt: number) {
    const e = this.cfg.elevator;
    this.elev += clamp(this.elevTarget - this.elev, -e.speed * dt, e.speed * dt);
  }

  private score(ev: MechEvent[], ctx: MechContext, level: number, fail: (s: string) => void, dt: number) {
    const cfg = this.cfg;
    const a = ctx.alliance;
    const pose = ctx.pose;
    if (this.mode === 'coral') {
      if (!this.coral) return fail('No CORAL: intake one first (Space)');
      const nf = nearestFace(a, pose.x, pose.y);
      if (nf.dist > 2.6) return fail('Drive to your REEF to score CORAL');
      if (!cfg.levels.includes(level)) return fail(`This robot can't reach L${level}`);
      const face = nf.face;
      const blocking = ctx.pieces.some((p) => p.pinned && p.active && p.tag === `ralgae:${a}:${face}:${level}`);
      if (blocking) return fail(`ALGAE is blocking L${level} here: remove it (ALGAE mode, Space)`);
      let target: ReturnType<typeof slot> | null = null;
      let side = 0;
      if (level === 1) {
        for (let i = 0; i < 8 && !target; i++) {
          const s = slot(a, face, i, 1);
          if (ctx.action('canPlace', { key: s.key, level })) target = s;
        }
      } else {
        const f = faceFrame(a, face);
        const t = (pose.x - f.c.x) * f.tx + (pose.y - f.c.y) * f.ty;
        for (const sd of t >= 0 ? [1, -1] : [-1, 1]) {
          const s = slot(a, face, sd, level);
          if (ctx.action('canPlace', { key: s.key, level })) {
            target = s;
            side = sd;
            break;
          }
        }
      }
      if (!target) return fail(`L${level} is full on this face`);
      this.elevTarget = LEVEL_H[level];
      const aligned = this.align(pose, scoringPose(a, face, side, this.standoff));
      const ready = aligned && Math.abs(this.elev - this.elevTarget) < 0.03;
      this.action = ready ? `Scoring L${level}…` : `Aligning L${level}${Math.abs(this.elev - this.elevTarget) > 0.05 ? ' · elevator ↑' : ''}`;
      if (!ready) {
        this.placeT = 0;
        return;
      }
      this.placeT += dt;
      if (this.placeT < cfg.placeTime) return;
      const axis = new THREE.Vector3(target.axis.x, target.axis.h, -target.axis.y).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(Y_UP, axis);
      const piece = this.coral;
      const startFwd = this.standoff - 0.18;
      const start = {
        x: pose.x + Math.cos(pose.heading) * startFwd,
        y: pose.y + Math.sin(pose.heading) * startFwd,
        h: this.elev,
      };
      if (
        this.placement.begin(
          piece,
          pose,
          ctx.frame,
          target.pos,
          0.4,
          { targetSpace: 'field', start },
        )
      ) {
        this.pendingPlacement = { key: target.key, level, pos: target.pos, rotation: q };
        this.coral = null;
      }
      this.placeT = 0;
      return;
    }
    // ALGAE
    if (!this.algae) return fail('No ALGAE: take one from the REEF (ALGAE mode, Space)');
    const pr = processor(a);
    const dProc = Math.hypot(pose.x - pr.x, pose.y - pr.y);
    const s = bargeSide(a);
    const netHalf = a === 'blue' ? pose.y > C.CENTER_Y : pose.y < C.CENTER_Y;
    const fromBarge = (pose.x - C.CENTER_X) * s; // distance on our side
    if (cfg.processor && dProc < 2.2) {
      const heading = pr.ny > 0 ? -Math.PI / 2 : Math.PI / 2;
      const target = { x: pr.x, y: pr.y + pr.ny * (this.standoff + 0.05), heading };
      this.action = 'Lining up with the PROCESSOR…';
      if (this.align(ctx.pose, target, 0.06)) {
        this.release(this.algae, ctx, this.standoff - 0.15, C.ALGAE_R + 0.03, 2.6, 0);
        this.algae = null;
        ev.push({ type: 'shot', label: 'PROCESSOR' });
      }
      return;
    }
    if (cfg.net && netHalf && fromBarge > 0.4 && fromBarge < 3.0) {
      this.assist.heading = s > 0 ? Math.PI : 0;
      this.elevTarget = cfg.elevator.max;
      const herr = Math.abs(wrapAngle(this.assist.heading - pose.heading));
      this.action = 'NET shot: spinning up…';
      if (herr < 0.05 && Math.abs(this.elev - cfg.elevator.max) < 0.04) {
        // Lob from the end effector over our near NET rail (the BARGE top) so the ALGAE drops
        // into the middle of the NET: a parabola through two points (rail, NET center).
        const fwd = this.standoff - 0.12;
        const ex = pose.x + Math.cos(pose.heading) * fwd;
        const d2 = Math.abs(C.CENTER_X - ex);
        const d1 = d2 - C.BARGE_DEPTH / 2;
        if (d1 < 0.12) return fail('Too close to the BARGE: back up');
        const h0 = this.elev;
        const y1 = C.BARGE_TOP + C.ALGAE_R + 0.12 - h0;
        const y2 = C.NET_LOW + C.ALGAE_R + 0.15 - h0;
        const k = (y2 - (d2 * y1) / d1) / (d2 * (d1 - d2));
        if (!(k > 0)) return fail('Too close to the BARGE: back up');
        const ang = Math.atan((y1 + k * d1 * d1) / d1);
        const v = Math.sqrt(G / (2 * k * Math.cos(ang) ** 2));
        this.release(this.algae, ctx, fwd, this.elev, v * Math.cos(ang), v * Math.sin(ang));
        this.algae = null;
        ev.push({ type: 'shot', label: 'NET' });
      }
      return;
    }
    fail(cfg.net ? 'Score ALGAE in your PROCESSOR or from your side of the BARGE (NET)' : 'Score ALGAE in your PROCESSOR');
  }

  animate(model: RobotModel, dt: number) {
    const e = this.cfg.elevator;
    const t = clamp((this.elev - e.stow) / (e.max - e.stow), 0, 1);
    model.setSlide('elevator', t);
    model.setPivot('arm', t);
    model.setPivot('intake', 1 - this.intakeDeploy);
    model.spin('intake', this.intakeRunning ? 40 : 0, dt);
    model.spin('effector', this.intakeRunning || this.placeT > 0 ? 30 : 0, dt);
    model.setSlide('climber', this.climbExt);
    model.showHeld('coral', this.coral ? 1 : 0);
    model.showHeld('algae', this.algae ? 1 : 0);
  }

  hud(): MechHud {
    const held = [];
    if (this.coral || this.pendingPlacement) held.push({ label: 'CORAL', color: '#f3efe2' });
    if (this.algae) held.push({ label: 'ALGAE', color: '#2fd18f' });
    return { held, mode: this.mode.toUpperCase(), action: this.action, level: this.level };
  }
}

