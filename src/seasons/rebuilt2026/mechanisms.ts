import * as THREE from 'three';
import type { ContactBar, DriveAssist, MechanismSystem, MechContext, MechEvent, MechHud, MechInput } from '../../robot/mechanism';
import { toRobotFrame } from '../../robot/mechanism';
import type { RobotModel } from '../../robot/RobotModel';
import { BowlHopper, type BowlHopperSpec } from '../../robot/mech/bowlHopper';
import { capturePath, rollerAt, rollerGap, touchesRoller, type IntakeBar, type IntakeSpec } from '../../robot/mech/intake';
import { aimTurret, arcPoints, Axis, Polyline } from '../../robot/mech/motion';
import type { PileEnv } from '../../robot/mech/pile';
import { carried, Feeder, Hopper, type Carried, type HopperSpec, type PieceStore, type Transit } from '../../robot/mech/storage';
import type { Pose2d } from '../types';
import { clamp, wrapAngle } from '../../util/math';
import { G } from '../../util/units';
import * as C from './constants';

/** The velocity a ball has at arc length s of a path: along the path there, at the intake's speed (m/s). */
function travelVelocity(path: Polyline, s: number, speed: number): THREE.Vector3 {
  const v = path.at(s, new THREE.Vector3()).sub(path.at(Math.max(0, s - 0.02), new THREE.Vector3()));
  return v.lengthSq() < 1e-12 ? v.set(0, 0, 0) : v.normalize().multiplyScalar(speed);
}

/**
 * How far (m) a FUEL may start on top of a heap ball: a capture waits while a heap ball is closer than the ball
 * spacing less this. A deeper overlap would shove that ball a whole spacing in one step.
 */
const CAPTURE_OVERLAP = 0.03;
/** Pile mode: a ball on its way in stops while a heap ball still overlaps it by more than this after the heap was pushed (m). */
const JAM_OVERLAP = 0.015;
/** How long the intake queue must be held back before the hopper counts as full (s). */
const JAM_TIME = 0.3;
/** How far foam FUEL may be squeezed together (m of overlap) before a retracting intake stops against it. */
const MAX_SQUEEZE = 0.035;
/** The same while an intake pushes FUEL into the feeder without jamming it, and how long the feeder may starve before it backs off (s). */
const JOG_SQUEEZE = 0.018;
const JOG_TIME = 0.08;
/** Speed a reversed intake roller rolls FUEL back out of its mouth (m/s). */
const MOUTH_EJECT = 0.8;
/** A full intake runs its FUEL back out at this fraction of its intake speed. */
const REVERSE = 0.5;
import { hubCenter } from './rules';

/*
 * REBUILT mechanisms built from the shared mechanism components (src/robot/mech). Every FUEL
 * stays a real object: it is taken only when it touches a deployed intake roller, rides the
 * intake path into the hopper, flows to the feeder, travels the feeder lanes to the shooter and
 * leaves from the shooter's exit as a physics body (so shots can miss, bounce off the rim, ...).
 * Robot frame: x forward, y up, z right.
 */

/** Launch-angle range of an adjustable hood (rad above horizontal), or a static hood. */
export type HoodSpec = { min: number; max: number; rate: number; stow?: number } | { fixed: number };

/** Wide drum ("dumper") shooter without a turret: the robot turns to aim. */
export interface DrumShooter {
  kind: 'drum';
  /** Firing direction in the robot frame: 0 = out the front (+x), π = out the back. */
  yaw: number;
  /** Drum axis (x, y), radius. Balls wrap over the drum under the hood. */
  drum: [number, number];
  drumR: number;
  /** Ball path (robot x, y; lane z added) from the hopper feed point up to the drum; a function where it moves with a mechanism (a pivoting floor). */
  feedIn: [number, number][] | ((values: Record<string, number>) => [number, number][]);
  /** How far the feeder and hood rollers squeeze the ball onto the drum (m). */
  squeeze?: number;
  /** Firing-plane angle where the ball meets the drum and starts to wrap (default 1.25π). */
  wrapFrom?: number;
}

/** Single-stream shooter on a turret. */
export interface TurretShooter {
  kind: 'turret';
  /** Turret axis (x, z), home yaw (robot frame, 0 = forward), travel limits about home, speed. */
  turret: { x: number; z: number; home: number; min: number; max: number; rate: number };
  /** Shooter wheel center from the turret axis: distance along the turret yaw, height. */
  wheel: [number, number];
  wheelR: number;
  /** Ball path (robot x, y, z) from the hopper feed point to the bottom of the turret column. */
  feedIn: [number, number, number][];
  /** Height where the ball reaches the top of the turret column. */
  columnTop: number;
  /**
   * Dye rotor that lifts the FUEL itself (instead of feedIn + columnTop): ball path from the scoop's
   * mouth up through the tower, turning with the rotor (rotor frame x, y, z), then up the turret's
   * neck, turning with the turret (distance along its yaw, y).
   */
  rotorFeed?: { scoop: [number, number, number][]; neck: [number, number][] };
  /** How far the hood squeezes the ball onto the wheel (m). */
  squeeze?: number;
}

export interface ShooterBase {
  hood: HoodSpec;
  /** Highest point of the hood (m above the carpet) at a hood angle: a raised hood makes the robot taller. */
  hoodTop?: (angle: number) => number;
  /** Preferred hood angle at a distance (m) to the HUB, for hoods with a narrow range (default map: steep up close, flatter far away). */
  hoodMap?: (d: number) => number;
  /** Ball exit speed limit (m/s), flywheel spin-up time (s), max shooting distance (m). */
  maxSpeed: number;
  spinUp: number;
  range: number;
}

export type ShooterSpec = (DrumShooter | TurretShooter) & ShooterBase;

/** Per-robot REBUILT mechanisms (all geometry in the robot frame, meters/radians). */
export interface RebuiltMech {
  intakes: IntakeSpec[];
  hopper: HopperSpec | BowlHopperSpec;
  /**
   * Balls side by side through the feeder, lateral spacing, total feed rate (balls/s); balls staged
   * per lane while not firing (default 1) and how far short of the exit the first one waits (m; 'drum': just before
   * it touches the drum, wherever the hood is).
   */
  feeder: { lanes: number; laneSpacing: number; bps: number; stage?: number; stageBack?: number | 'drum' };
  /** Absent while a robot is being rebuilt subsystem by subsystem (e.g. drivetrain + intake only). */
  shooter?: ShooterSpec;
  /**
   * Dye rotor / spindexer spin (rad/s) idle and while feeding, its acceleration (rad/s², default 12),
   * and how far out the hopper's front must be for the rotor to turn (deploy fraction).
   */
  rotor?: { idle: number; feed: number; accel?: number; open?: number };
  /** Hopper expansion released by the first intake deploy and latched (seconds to deploy). */
  expand?: number;
  /**
   * Intake retracts while shooting to push the last FUEL into the shooter (and lifts a linked floor).
   * 'jog': only as the FUEL makes room, and back out a little whenever nothing reaches the feeder, so a full heap
   * is not jammed against it.
   */
  retractToShoot?: boolean | 'jog';
  /** The intake rollers also run while shooting, to push FUEL off them into the hopper. */
  intakeFeeds?: boolean;
  /** Highest TOWER level (0 = no climber) and seconds per level. */
  climb: number;
  climbTime: number;
}

const LIFT = [0, 0.16, 0.66, 1.13];

function speedForAngle(d: number, rise: number, ang: number) {
  const den = 2 * Math.cos(ang) ** 2 * (d * Math.tan(ang) - rise);
  return den > 0 ? Math.sqrt((G * d * d) / den) : null;
}

interface Aim {
  /** Muzzle direction (field heading), launch angle, muzzle speed. */
  yaw: number;
  elev: number;
  speed: number;
}

export class RebuiltMechanisms implements MechanismSystem {
  readonly assist: DriveAssist = { heading: null, target: null };
  readonly hopper: PieceStore;
  /** The same hopper when it is a dye-rotor bowl whose scoop lifts the FUEL (4414). */
  private readonly bowl: BowlHopper | null;
  readonly feeder: Feeder;
  /** Intake deploy fractions (0 stowed … 1 deployed). */
  readonly deploy: Axis[];
  /** Drop-down rollers (0 stowed … 1 down), for intakes that have one. */
  readonly drops: (Axis | null)[];
  readonly turret: Axis | null;
  readonly hood: Axis | null;
  /** Flywheel surface speed as ball exit speed (m/s). */
  readonly flywheel: Axis;
  readonly expandAxis: Axis;
  /** Static (non-adjustable) hoods that raise into a shooting position (0 down … 1 up). */
  readonly hoodUp = new Axis(0, 1, 4, 30, 0);
  /** FUEL riding the intake rollers into the robot. */
  readonly transits: Transit[] = [];
  /**
   * Diagnostics for tests: distance from ball center to roller axis at each capture, longest per-step move of a carried
   * ball, and steps an intake spent stalled against a squeezed heap.
   */
  readonly stats = { captures: 0, maxCaptureGap: 0, maxStep: 0, shots: 0, exitErr: 0, stalls: 0 };
  private readonly holdT: number[];
  private latched: boolean[];
  private activeIntake = 0;
  private rotorAngle = 0;
  private rotorSpeed = 0;
  /** Field velocity at the previous step (the physical pile feels the robot's acceleration). */
  private prevV?: { x: number; y: number; omega: number };
  private feeding = false;
  /** The dye rotor is loading the feeder while the shooter gets ready. */
  private loading = false;
  private intaking = false;
  /** Intake rollers turning. */
  private rollers = false;
  private evCd = 0;
  private shotCd = 0;
  private failCd = 0;
  private action = '';
  private climbTarget = 0;
  private climbLift = 0;
  private climbing = false;
  hanging = 0;
  private passing = false;
  /** Pile mode: how long the intake queue has been held back by a heap that cannot make room (s). */
  private jamT = 0;
  /** How long the running feeder has got nothing from a hopper that has FUEL (s). */
  private starveT = 0;
  private readonly values: Record<string, number> = {};
  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();

  constructor(
    readonly cfg: RebuiltMech,
    private readonly standoff: number,
    /** Robot stowed height: FUEL heaped above it (in a net) makes the robot taller. */
    private readonly height = Infinity,
  ) {
    this.bowl = 'bowl' in cfg.hopper ? new BowlHopper(cfg.hopper, C.FUEL_R) : null;
    this.hopper = this.bowl ?? new Hopper(cfg.hopper as HopperSpec, C.FUEL_R);
    const gap = 2 * C.FUEL_R + 0.01;
    this.feeder = new Feeder(cfg.feeder.lanes, gap, cfg.feeder.lanes ? (cfg.feeder.bps / cfg.feeder.lanes) * gap : 0, cfg.feeder.stageBack === 'drum' ? () => this.drumWrap() + 0.01 : cfg.feeder.stageBack ?? 0.09);
    this.deploy = cfg.intakes.map((s) => new Axis(0, 1, 1 / s.deployTime, 6 / s.deployTime));
    this.drops = cfg.intakes.map((s) => (s.drop ? new Axis(0, 1, 1 / s.drop.time, 12 / s.drop.time) : null));
    this.holdT = cfg.intakes.map(() => 0);
    this.latched = cfg.intakes.map(() => false);
    const sh = cfg.shooter;
    this.turret = sh?.kind === 'turret' ? new Axis(sh.turret.home + sh.turret.min, sh.turret.home + sh.turret.max, sh.turret.rate, sh.turret.rate * 6, sh.turret.home) : null;
    this.hood = !sh || 'fixed' in sh.hood ? null : new Axis(sh.hood.min, sh.hood.max, sh.hood.rate, sh.hood.rate * 8, sh.hood.stow ?? sh.hood.min);
    this.flywheel = sh ? new Axis(0, sh.maxSpeed, sh.maxSpeed / sh.spinUp, (sh.maxSpeed / sh.spinUp) * 4, 0) : new Axis(0, 1, 1);
    this.expandAxis = new Axis(0, 1, 1 / (cfg.expand ?? 1), 8 / (cfg.expand ?? 1), cfg.expand ? 0 : 1);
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
  /** Top of the highest FUEL in the hopper (robot frame), 0 when empty. */
  get heapTop() {
    let top = 0;
    for (const c of this.hopper.items) top = Math.max(top, c.pos.y + C.FUEL_R);
    return top;
  }
  /** Highest point of the adjustable hood right now (m above the carpet); 0 without one. */
  get hoodTop() {
    const sh = this.cfg.shooter;
    return sh?.hoodTop && this.hood ? sh.hoodTop(this.hood.pos) : 0;
  }
  /** How far the robot grows above its stowed height: heaped FUEL, or a hood raised for a shot. */
  get extraHeight() {
    return Math.max(0, Math.max(this.heapTop + 0.01, this.hoodTop) - this.height);
  }
  /** Deployed intake rollers push FUEL physically (and take it on contact while running). */
  readonly contacts: ContactBar[] = [];
  private readonly barMap = new Map<string, ContactBar>();
  private updateContacts() {
    this.cfg.intakes.forEach((spec, i) => {
      // The deployed roller, pushing at the FUEL's equator so a ball is shoved along rather than
      // pressed into the carpet; or the intake's own bars (spec.bars, deployed positions).
      // Active once the intake is (nearly) all the way out, or the drop-down arm is down.
      const [rx, ry] = rollerAt(spec, 1);
      const bars: IntakeBar[] = spec.bars ? spec.bars(1) : [{ at: [rx, Math.min(ry, C.FUEL_R)], r: spec.rollerR }];
      bars.forEach((b, k) => {
        const key = `${i}:${k}`;
        let c = this.barMap.get(key);
        if (!c) {
          c = { x: spec.side * b.at[0], y: b.at[1], z: 0, halfLength: b.half ?? spec.width / 2 - b.r, r: b.r, on: false };
          this.barMap.set(key, c);
          this.contacts.push(c);
        }
        c.on = (b.drop ? this.drops[i]!.pos > 0.97 : this.deploy[i].pos > 0.92) && this.climbLift < 0.01;
      });
      // An intake with its own bars also gets a stop at its front edge: switched on while the roller is not taking
      // FUEL (stopped, or the hopper is full), so loose FUEL is pushed ahead of the intake instead of sliding under
      // the roller in between the side plates. It holds a ball on the carpet just ahead of the plates (or just
      // touching the roller, if that is further out).
      if (spec.bars) {
        const key = `${i}:stop`;
        let c = this.barMap.get(key);
        if (!c) {
          const r = C.FUEL_R;
          const rb = spec.rollerR;
          const reach = spec.rollerR + r;
          const dy = ry - r;
          const dx = Math.abs(dy) < reach ? Math.sqrt(reach * reach - dy * dy) : 0;
          const hold = Math.max(dx, (spec.front ?? 0) + r); // ball center ahead of the roller axis
          c = { x: spec.side * (rx + hold - r - rb), y: r, z: 0, halfLength: spec.width / 2 - rb, r: rb, on: false };
          this.barMap.set(key, c);
          this.contacts.push(c);
          this.stops[i] = c;
        }
      }
    });
  }
  /**
   * Push loose FUEL out of an intake's mouth (behind its stop, ahead of its bars) forward at MOUTH_EJECT; true if any
   * was there.
   */
  private clearMouth(spec: IntakeSpec, st: ContactBar, ctx: MechContext) {
    const pose = ctx.pose;
    const bars = spec.bars!(1);
    const back = Math.min(...bars.map((b) => b.at[0] - b.r)) - C.FUEL_R;
    const front = spec.side * st.x + st.r + C.FUEL_R;
    const c = Math.cos(pose.heading);
    const s = Math.sin(pose.heading);
    let any = false;
    for (const p of ctx.pieces) {
      if (!p.active || p.pinned || p.carried || p.type.id !== 'fuel') continue;
      const f = p.fieldPos();
      if (Math.abs(f.x - pose.x) > 1.3 || Math.abs(f.y - pose.y) > 1.3 || f.h > 0.4) continue;
      const r = toRobotFrame(pose, f.x, f.y);
      const xi = spec.side * r.x;
      if (xi < back || xi > front || Math.abs(r.y) > spec.width / 2) continue;
      any = true;
      // Forward (out of the intake) in the field frame, as a world velocity, on top of the robot's own motion.
      const fwd = spec.side * MOUTH_EJECT;
      const a = ctx.frame.toWorld(f.x, f.y, 0);
      const b = ctx.frame.toWorld(f.x + c * fwd + ctx.velocity.x, f.y + s * fwd + ctx.velocity.y, 0);
      const v = p.body.linvel();
      p.body.setLinvel({ x: b.x - a.x, y: v.y, z: b.z - a.z }, true);
    }
    return any;
  }

  /** A FUEL rolled back out of the mouth: it leaves the robot at the roller, rolling forward. */
  private spit(t: Transit, spec: IntakeSpec, ctx: MechContext) {
    const E = this.toField(ctx.pose, t.c.pos);
    const c = Math.cos(ctx.pose.heading);
    const s = Math.sin(ctx.pose.heading);
    const fwd = spec.side * MOUTH_EJECT;
    const p = t.c.piece;
    p.held = false;
    p.launch(ctx.frame.toWorld(E.x, E.y, E.h, this.tmp2).clone(), new THREE.Vector3(c * fwd + ctx.velocity.x, 0, -(s * fwd + ctx.velocity.y)), 0.1);
  }

  /** Where intake i settles once it is brought in (deploy fraction): stowed, or held part-way out by the FUEL aboard. */
  restAt(i: number) {
    return this.cfg.intakes[i].rest?.(this.stored) ?? 0;
  }

  /** The roller stops (see updateContacts), per intake. */
  private readonly stops: ContactBar[] = [];
  /** FUEL inside the robot (intake path + hopper + feeder). */
  get stored() {
    return this.transits.length + this.hopper.count + this.feeder.items.length;
  }
  /** FUEL the robot can hold: hopper slots plus one staged ball per feeder lane. */
  get capacity() {
    // A physical pile has no set number: it holds what fits (the intake stops taking FUEL when the heap is jammed).
    if (this.hopper.pile) return Infinity;
    return Math.min(this.cfg.hopper.capacity, this.hopper.capacity + this.cfg.feeder.lanes);
  }
  /** Pile mode: the heap cannot make room for the next ball from the intake. */
  get jammed() {
    return this.jamT > JAM_TIME;
  }
  get hoodAngle() {
    const h = this.cfg.shooter?.hood;
    return this.hood ? this.hood.pos : h && 'fixed' in h ? h.fixed : 0;
  }
  get shooterYaw() {
    const sh = this.cfg.shooter;
    return this.turret ? this.turret.pos : sh?.kind === 'drum' ? sh.yaw : 0;
  }

  /**
   * Whether a carried ball can sit at p (robot frame) without touching another ball on its way in: the intake queue
   * and the feeder. The heap never blocks it (a ball meeting the heap pushes it aside, and joins once above the
   * floor), and the lattice never blocks, so the other robots keep their behaviour.
   */
  private roomAt(p: THREE.Vector3, self?: Carried) {
    if (!this.hopper.pile) return true;
    return this.hopper.pile.apart(p, this.queue(), self);
  }

  /** Whether a FUEL may start its path at p: no heap ball is closer than the ball spacing less CAPTURE_OVERLAP (pile mode). */
  private startClear(p: THREE.Vector3) {
    const pile = this.hopper.pile;
    return !pile || pile.apart(p, this.hopper.items, undefined, CAPTURE_OVERLAP);
  }

  private *queue(): Generator<Carried> {
    for (const t of this.transits) yield t.c;
    for (const t of this.feeder.items) yield t.c;
  }

  private *all(): Generator<Carried> {
    for (const t of this.transits) yield t.c;
    for (const c of this.hopper.items) yield c;
    for (const t of this.feeder.items) yield t.c;
  }

  reset() {
    for (const c of this.all()) {
      c.piece.held = false;
      c.piece.deactivate();
    }
    this.transits.length = 0;
    this.hopper.clear();
    this.feeder.clear();
    this.deploy.forEach((a) => a.reset(0));
    this.drops.forEach((a) => a?.reset(0));
    this.holdT.fill(0);
    this.latched = this.cfg.intakes.map(() => false);
    if (this.turret) this.turret.reset((this.cfg.shooter as TurretShooter).turret.home);
    const h = this.cfg.shooter?.hood;
    if (this.hood && h && !('fixed' in h)) this.hood.reset(h.stow ?? h.min);
    this.flywheel.reset(0);
    this.hoodUp.reset(0);
    this.expandAxis.reset(this.cfg.expand ? 0 : 1);
    this.rotorAngle = this.rotorSpeed = 0;
    this.prevV = undefined;
    this.starveT = 0;
    this.climbing = false;
    this.climbLift = 0;
    this.hanging = 0;
    this.climbTarget = 0;
    this.assist.heading = this.assist.target = null;
    this.feeding = this.loading = this.intaking = this.rollers = false;
    this.updateLayout();
  }

  preload(piece: import('../../game/GamePiece').GamePiece) {
    if (this.stored >= this.capacity || this.hopper.full) return false;
    piece.carry();
    this.updateLayout();
    const c = carried(piece, this.hopper.spawnPoint(this.hopper.count));
    return this.hopper.settle(c, this.values);
  }

  private updateLayout() {
    this.cfg.intakes.forEach((_, i) => (this.values[`intake${i}`] = this.deploy[i].pos));
    this.values.expand = this.expandAxis.pos;
    // A floor linked to the intake rises as the intake stows (254's "trash compactor").
    this.values.lift = 1 - (this.deploy[0]?.pos ?? 0);
    this.hopper.layout(this.values, this.rotorAngle);
  }

  /** Robot-frame point → field point (h above the carpet). */
  private toField(pose: Pose2d, p: THREE.Vector3) {
    const c = Math.cos(pose.heading);
    const s = Math.sin(pose.heading);
    const lx = p.x;
    const ly = -p.z;
    return { x: pose.x + lx * c - ly * s, y: pose.y + lx * s + ly * c, h: p.y + this.climbLift };
  }

  // ---- Shooter geometry -----------------------------------------------------------------------

  /** Robot-frame ball exit point (lane center) for the current turret yaw and hood angle. */
  exitPoint(lane = -1, out = new THREE.Vector3()) {
    const pts = this.shooterArc(lane < 0 ? (this.cfg.feeder.lanes - 1) / 2 : lane);
    return out.copy(pts[pts.length - 1]);
  }

  private laneZ(lane: number) {
    return (lane - (this.cfg.feeder.lanes - 1) / 2) * this.cfg.feeder.laneSpacing;
  }

  /** Length of the ball's path round the drum at the current hood angle. */
  private drumWrap() {
    return new Polyline(this.shooterArc(0)).length;
  }

  /** Ball path around the drum / shooter wheel, from its entry to the exit. */
  private shooterArc(lane: number): THREE.Vector3[] {
    const sh = this.cfg.shooter!;
    const elev = this.hoodAngle;
    const rr = (sh.kind === 'drum' ? sh.drumR : sh.wheelR) + C.FUEL_R;
    const squeeze = sh.squeeze ?? 0;
    let cx: number, cy: number, cz: number, ux: number, uz: number;
    if (sh.kind === 'drum') {
      [cx, cy] = sh.drum;
      cz = this.laneZ(lane);
      ux = Math.cos(sh.yaw);
      uz = -Math.sin(sh.yaw);
    } else {
      const yaw = this.turret!.pos;
      ux = Math.cos(yaw);
      uz = -Math.sin(yaw);
      cx = sh.turret.x + ux * sh.wheel[0];
      cy = sh.wheel[1];
      cz = sh.turret.z + uz * sh.wheel[0];
    }
    // The ball wraps clockwise over the wheel (in the firing plane) and leaves tangent to it.
    const a1 = Math.PI / 2 + elev;
    const a0 = sh.kind === 'drum' ? sh.wrapFrom ?? Math.PI * 1.25 : Math.PI * 1.25;
    return arcPoints(0, cy, 0, rr, a0, a1, 6).map((p, i, all) => {
      // Under a squeezing hood the ball is pressed onto the wheel (in over the first third of the arc).
      const k = 1 - (squeeze / rr) * Math.min(1, (3 * i) / (all.length - 1));
      const u = p.x * k;
      return new THREE.Vector3(cx + ux * u, cy + (p.y - cy) * k, cz + uz * u);
    });
  }

  /** Ball path from the hopper to the shooter's exit for the current rotor, turret and hood positions. */
  feedPath(start: THREE.Vector3, lane: number): Polyline {
    const sh = this.cfg.shooter!;
    const pts = [start];
    if (sh.kind === 'drum') {
      const z = this.laneZ(lane);
      for (const [x, y] of typeof sh.feedIn === 'function' ? sh.feedIn(this.values) : sh.feedIn) pts.push(new THREE.Vector3(x, y, z));
    } else if (sh.rotorFeed) {
      const { x, z } = sh.turret;
      const c = Math.cos(this.rotorAngle);
      const s = Math.sin(this.rotorAngle);
      // The scoop's mouth turns with the rotor, and so does the ball in it.
      pts.length = 0;
      for (const [px, py, pz] of sh.rotorFeed.scoop) pts.push(new THREE.Vector3(x + px * c - pz * s, py, z + px * s + pz * c));
      const yaw = this.turret!.pos;
      for (const [u, py] of sh.rotorFeed.neck) pts.push(new THREE.Vector3(x + Math.cos(yaw) * u, py, z - Math.sin(yaw) * u));
    } else {
      for (const [x, y, z] of sh.feedIn) pts.push(new THREE.Vector3(x, y, z));
      pts.push(new THREE.Vector3(sh.turret.x, sh.columnTop, sh.turret.z));
    }
    pts.push(...this.shooterArc(lane));
    return new Polyline(pts);
  }

  /** Launch solution for the current exit point toward the target, compensating robot motion. */
  private solve(ctx: MechContext, tgt: { x: number; y: number; h: number }, pass: boolean): Aim | null {
    const sh = this.cfg.shooter!;
    const E = this.toField(ctx.pose, this.exitPoint(-1, this.tmp));
    const dx = tgt.x - E.x;
    const dy = tgt.y - E.y;
    const d = Math.hypot(dx, dy);
    const rise = tgt.h - E.h;
    const dirx = dx / d;
    const diry = dy / d;
    // Shoot-on-the-move: compensate the robot's translation. (Its own rotation is not fed back
    // into the aim — that would fight the heading controller; the launch still inherits it.)
    const vx = ctx.velocity.x;
    const vy = ctx.velocity.y;
    const fixed = 'fixed' in sh.hood ? sh.hood.fixed : null;
    const range = 'fixed' in sh.hood ? null : sh.hood;
    // Adjustable hoods track distance continuously (steep up close, flatter far away), like the
    // teams' distance → hood-angle maps; fall back to nearby angles if the preferred one can't clear.
    let cands: number[];
    if (fixed !== null) cands = [fixed];
    else {
      const pref = clamp(pass ? 0.8 : sh.hoodMap ? sh.hoodMap(d) : 1.38 - (d - 1.2) * 0.085, range!.min, range!.max);
      cands = [pref];
      for (let k = 1; k <= 8; k++) cands.push(pref - k * 0.045, pref + k * 0.045);
      cands = cands.filter((a) => a >= range!.min - 1e-6 && a <= range!.max + 1e-6);
    }
    let best: Aim | null = null;
    for (const ang of cands) {
      const s = speedForAngle(d, rise, ang);
      if (!s) continue;
      if (!pass) {
        // Clear the near rim and come down into the opening.
        const vh = s * Math.cos(ang);
        const t = Math.max(0.05, d - C.HUB_OPEN_R) / vh;
        const hRim = E.h + s * Math.sin(ang) * t - 0.5 * G * t * t;
        const apexX = (s * s * Math.sin(2 * ang)) / (2 * G);
        if (hRim < C.HUB_OPEN_H + C.FUEL_R + 0.03 || apexX > d - 0.1) continue;
      }
      // Muzzle velocity = required ground velocity − robot velocity.
      const mx = s * Math.cos(ang) * dirx - vx;
      const my = s * Math.cos(ang) * diry - vy;
      const mz = s * Math.sin(ang);
      const mh = Math.hypot(mx, my);
      const aim = { yaw: Math.atan2(my, mx), elev: Math.atan2(mz, mh), speed: Math.hypot(mh, mz) };
      if (aim.speed > sh.maxSpeed) continue;
      if (range && (aim.elev < range.min - 0.01 || aim.elev > range.max + 0.01)) continue;
      if (fixed !== null && Math.abs(aim.elev - fixed) > 0.035) {
        best = best ?? { ...aim, elev: fixed };
        continue;
      }
      return aim;
    }
    return best;
  }

  private launch(t: Transit, path: Polyline, ctx: MechContext) {
    const local = path.pts[path.pts.length - 1];
    const E = this.toField(ctx.pose, local);
    const yawField = ctx.pose.heading + this.shooterYaw + (Math.random() - 0.5) * 0.012;
    const elev = this.hoodAngle + (Math.random() - 0.5) * 0.01;
    const speed = this.flywheel.pos * (1 + (Math.random() - 0.5) * 0.024);
    const rx = E.x - ctx.pose.x;
    const ry = E.y - ctx.pose.y;
    const vx = speed * Math.cos(elev) * Math.cos(yawField) + ctx.velocity.x - ctx.velocity.omega * ry;
    const vy = speed * Math.cos(elev) * Math.sin(yawField) + ctx.velocity.y + ctx.velocity.omega * rx;
    const vz = speed * Math.sin(elev);
    const p = t.c.piece;
    p.held = false;
    p.launch(ctx.frame.toWorld(E.x, E.y, E.h, this.tmp2).clone(), new THREE.Vector3(vx, vz, -vy), 0.3);
    this.stats.shots++;
  }

  // ---- Step -------------------------------------------------------------------------------------

  /** What the hopper feels this step: the robot's acceleration and turn, from the change in its field velocity. */
  private pileEnv(dt: number, ctx: MechContext): PileEnv {
    const v = ctx.velocity;
    const c = Math.cos(ctx.pose.heading);
    const s = Math.sin(ctx.pose.heading);
    const p = this.prevV;
    let ax = 0;
    let az = 0;
    let alpha = 0;
    if (p && dt > 0) {
      const fx = clamp((v.x - p.x) / dt, -30, 30);
      const fy = clamp((v.y - p.y) / dt, -30, 30);
      ax = fx * c + fy * s; // forward
      az = fx * s - fy * c; // right (z = −left)
      alpha = clamp((v.omega - p.omega) / dt, -60, 60);
    }
    this.prevV = { x: v.x, y: v.y, omega: v.omega };
    return { values: this.values, rotorW: this.rotorSpeed, belt: this.feeding || this.intaking ? 1 : this.stored ? 0.3 : 0, ax, az, omega: v.omega, alpha };
  }

  update(dt: number, input: MechInput, ctx: MechContext): MechEvent[] {
    const ev: MechEvent[] = [];
    const cfg = this.cfg;
    const a = ctx.alliance;
    const pose = ctx.pose;
    const en = ctx.enabled;
    this.failCd = Math.max(0, this.failCd - dt);
    this.evCd = Math.max(0, this.evCd - dt);
    this.shotCd = Math.max(0, this.shotCd - dt);
    const fail = (label: string) => {
      this.action = label;
      if (this.failCd <= 0) {
        ev.push({ type: 'fail', label });
        this.failCd = 1.5;
      }
    };
    this.assist.heading = this.assist.target = null;
    this.action = '';
    for (const c of this.all()) c.prev.copy(c.pos);

    // ---- TOWER climb ---------------------------------------------------------------------
    const climbPoint = a === 'blue' ? { x: C.RUNG_X + this.standoff, y: C.TOWER_Y } : { x: C.FIELD_LENGTH - C.RUNG_X - this.standoff, y: C.FIELD_WIDTH - C.TOWER_Y };
    if (input.climb && en) {
      if (this.hanging > 0 || this.climbing) {
        this.climbing = false;
        this.hanging = 0;
        this.climbTarget = 0;
      } else if (!cfg.climb) fail('This robot has no climber');
      else if (Math.hypot(pose.x - climbPoint.x, pose.y - climbPoint.y) > 0.7) fail('Back up to your TOWER rungs to climb');
      else {
        this.climbTarget = Math.min(cfg.climb, clamp(input.level, 1, 3));
        this.climbing = true;
        ev.push({ type: 'climb-start' });
      }
    }
    const climbBusy = this.climbing || this.hanging > 0 || this.climbLift > 0;
    if (climbBusy) {
      const target = this.climbing || this.hanging > 0 ? LIFT[this.climbTarget] : 0;
      const rate = LIFT[3] / (3 * cfg.climbTime);
      this.climbLift += clamp(target - this.climbLift, -rate * dt * 2, rate * dt);
      if (this.climbing && Math.abs(this.climbLift - target) < 1e-3) {
        this.climbing = false;
        this.hanging = this.climbTarget;
        ev.push({ type: 'climbed', label: `TOWER LEVEL ${this.hanging}!` });
      }
      this.action = this.hanging ? `Hanging on LEVEL ${this.hanging} · L to drop` : this.climbing ? `Climbing to LEVEL ${this.climbTarget}…` : 'Lowering…';
    }

    // ---- Intakes: deploy, contact, capture ------------------------------------------------
    const wantIntake = en && input.intake && !climbBusy;
    if (cfg.intakes.length > 1) {
      // Dual intakes: run the one facing the direction of travel.
      const c = Math.cos(pose.heading);
      const s = Math.sin(pose.heading);
      const vfwd = ctx.velocity.x * c + ctx.velocity.y * s;
      if (Math.abs(vfwd) > 0.25) this.activeIntake = cfg.intakes.findIndex((sp) => sp.side === (vfwd > 0 ? 1 : -1));
      if (this.activeIntake < 0) this.activeIntake = 0;
    }
    const wantShoot = en && (input.score || input.alt) && this.stored > 0 && !climbBusy;
    cfg.intakes.forEach((spec, i) => {
      const ax = this.deploy[i];
      const mine = i === this.activeIntake;
      if (spec.latch && en && !climbBusy) this.latched[i] = true;
      if (spec.stayOut && wantIntake && mine) this.latched[i] = true;
      if (wantIntake && mine) this.holdT[i] = spec.holdTime ?? 0.35;
      else this.holdT[i] = Math.max(0, this.holdT[i] - dt);
      // The driver's stow input brings a stay-out intake in (a match-latched one stays down).
      if (input.stow && !spec.latch && !(wantIntake && mine)) {
        this.latched[i] = false;
        this.holdT[i] = 0;
      }
      let want = this.latched[i] || this.holdT[i] > 0 ? 1 : 0;
      if (cfg.retractToShoot && wantShoot && !wantIntake && !spec.latch) want = cfg.retractToShoot === 'jog' && this.starveT > JOG_TIME ? 1 : 0;
      want = Math.max(want, this.restAt(i));
      const drop = this.drops[i];
      if (drop) {
        if (en) drop.set(1);
        drop.step(dt);
        if (drop.pos < spec.drop!.clear) want = 0;
      }
      if (climbBusy) want = 0;
      // A stay-out intake slides back against the loose FUEL: once the heap is squeezed as far as foam goes, it
      // stops where it is (it cannot crush the FUEL); it comes in as the hopper empties.
      if (want < ax.pos && this.hopper.pile && !spec.latch && this.hopper.pile.squeeze(this.hopper.items) > (cfg.retractToShoot === 'jog' && wantShoot ? JOG_SQUEEZE : MAX_SQUEEZE)) {
        ax.reset(ax.pos); // stalls against the FUEL
        this.stats.stalls++;
        return;
      }
      ax.set(want);
      ax.step(dt);
    });
    this.updateContacts();
    if (cfg.expand && this.deploy.some((d) => d.pos > 0.3)) this.expandAxis.set(1);
    this.expandAxis.step(dt);
    this.intaking = wantIntake;
    const room = this.capacity - this.stored;
    cfg.intakes.forEach((spec, i) => {
      const st = this.stops[i];
      if (!st) return;
      const out = this.deploy[i].pos > 0.92 && this.climbLift < 0.01;
      const taking = wantIntake && i === this.activeIntake && room > 0 && !this.jammed;
      // FUEL left in the mouth (between the scoop bars and the stop) when the roller stops taking it is rolled back
      // out (the roller runs outward, as a team reverses a full intake); the stop closes once the mouth is clear.
      const inMouth = out && !taking ? this.clearMouth(spec, st, ctx) : false;
      st.on = out && !taking && !inMouth;
    });
    if (wantIntake && room > 0 && !this.jammed) {
      const spec = cfg.intakes[this.activeIntake];
      const u = this.deploy[this.activeIntake].pos;
      if (u > 0.88) {
        let taken = 0;
        for (const p of ctx.pieces) {
          if (taken >= room) break;
          if (!p.active || p.pinned || p.type.id !== 'fuel') continue;
          const f = p.fieldPos();
          if (Math.abs(f.x - pose.x) > 1.3 || Math.abs(f.y - pose.y) > 1.3 || f.h > 0.9) continue;
          const r = toRobotFrame(pose, f.x, f.y);
          const local = this.tmp.set(r.x, f.h - this.climbLift, -r.y);
          if (!touchesRoller(spec, u, local, C.FUEL_R)) continue;
          // The queue ahead must have room, and no heap ball may sit right at the roller's start: otherwise the FUEL waits a moment.
          if (!this.roomAt(local) || !this.startClear(local)) continue;
          // Record how far the ball was from the roller surface when taken (it must be touching).
          this.stats.maxCaptureGap = Math.max(this.stats.maxCaptureGap, rollerGap(spec, u, local, C.FUEL_R));
          this.stats.captures++;
          const pts = capturePath(spec, u, local, C.FUEL_R);
          p.carry();
          const c = carried(p, local);
          this.transits.push({ c, s: 0, lane: 0, start: local.clone(), path: new Polyline(pts) });
          taken++;
        }
        if (taken && this.evCd <= 0) {
          ev.push({ type: 'intake' });
          this.evCd = 0.25;
        }
      }
    }

    // Balls riding the intake rollers into the hopper. A FUEL that touches the running intake is carried along its path and
    // joins the loose FUEL once it is inside the hopper and above its floor (the path passes under the floor's front edge
    // first). It joins from where it is, and the heap carries it on for that step, so it moves one step's worth. Nothing is
    // placed inside a surface, so nothing jumps. The queue ahead makes a ball wait; a full hopper holds it at the mouth.
    // Front-most first.
    this.transits.sort((a, b) => a.path!.length - a.s - (b.path!.length - b.s));
    let held = false;
    let heapSqueeze = -1;
    // Full (the heap has held the queue back): the intake runs outward and the FUEL on its path rolls back out of
    // the mouth onto the carpet (nothing stays stuck in the intake). It tries again once the queue has cleared.
    if (this.hopper.pile && this.jammed) {
      held = this.transits.length > 0;
      const spec = cfg.intakes[this.activeIntake] ?? cfg.intakes[0];
      for (let i = 0; i < this.transits.length; i++) {
        const t = this.transits[i];
        t.s = Math.max(0, t.s - spec.speed * REVERSE * dt);
        t.path!.at(t.s, t.c.pos);
        if (t.s > 0) continue;
        this.spit(t, spec, ctx);
        this.transits.splice(i, 1);
        i--;
      }
    }
    for (let i = 0; i < this.transits.length && !(this.hopper.pile && this.jammed); i++) {
      const t = this.transits[i];
      const spec = cfg.intakes[this.activeIntake] ?? cfg.intakes[0];
      const pile = this.hopper.pile;
      // The heap is pushed aside by the incoming ball (it is an obstacle in the pile step). Where the heap cannot
      // move out of its way (jammed against the walls and net), the ball stops: the hopper is physically full.
      const atHeap = pile && (t.s >= t.path!.length || this.hopper.joinable(t.c.pos, this.values));
      // ...and while the heap is already squeezed as far as foam goes, nothing more joins it.
      if (atHeap && heapSqueeze < 0) heapSqueeze = pile!.squeeze(this.hopper.items);
      if (atHeap && (heapSqueeze > MAX_SQUEEZE || !pile!.apart(t.c.pos, this.hopper.items, undefined, JAM_OVERLAP))) {
        held = true;
        continue;
      }
      if (atHeap) {
        if (this.hopper.enter(t.c, t.c.pos, this.values, travelVelocity(t.path!, t.s, spec.speed))) {
          this.transits.splice(i, 1);
          i--;
          continue;
        }
      }
      const next = Math.min(t.s + spec.speed * dt, t.path!.length);
      t.path!.at(next, this.tmp2);
      if (!this.roomAt(this.tmp2, t.c)) continue; // another ball is in the way for a moment: wait a step
      if (pile && this.hopper.full && this.hopper.joinable(this.tmp2, this.values)) continue; // full: hold it at the mouth
      t.s = next;
      t.c.pos.copy(this.tmp2);
      // Lattice: into the hopper at the path's end (a full lattice holds the ball here).
      if (!pile && t.s >= t.path!.length && this.hopper.enter(t.c, t.c.pos, this.values, travelVelocity(t.path!, t.s, spec.speed))) {
        this.transits.splice(i, 1);
        i--;
      }
    }

    this.jamT = held ? Math.min(2 * JAM_TIME, this.jamT + dt) : Math.max(0, this.jamT - dt);

    // ---- Shooter ------------------------------------------------------------------------
    this.passing = wantShoot && input.alt && !input.score;
    const sh = cfg.shooter;
    let ready = false;
    let aimed = false;
    if (!sh) {
      if (en && (input.score || input.alt) && !climbBusy) fail('No shooter on this build yet');
    } else if (wantShoot) {
      const hc = hubCenter(a);
      const inZone = a === 'blue' ? pose.x < C.ALLIANCE_ZONE : pose.x > C.FIELD_LENGTH - C.ALLIANCE_ZONE;
      const tgt = this.passing ? { x: a === 'blue' ? 2.2 : C.FIELD_LENGTH - 2.2, y: a === 'blue' ? C.CENTER_Y + 1.2 : C.CENTER_Y - 1.2, h: 0.3 } : { x: hc.x, y: hc.y, h: C.HUB_OPEN_H + 0.12 };
      const dist = Math.hypot(tgt.x - pose.x, tgt.y - pose.y);
      if (!this.passing && !inZone) fail('Shoot from inside your ALLIANCE ZONE');
      else if (!this.passing && dist > sh.range) fail('Out of range: get closer to your HUB');
      else {
        const aim = this.solve(ctx, tgt, this.passing);
        const bearing = Math.atan2(tgt.y - pose.y, tgt.x - pose.x);
        if (!aim) {
          // Point the shooter roughly at the target while the solution is out of reach.
          if (this.turret) aimTurret(this.turret, wrapAngle(bearing - pose.heading));
          else if (sh.kind === 'drum') this.assist.heading = wrapAngle(bearing - sh.yaw);
          fail(this.passing ? 'Pass out of reach' : 'No shot from here: move closer or farther');
        } else {
          aimed = true;
          let yawErr: number;
          if (this.turret) {
            const reach = aimTurret(this.turret, wrapAngle(aim.yaw - pose.heading));
            if (!reach) this.assist.heading = wrapAngle(aim.yaw - (sh as TurretShooter).turret.home);
            yawErr = wrapAngle(pose.heading + this.turret.pos - aim.yaw);
          } else {
            const yaw = (sh as DrumShooter).yaw;
            this.assist.heading = wrapAngle(aim.yaw - yaw);
            yawErr = wrapAngle(pose.heading + yaw - aim.yaw);
          }
          if (this.hood) this.hood.set(aim.elev);
          this.flywheel.set(aim.speed);
          const tol = this.passing ? 0.08 : Math.max(0.02, Math.atan2(C.HUB_OPEN_R * 0.45, dist));
          const hoodOk = !this.hood || this.hood.near(0.012);
          const fixedOk = 'fixed' in sh.hood ? Math.abs(aim.elev - sh.hood.fixed) < 1e-6 && this.hoodUp.pos > 0.98 : true;
          ready = Math.abs(yawErr) < tol && hoodOk && Math.abs(this.flywheel.pos - aim.speed) < aim.speed * 0.025 && fixedOk;
          if ('fixed' in sh.hood && !fixedOk) this.action = 'Fixed hood: stop to shoot';
          else this.action = ready ? (this.passing ? 'Passing FUEL…' : `Shooting · ${this.stored} left`) : this.passing ? 'Lining up the pass…' : 'Aiming at the HUB…';
        }
      }
    } else {
      this.flywheel.set(0);
      if (this.turret) this.turret.set((sh as TurretShooter).turret.home);
      const h = sh.hood;
      if (this.hood && !('fixed' in h)) this.hood.set(h.stow ?? h.min);
    }
    this.hoodUp.set(wantShoot ? 1 : 0);
    this.hoodUp.step(dt);
    this.turret?.step(dt);
    this.hood?.step(dt);
    this.flywheel.step(dt);
    this.feeding = ready;
    const stage = cfg.feeder.stage ?? 1;
    // A dye rotor with a scoop only lifts FUEL while it turns forward: load the feeder once there is a shot to take.
    this.loading = !!this.bowl && aimed && !ready && this.feeder.inLane(0) < stage;
    this.rollers = this.intaking || (!!cfg.intakeFeeds && this.feeding && this.stored > 0) || (!!this.bowl && this.stored > 0 && (this.feeding || this.deploy[0].vel < -0.01));

    // ---- Hopper → feeder lanes → shooter exit ----------------------------------------------
    this.updateLayout();
    if (this.bowl) this.bowl.rolling = this.rollers;
    // (The bowl's rotor holds the balls in the feeder clear of the heap.)
    const outside = this.bowl ? this.transits : [...this.transits, ...this.feeder.items];
    this.hopper.step(dt, this.pileEnv(dt, ctx), outside.map((t) => t.c.pos));
    this.starveT = this.feeding && this.hopper.count ? this.starveT + dt : 0;
    for (let lane = 0; lane < cfg.feeder.lanes; lane++) {
      if (!this.hopper.count) break;
      // Feed continuously while firing; otherwise stage a ball (or more) per lane. (A physical pile gives
      // up a ball only when one is at its inlet.)
      if (this.feeder.laneFree(lane) && (ready || this.feeder.inLane(lane) < stage)) {
        const b = this.hopper.take(this.laneZ(lane));
        if (b) {
          this.feeder.add(b, lane);
          this.starveT = 0;
        }
      }
    }
    if (sh) this.feeder.step(
      dt,
      ready,
      (start, lane) => this.feedPath(start, lane),
      (t, path) => {
        this.launch(t, path, ctx);
        if (this.shotCd <= 0) {
          ev.push({ type: 'shot', label: this.passing ? 'PASS' : 'HUB' });
          this.shotCd = 0.12;
        }
      },
    );

    // Dye rotor / spindexer
    if (cfg.rotor) {
      const free = this.deploy[0].pos >= (cfg.rotor.open ?? 0);
      const want = !free ? 0 : this.feeding || this.loading ? cfg.rotor.feed : this.stored ? cfg.rotor.idle : 0;
      const step = (cfg.rotor.accel ?? 12) * dt;
      this.rotorSpeed += clamp(want - this.rotorSpeed, -step, step);
      this.rotorAngle += this.rotorSpeed * dt;
    }

    // Track the largest per-step move of a carried ball (continuity check for tests).
    for (const c of this.all()) this.stats.maxStep = Math.max(this.stats.maxStep, c.pos.distanceTo(c.prev));

    if (!this.action) {
      if (!this.capacity) this.action = this.intaking ? 'Intake out · rollers running (no hopper on this build yet)' : 'Space: run the intake';
      else if (this.intaking) this.action = this.stored >= this.capacity || this.jammed ? `Hopper full · ${this.stored}` : Number.isFinite(this.capacity) ? `Intaking FUEL · ${this.stored}/${this.capacity}` : `Intaking FUEL · ${this.stored}`;
      else this.action = this.stored ? `K: shoot ${this.stored} FUEL into your HUB` : 'Space: intake FUEL';
    }
    return ev;
  }

  animate(model: RobotModel, dt: number, alpha = 1) {
    const cfg = this.cfg;
    cfg.intakes.forEach((_, i) => model.drive(`intake${i}`, this.deploy[i].pos));
    this.drops.forEach((d, i) => d && model.drive(`drop${i}`, d.pos));
    model.drive('expand', this.expandAxis.pos);
    model.drive('lift', this.values.lift ?? 0);
    const h = cfg.shooter?.hood;
    if (this.turret) model.drive('turret', this.turret.pos);
    if (h && !('fixed' in h)) model.drive('hood', (this.hoodAngle - h.min) / (h.max - h.min));
    else if (h) model.drive('hoodUp', this.hoodUp.pos);
    model.drive('rotor', this.rotorAngle);
    model.drive('heap', this.heapTop);
    model.spin('intake', this.rollers ? 70 : 0, dt);
    model.spin('floor', this.feeding || this.intaking ? 26 : this.stored ? 3 : 0, dt);
    model.spin('feeder', this.feeding || this.loading ? 34 : 0, dt);
    model.spin('flywheel', this.flywheel.pos * 30, dt);
    model.spin('drum', this.flywheel.pos * 22, dt);
    model.spin('hoodRoller', -this.flywheel.pos * 30, dt);
    model.setSlide('climber', clamp(this.climbLift / 0.7, 0, 1));
    // Carried FUEL follows the robot: robot-frame positions → world through the model's transform.
    model.root.updateMatrixWorld(true);
    const m = model.root.matrixWorld;
    for (const c of this.all()) {
      this.tmp.lerpVectors(c.prev, c.pos, alpha).applyMatrix4(m);
      c.piece.setCarryPosition(this.tmp);
    }
  }

  hud(): MechHud {
    const n = this.stored;
    return { held: Array.from({ length: n }, () => ({ label: 'FUEL', color: '#ffd21a' })), capacity: this.capacity, action: this.action };
  }
}

