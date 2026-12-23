import * as THREE from 'three';
import { FixedStep } from '../core/FixedStep';
import type { DriverInput } from '../core/Input';
import type { DriveMode, SimSettings } from '../core/Settings';
import { FieldBuilder } from '../field/FieldBuilder';
import { createWorld, PHYSICS_DT, type RAPIER } from '../physics/Physics';
import type { Renderer } from '../render/Renderer';
import type { DriveRequest } from '../robot/drivetrain/Drivetrain';
import { NO_INPUT, type MechContext, type MechEvent, type MechInput } from '../robot/mechanism';
import { Robot } from '../robot/Robot';
import type { RobotDefinition } from '../robot/types';
import type { Alliance, AutoRoutine, GameEvent, RobotView, RulesContext, SeasonDefinition, SeasonRules } from '../seasons/types';
import { FieldFrame } from '../util/coords';
import { clamp, rotate2, wrapAngle } from '../util/math';
import { AutoController } from './Auto';
import { GamePiece, PieceRenderer } from './GamePiece';
import { Match } from './Match';
import { applyFinish } from '../render/finish';

export type SessionMode = 'match' | 'free';
export type SimEvent = GameEvent | (MechEvent & { alliance: Alliance }) | { type: 'phase'; phase: Match['phase'] };

export interface StepInput {
  driver: DriverInput;
  settings: SimSettings;
  mode: DriveMode;
  cameraYaw: number;
}

const ZERO_REQ: DriveRequest = { vx: 0, vy: 0, omega: 0, brakeLock: false };

/**
 * One loaded field with its robot, game pieces, match clock and season rules. Owns the
 * physics world and advances it at a fixed rate. Contains no season-specific logic.
 */
export class Simulation {
  readonly world: RAPIER.World;
  readonly frame: FieldFrame;
  robot: Robot;
  robotDef: RobotDefinition;
  readonly pieces: GamePiece[] = [];
  readonly pieceRenderer: PieceRenderer;
  readonly rules: SeasonRules;
  readonly match: Match;
  readonly stepper = new FixedStep(PHYSICS_DT);
  mode: SessionMode = 'free';
  /** Events for UI/audio; drained by the app each frame. */
  events: SimEvent[] = [];
  /** Selected autonomous routine (null = the driver drives AUTO manually). */
  autoRoutine: AutoRoutine | null = null;
  auto: AutoController | null = null;
  private gyroOffset: number;
  private lastCommand = { x: 0, y: 0 };
  private pendingClimb = false;
  private pendingCycle = false;
  private pendingStow = false;
  private prevAim: number | null = null;
  level = 4;
  lastRequest: DriveRequest = ZERO_REQ;
  simTime = 0;
  paused = false;
  /** Time spent in physics (ms, smoothed) for the perf overlay. */
  physicsMs = 0;
  private readonly fieldRoot: THREE.Object3D;
  private readonly rctx: RulesContext;
  private readonly initialCount: number;

  constructor(
    readonly season: SeasonDefinition,
    robotDef: RobotDefinition,
    public alliance: Alliance,
    public station: number,
    private readonly renderer: Renderer,
  ) {
    this.world = createWorld();
    const builder = new FieldBuilder(season.field, this.world, renderer.scene, renderer.renderer);
    season.buildField(builder);
    applyFinish(builder.group);
    this.fieldRoot = builder.group;
    this.frame = builder.frame;
    this.pieceRenderer = new PieceRenderer(renderer.scene);

    const spawns = season.initialPieces();
    this.initialCount = spawns.length;
    for (const spawn of spawns) this.addPiece(spawn.type, spawn);
    for (const [type, n] of Object.entries(this.poolPlan())) for (let i = 0; i < n; i++) this.addPiece(type, { type, x: -5, y: -5, h: 0.1 }).deactivate();

    this.robotDef = robotDef;
    this.robot = this.makeRobot(robotDef);
    this.gyroOffset = season.allianceForward[alliance];
    this.rules = season.createRules();
    this.match = new Match(season.timing);

    const self = this;
    this.rctx = {
      get phase() {
        return self.match.phase;
      },
      get phaseElapsed() {
        return self.match.t;
      },
      get phaseRemaining() {
        return self.match.remaining;
      },
      get robots() {
        return [self.robotView()];
      },
      pieces: this.pieces,
      spawnPiece: (type, at, v) => !!this.spawnPiece(type, at, v),
      emit: (e) => this.events.push(e),
    };
    this.match.onPhase((p) => {
      this.rules.onPhase(p, this.rctx);
      this.events.push({ type: 'phase', phase: p });
      if (p === 'auto') this.auto = this.autoRoutine ? this.makeAuto(this.autoRoutine) : null;
      if (p === 'transition' || p === 'teleop') this.auto = null;
    });
    this.resetRobot();
  }

  /** Pool sizes per piece type: season pool for the first type, plus preload headroom. */
  private poolPlan(): Record<string, number> {
    const types = Object.keys(this.season.pieceTypes);
    const plan: Record<string, number> = {};
    for (const t of types) plan[t] = 0;
    plan[types[0]] += this.season.poolSize;
    plan[this.season.preload.type] = (plan[this.season.preload.type] ?? 0) + this.season.preload.count;
    return plan;
  }

  private makeRobot(def: RobotDefinition) {
    return new Robot(def, this.world, this.frame, this.alliance, this.renderer.scene, this.season.createMechanisms(def));
  }

  /** Swap the player's robot without rebuilding the field. */
  setRobot(def: RobotDefinition) {
    this.robot.dispose();
    this.robotDef = def;
    this.robot = this.makeRobot(def);
    this.resetRobot();
  }

  private makeAuto(r: AutoRoutine) {
    return new AutoController(r, (p) => this.season.forAlliance(p, this.alliance), () => this.robot.mech.hud().held.length);
  }

  private addPiece(type: string, spawn: { type: string; x: number; y: number; h: number }) {
    const p = new GamePiece(this.season.pieceTypes[type], spawn, this.world, this.frame, this.pieceRenderer);
    this.pieces.push(p);
    return p;
  }

  private robotView(): RobotView {
    return {
      alliance: this.alliance,
      pose: this.robot.pose,
      climbLevel: this.robot.mech.climbLevel,
      bumperBottom: this.robot.def.bumperBottom + this.robot.mech.liftHeight,
      held: this.robot.mech.hud().held.map((h) => h.label),
    };
  }

  /** Put a pooled piece into play. Field-frame position/velocity (h = vertical). */
  spawnPiece(type: string, at: { x: number; y: number; h: number }, v: { x: number; y: number; h: number }, ghost = 0): GamePiece | null {
    const p = this.pieces.find((q) => !q.active && !q.held && q.type.id === type);
    if (!p) return null;
    p.launch(this.frame.toWorld(at.x, at.y, at.h), new THREE.Vector3(v.x, v.h, -v.y), ghost);
    return p;
  }

  /** Take a pooled piece without putting it in play (preloads). */
  takeFromPool(type: string): GamePiece | null {
    return this.pieces.find((q) => !q.active && !q.held && q.type.id === type) ?? null;
  }

  get startPose() {
    if (this.mode === 'match' && this.autoRoutine) return this.season.forAlliance(this.autoRoutine.start, this.alliance);
    return this.season.startPoses[this.alliance][this.station] ?? this.season.startPoses[this.alliance][0];
  }

  get driverEyeWorld(): THREE.Vector3 {
    const ds = this.season.driverStations[this.alliance][this.station];
    return this.frame.toWorld(ds.x, ds.y, 1.85);
  }

  /** Begin a practice match or free drive from a clean field. */
  startSession(mode: SessionMode) {
    this.mode = mode;
    this.resetPieces();
    this.resetRobot();
    this.rules.reset();
    this.events = [];
    this.auto = null;
    this.match.start(mode === 'free');
  }

  resetRobot() {
    this.robot.reset(this.startPose);
    this.gyroOffset = this.season.allianceForward[this.alliance];
    this.lastCommand = { x: 0, y: 0 };
    this.prevAim = null;
    // Preload (e.g. one NOTE / one CORAL / up to 8 FUEL)
    const pl = this.season.preload;
    for (let i = 0; i < pl.count; i++) {
      const p = this.takeFromPool(pl.type);
      if (!p || !this.robot.mech.preload(p)) break;
    }
  }

  /** Move the player to another alliance station (recolors bumpers, resets pose). */
  setStation(alliance: Alliance, station: number) {
    this.alliance = alliance;
    this.station = station;
    this.robot.alliance = alliance;
    this.robot.model.setAlliance(alliance);
    this.resetRobot();
  }

  /** Park the robot somewhere photogenic for the menus. */
  showcase() {
    this.robot.reset(this.season.showcasePose);
  }

  resetPieces() {
    this.robot.mech.reset();
    this.pieces.forEach((p, i) => {
      p.reset();
      if (i >= this.initialCount) p.deactivate();
    });
  }

  zeroGyro() {
    this.gyroOffset = this.robot.telemetry.heading;
  }

  requestClimb() {
    this.pendingClimb = true;
  }

  requestCycle() {
    this.pendingCycle = true;
  }

  /** Bring a stay-out intake back in (edge). */
  requestStow() {
    this.pendingStow = true;
  }

  /** Convert normalized driver input into a robot-frame drive request. */
  buildRequest(input: DriverInput, s: SimSettings, mode: DriveMode, cameraYaw: number, dt: number): DriveRequest {
    const dtrain = this.robot.drivetrain;
    const scale = (input.precision ? s.precisionScale : 1) * this.robot.mech.speedScale;
    const vMax = dtrain.maxSpeed * s.translationScale * scale;
    const wMax = dtrain.maxOmega * s.rotationScale * scale;

    let cx = input.x * vMax;
    let cy = input.y * vMax;
    if (s.commandSlew > 0) {
      const dx = cx - this.lastCommand.x;
      const dy = cy - this.lastCommand.y;
      const d = Math.hypot(dx, dy);
      const maxD = s.commandSlew * dt;
      if (d > maxD) {
        cx = this.lastCommand.x + (dx / d) * maxD;
        cy = this.lastCommand.y + (dy / d) * maxD;
      }
    }
    this.lastCommand = { x: cx, y: cy };

    const yaw = this.robot.telemetry.heading;
    let v = { x: cx, y: cy };
    if (mode === 'field') v = rotate2(cx, cy, -wrapAngle(yaw - this.gyroOffset));
    else if (mode === 'camera') v = rotate2(cx, cy, wrapAngle(cameraYaw - yaw));

    return { vx: v.x, vy: v.y, omega: input.rot * wMax, brakeLock: input.brakeLock };
  }

  /** Field-frame velocity → robot-frame request. */
  private fieldRequest(vx: number, vy: number, omega: number): DriveRequest {
    const v = rotate2(vx, vy, -this.robot.telemetry.heading);
    return { vx: v.x, vy: v.y, omega, brakeLock: false };
  }

  /** Advance by real elapsed time. Returns the render interpolation alpha. */
  update(frameSeconds: number, inputFor: () => StepInput): number {
    if (this.paused) {
      this.stepper.reset();
      return 1;
    }
    const { steps, alpha } = this.stepper.advance(frameSeconds);
    const t0 = performance.now();
    for (let i = 0; i < steps; i++) this.fixedStep(inputFor());
    if (steps) this.physicsMs = this.physicsMs * 0.9 + ((performance.now() - t0) / steps) * 0.1;
    return alpha;
  }

  fixedStep(inp: StepInput | null) {
    const dt = PHYSICS_DT;
    this.match.step(dt);
    const enabled = this.match.enabled;
    const robot = this.robot;
    const mech = robot.mech;

    let req = ZERO_REQ;
    let mechIn: MechInput = { ...NO_INPUT, level: this.level };
    if (enabled && this.auto && this.match.phase === 'auto') {
      // Autonomous: the routine drives.
      const o = this.auto.update(dt, robot);
      req = this.fieldRequest(o.vx, o.vy, o.omega);
      mechIn = o.input;
    } else if (inp && enabled) {
      req = this.buildRequest(inp.driver, inp.settings, inp.mode, inp.cameraYaw, dt);
      mechIn = {
        intake: inp.driver.intake,
        score: inp.driver.shoot,
        alt: inp.driver.alt,
        climb: this.pendingClimb,
        cycle: this.pendingCycle,
        stow: this.pendingStow,
        level: this.level,
      };
    }
    this.pendingClimb = false;
    this.pendingCycle = false;
    this.pendingStow = false;

    // Mechanism drive assists (auto-align): heading hold with bearing-rate feedforward,
    // optional drive-to-target.
    if (enabled) {
      const a = mech.assist;
      if (a.target) {
        const dx = a.target.x - robot.telemetry.x;
        const dy = a.target.y - robot.telemetry.y;
        const d = Math.hypot(dx, dy);
        const sp = Math.min(robot.drivetrain.maxSpeed * 0.7, 3.5 * d, Math.sqrt(2 * 5 * d));
        const fr = this.fieldRequest(d > 1e-4 ? (dx / d) * sp : 0, d > 1e-4 ? (dy / d) * sp : 0, 0);
        req = { ...req, vx: fr.vx, vy: fr.vy };
      }
      if (a.heading !== null) {
        const ff = this.prevAim === null ? 0 : wrapAngle(a.heading - this.prevAim) / dt;
        const err = wrapAngle(a.heading - robot.telemetry.heading);
        const wMax = robot.drivetrain.maxOmega * 0.85;
        req = { ...req, omega: clamp(ff + 9 * err, -wMax, wMax) };
      }
      this.prevAim = a.heading;
    }
    this.lastRequest = req;
    robot.step(req, dt);

    const ctx: MechContext = {
      alliance: this.alliance,
      pose: robot.pose,
      velocity: { x: robot.telemetry.vx, y: robot.telemetry.vy, omega: robot.telemetry.omega },
      enabled,
      phase: this.match.phase,
      pieces: this.pieces,
      frame: this.frame,
      spawn: (type, at, v) => this.spawnPiece(type, at, v, 0.3),
      action: (name, data) => this.rules.onRobotAction(name, this.robotView(), this.rctx, data),
    };
    const autoDriving = !!this.auto && this.match.phase === 'auto';
    for (const e of mech.update(dt, mechIn, ctx)) {
      // Scripted autos probe actions; don't flash failure toasts at the driver.
      if (autoDriving && (e.type === 'fail' || e.type === 'climb-fail')) continue;
      this.events.push({ ...e, alliance: this.alliance });
    }

    for (const p of this.pieces) p.preStep(dt);
    this.world.step();
    robot.postStep();
    for (const p of this.pieces) {
      p.postStep();
      if (p.active && p.fieldPos().h < -1) p.deactivate();
    }
    this.rules.step(this.rctx, dt);
    this.simTime += dt;
  }

  syncVisuals(alpha: number, dt: number) {
    this.robot.syncVisual(alpha, dt);
    for (const p of this.pieces) p.syncVisual(alpha);
    this.pieceRenderer.commit();
  }

  dispose() {
    const scene = this.renderer.scene;
    this.robot.dispose();
    scene.remove(this.fieldRoot);
    this.pieceRenderer.dispose();
    this.world.free();
  }
}
