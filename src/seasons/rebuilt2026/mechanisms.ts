import * as THREE from 'three';
import type { GamePiece } from '../../game/GamePiece';
import type { DriveAssist, MechanismSystem, MechContext, MechEvent, MechHud, MechInput } from '../../robot/mechanism';
import { toRobotFrame } from '../../robot/mechanism';
import type { RobotModel } from '../../robot/RobotModel';
import { PieceTransfer } from '../../robot/PieceTransfer';
import { clamp, wrapAngle } from '../../util/math';
import { G } from '../../util/units';
import * as C from './constants';
import { hubCenter } from './rules';

/** Per-robot REBUILT capabilities (robot frame: +x forward). */
export interface RebuiltMech {
  intake: { xMin: number; xMax: number; halfWidth: number; storage?: { x: number; y: number; h: number }; transferSeconds?: number };
  capacity: number;
  /** FUEL swallowed per second while intaking. */
  intakeRate: number;
  shooter: {
    kind?: 'shooter' | 'dumper';
    mount: 'turret' | 'fixed';
    /** Shooter direction in the robot frame (0 = forward). */
    yaw: number;
    /** Exit point: forward offset (m) and height (m). */
    x: number;
    h: number;
    maxSpeed: number;
    /** FUEL per second. */
    rate: number;
    range: number;
    turretRate?: number;
    dumpAngle?: number;
    dumpRate?: number;
  };
  /** Highest TOWER level (0 = none). */
  climb: number;
  /** Seconds per level climbed. */
  climbTime: number;
}

const LIFT = [0, 0.16, 0.66, 1.13];
const ANGLES = [1.15, 1.05, 1.25, 0.95, 1.35];

function speedForAngle(d: number, rise: number, ang: number) {
  const c2 = Math.cos(ang) ** 2;
  const den = 2 * c2 * (d * Math.tan(ang) - rise);
  return den > 0 ? Math.sqrt((G * d * d) / den) : null;
}

export class RebuiltMechanisms implements MechanismSystem {
  hopper: GamePiece[] = [];
  private readonly transfer = new PieceTransfer<GamePiece>();
  turret: number;
  readonly assist: DriveAssist = { heading: null, target: null };
  private intakeAcc = 0;
  private fireAcc = 0;
  private flywheel = 0;
  private intaking = false;
  private dumpAngle = 0;
  private climbTarget = 0;
  private climbLift = 0;
  private climbing = false;
  hanging = 0;
  private failCd = 0;
  private action = '';
  private readonly tmp = new THREE.Vector3();

  constructor(
    readonly cfg: RebuiltMech,
    private readonly standoff: number,
  ) {
    this.turret = cfg.shooter.yaw;
  }

  get driveLocked() {
    return this.climbing || this.hanging > 0;
  }
  get liftHeight() {
    return this.climbLift;
  }
  get speedScale() {
    return 1;
  }
  get climbLevel() {
    return this.hanging > 0 ? `L${this.hanging}` : null;
  }

  reset() {
    this.transfer.cancel();
    for (const p of this.hopper) p.held = false;
    this.hopper = [];
    this.turret = this.cfg.shooter.yaw;
    this.climbing = false;
    this.climbLift = 0;
    this.hanging = 0;
    this.climbTarget = 0;
    this.flywheel = 0;
    this.dumpAngle = 0;
    this.assist.heading = this.assist.target = null;
  }

  preload(piece: GamePiece) {
    if (this.hopper.length >= this.cfg.capacity) return false;
    piece.deactivate();
    piece.held = true;
    this.hopper.push(piece);
    return true;
  }

  update(dt: number, input: MechInput, ctx: MechContext): MechEvent[] {
    const ev: MechEvent[] = [];
    const cfg = this.cfg;
    const a = ctx.alliance;
    const pose = ctx.pose;
    const en = ctx.enabled;
    this.failCd = Math.max(0, this.failCd - dt);
    const fail = (label: string) => {
      this.action = label;
      if (this.failCd <= 0) {
        ev.push({ type: 'fail', label });
        this.failCd = 1.5;
      }
    };
    this.assist.heading = this.assist.target = null;
    this.action = '';
    const stored = this.transfer.update(en ? dt : 0, pose, ctx.frame, cfg.intake.storage ?? { x: 0, y: 0, h: 0.4 });
    if (stored) {
      stored.finishTransfer();
      this.hopper.push(stored);
      if (this.hopper.length % 4 === 1) ev.push({ type: 'intake' });
    }

    // ---- TOWER climb ---------------------------------------------------------------------
    const climbPoint = a === 'blue' ? { x: C.RUNG_X + this.standoff, y: C.TOWER_Y } : { x: C.FIELD_LENGTH - C.RUNG_X - this.standoff, y: C.FIELD_WIDTH - C.TOWER_Y };
    if (input.climb && en) {
      if (this.hanging > 0 || this.climbing) {
        this.climbing = false;
        this.hanging = 0;
        this.climbTarget = 0;
      } else if (!cfg.climb) fail('This robot does not climb');
      else if (Math.hypot(pose.x - climbPoint.x, pose.y - climbPoint.y) > 0.7) fail('Back up to your TOWER rungs to climb');
      else {
        this.climbTarget = Math.min(cfg.climb, clamp(input.level, 1, 3));
        this.climbing = true;
        ev.push({ type: 'climb-start' });
      }
    }
    if (this.climbing || this.hanging > 0 || this.climbLift > 0) {
      const target = this.climbing || this.hanging > 0 ? LIFT[this.climbTarget] : 0;
      const rate = LIFT[3] / (3 * cfg.climbTime);
      this.climbLift += clamp(target - this.climbLift, -rate * dt * 2, rate * dt);
      if (this.climbing && Math.abs(this.climbLift - target) < 1e-3) {
        this.climbing = false;
        this.hanging = this.climbTarget;
        ev.push({ type: 'climbed', label: `TOWER LEVEL ${this.hanging}!` });
      }
      this.action = this.hanging ? `Hanging on LEVEL ${this.hanging} · L to drop` : this.climbing ? `Climbing to LEVEL ${this.climbTarget}…` : 'Lowering…';
      return ev;
    }

    // ---- Intake --------------------------------------------------------------------------
    this.intaking = en && input.intake && this.hopper.length < cfg.capacity;
    if (this.intaking) {
      this.intakeAcc = Math.min(3, this.intakeAcc + cfg.intakeRate * dt);
      const ic = cfg.intake;
      for (const p of ctx.pieces) {
        if (this.intakeAcc < 1 || this.hopper.length >= cfg.capacity || this.transfer.active) break;
        if (!p.active || p.type.id !== 'fuel') continue;
        const f = p.fieldPos();
        if (f.h > 0.3 || Math.abs(f.x - pose.x) > 1 || Math.abs(f.y - pose.y) > 1) continue;
        const r = toRobotFrame(pose, f.x, f.y);
        if (r.x >= ic.xMin && r.x <= ic.xMax && Math.abs(r.y) <= ic.halfWidth) {
          this.transfer.begin(p, pose, ctx.frame, ic.storage ?? { x: 0, y: 0, h: 0.4 }, ic.transferSeconds ?? 0.35);
          this.intakeAcc -= 1;
          break;
        }
      }
      this.action = `Intaking FUEL · ${this.hopper.length}/${cfg.capacity}`;
    } else this.intakeAcc = 0;

    // ---- Shoot / pass ----------------------------------------------------------------------
    const sh = cfg.shooter;
    const dumping = sh.kind === 'dumper';
    const shooting = en && (input.score || (input.alt && !dumping)) && this.hopper.length > 0;
    if (shooting) {
      const pass = input.alt && !input.score && !dumping;
      const hc = hubCenter(a);
      const inZone = a === 'blue' ? pose.x < C.ALLIANCE_ZONE : pose.x > C.FIELD_LENGTH - C.ALLIANCE_ZONE;
      const target = pass ? { x: a === 'blue' ? 2.2 : C.FIELD_LENGTH - 2.2, y: C.CENTER_Y + 1.2, h: 0.3 } : { x: hc.x, y: hc.y, h: C.HUB_OPEN_H + 0.12 };
      const travel = Math.atan2(target.y - pose.y, target.x - pose.x);
      if (!pass && !inZone) fail('Shoot from inside your ALLIANCE ZONE');
      else if (!pass && Math.hypot(target.x - pose.x, target.y - pose.y) > sh.range) fail('Out of range: get closer to your HUB');
      else {
        if (dumping) {
          this.dumpAngle = Math.min(sh.dumpAngle ?? 1.05, this.dumpAngle + (sh.dumpRate ?? 2.5) * dt);
        } else if (sh.mount === 'turret') {
          const want = wrapAngle(travel - pose.heading);
          const r = (sh.turretRate ?? 8) * dt;
          this.turret += clamp(wrapAngle(want - this.turret), -r, r);
        } else this.assist.heading = wrapAngle(travel - sh.yaw);
        const aim = wrapAngle(pose.heading + (dumping ? sh.yaw : this.turret) - travel);
        if (!dumping) this.flywheel = Math.min(1, this.flywheel + dt * 2.5);
        this.action = dumping
          ? this.dumpAngle < (sh.dumpAngle ?? 1.05) ? 'Tilting hopper…' : Math.abs(aim) < 0.06 ? `Dumping FUEL · ${this.hopper.length} left` : 'Aiming dumper…'
          : pass ? 'Passing FUEL…' : Math.abs(aim) < 0.06 ? `Shooting · ${this.hopper.length} left` : 'Aiming at the HUB…';
        if ((dumping ? this.dumpAngle >= (sh.dumpAngle ?? 1.05) && Math.abs(aim) < 0.06 : Math.abs(aim) < 0.06 && this.flywheel >= 1)) {
          this.fireAcc += sh.rate * dt;
          while (this.fireAcc >= 1 && this.hopper.length) {
            this.fireAcc -= 1;
            const piece = this.hopper.pop()!;
            if (dumping) this.dump(piece, ctx, target);
            else this.fire(piece, ctx, target, pass);
            ev.push({ type: 'shot', label: pass ? 'PASS' : 'HUB' });
          }
        }
      }
    } else {
      this.fireAcc = 0;
      this.flywheel = Math.max(0, this.flywheel - dt);
      this.dumpAngle = Math.max(0, this.dumpAngle - (sh.dumpRate ?? 2.5) * dt);
      if (sh.mount === 'turret') this.turret += clamp(wrapAngle(sh.yaw - this.turret), -4 * dt, 4 * dt);
    }

    if (!this.action) this.action = this.hopper.length ? `K: shoot ${this.hopper.length} FUEL into your HUB` : 'Space: intake FUEL';
    return ev;
  }

  private fire(p: GamePiece, ctx: MechContext, target: { x: number; y: number; h: number }, pass: boolean) {
    const pose = ctx.pose;
    const sh = this.cfg.shooter;
    const dir = pose.heading + this.turret;
    const ex = pose.x + Math.cos(dir) * sh.x;
    const ey = pose.y + Math.sin(dir) * sh.x;
    const d = Math.hypot(target.x - ex, target.y - ey);
    const rise = target.h - sh.h;
    let v = 0;
    let ang = 0.8;
    // Pick an arc that clears the HUB's near rim and is descending over the opening.
    const wallDist = Math.max(0.15, d - C.HUB_SIZE * 0.62);
    const clearH = C.HUB_OPEN_H + C.FUEL_R + 0.05;
    for (const cand of pass ? [0.8] : ANGLES) {
      const s = speedForAngle(d, rise, cand);
      if (!s || s > sh.maxSpeed) continue;
      const apex = (s * s * Math.sin(2 * cand)) / (2 * G);
      const t = wallDist / (s * Math.cos(cand));
      const hAtWall = sh.h + s * Math.sin(cand) * t - 0.5 * G * t * t;
      if (pass || (apex < d && hAtWall > clearH)) {
        v = s;
        ang = cand;
        break;
      }
    }
    if (!v) v = sh.maxSpeed;
    const spread = 1 + (Math.random() - 0.5) * 0.03;
    const heading = Math.atan2(target.y - ey, target.x - ex) + (Math.random() - 0.5) * 0.02;
    const vh = v * spread * Math.cos(ang);
    p.held = false;
    p.launch(ctx.frame.toWorld(ex, ey, sh.h, this.tmp).clone(), new THREE.Vector3(vh * Math.cos(heading), v * spread * Math.sin(ang), -vh * Math.sin(heading)), 0.25);
  }

  private dump(p: GamePiece, ctx: MechContext, target: { x: number; y: number; h: number }) {
    const pose = ctx.pose;
    const sh = this.cfg.shooter;
    const dir = pose.heading + sh.yaw;
    const ex = pose.x + Math.cos(dir) * sh.x;
    const ey = pose.y + Math.sin(dir) * sh.x;
    const dist = Math.hypot(target.x - ex, target.y - ey);
    const angle = 0.78;
    const solvedSpeed = speedForAngle(dist, target.h - sh.h, angle);
    const speed = solvedSpeed === null ? sh.maxSpeed : Math.min(solvedSpeed, sh.maxSpeed);
    const heading = dir;
    const horizontal = speed * Math.cos(angle);
    p.held = false;
    p.launch(
      ctx.frame.toWorld(ex, ey, sh.h, this.tmp).clone(),
      new THREE.Vector3(horizontal * Math.cos(heading), speed * Math.sin(angle), -horizontal * Math.sin(heading)),
      0.25,
    );
  }

  animate(model: RobotModel, dt: number) {
    model.spin('intake', this.intaking ? 45 : 0, dt);
    model.spin('flywheel', this.flywheel * 320, dt);
    model.spin('indexer', this.flywheel > 0.5 ? 30 : 0, dt);
    model.setPivot('turret', wrapAngle(this.turret - this.cfg.shooter.yaw));
    model.setPivot('dumper', this.dumpAngle);
    model.setPivot('intake', this.intaking ? 0 : 1);
    model.setSlide('climber', clamp(this.climbLift / 0.7, 0, 1));
    model.showHeld('fuel', Math.ceil((this.hopper.length / this.cfg.capacity) * 24));
  }

  hud(): MechHud {
    return { held: this.hopper.map(() => ({ label: 'FUEL', color: '#ffd21a' })), capacity: this.cfg.capacity, action: this.action };
  }
}
