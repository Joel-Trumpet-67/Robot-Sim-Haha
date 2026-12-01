import * as THREE from 'three';
import { FixedStep } from '../core/FixedStep';
import type { DriverInput } from '../core/Input';
import type { DriveMode, SimSettings } from '../core/Settings';
import { FieldBuilder } from '../field/FieldBuilder';
import { createWorld, PHYSICS_DT, type RAPIER } from '../physics/Physics';
import type { Renderer } from '../render/Renderer';
import type { DriveRequest } from '../robot/drivetrain/Drivetrain';
import type { MechEvent } from '../robot/Mechanisms';
import { Robot } from '../robot/Robot';
import type { RobotDefinition } from '../robot/types';
import type { Alliance, GameEvent, RobotView, RulesContext, SeasonDefinition, SeasonRules } from '../seasons/types';
import { FieldFrame } from '../util/coords';
import { clamp, rotate2, wrapAngle } from '../util/math';
import { GamePiece } from './GamePiece';
import { Match } from './Match';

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
  readonly robot: Robot;
  readonly pieces: GamePiece[] = [];
  readonly rules: SeasonRules;
  readonly match: Match;
  readonly stepper = new FixedStep(PHYSICS_DT);
  mode: SessionMode = 'free';
  /** Events for UI/audio; drained by the app each frame. */
  events: SimEvent[] = [];
  private gyroOffset: number;
  private lastCommand = { x: 0, y: 0 };
  private pendingClimb = false;
  private prevAim: number | null = null;
  lastRequest: DriveRequest = ZERO_REQ;
  simTime = 0;
  paused = false;
  private readonly fieldRoot: THREE.Object3D;
  private readonly rctx: RulesContext;

  constructor(
    readonly season: SeasonDefinition,
    readonly robotDef: RobotDefinition,
    public alliance: Alliance,
    public station: number,
    private readonly renderer: Renderer,
  ) {
    this.world = createWorld();
    const builder = new FieldBuilder(season.field, this.world, renderer.scene, renderer.renderer);
    season.buildField(builder);
    this.fieldRoot = builder.group;
    this.frame = builder.frame;

    for (const spawn of season.initialPieces()) this.addPiece(spawn.type, spawn);
    const firstType = Object.keys(season.pieceTypes)[0];
    for (let i = 0; i < season.poolSize; i++) this.addPiece(firstType, { type: firstType, x: -5, y: -5, h: 0.1 }).deactivate();

    this.robot = new Robot(robotDef, this.world, this.frame, alliance, renderer.scene);
    this.gyroOffset = season.allianceForward[alliance];
    this.rules = season.createRules();
    this.match = new Match(season.timing);

    const self = this;
    this.rctx = {
      get phase() {
        return self.match.phase;
      },
      get robots() {
        return [self.robotView()];
      },
      pieces: this.pieces,
      spawnPiece: (type, at, v) => this.spawnPiece(type, at, v),
      emit: (e) => this.events.push(e),
    };
    this.match.onPhase((p) => {
      this.rules.onPhase(p, this.rctx);
      this.events.push({ type: 'phase', phase: p });
    });
    this.resetRobot();
  }

  private addPiece(type: string, spawn: { type: string; x: number; y: number; h: number }) {
    const p = new GamePiece(this.season.pieceTypes[type], spawn, this.world, this.frame, this.renderer.scene);
    this.pieces.push(p);
    return p;
  }

  private robotView(): RobotView {
    return { alliance: this.alliance, pose: this.robot.pose, climbed: this.robot.mech.climb === 'hanging' };
  }

  /** Put a pooled piece into play. Field-frame position/velocity (h = vertical). */
  spawnPiece(type: string, at: { x: number; y: number; h: number }, v: { x: number; y: number; h: number }): boolean {
    const p = this.pieces.find((q) => !q.active && !q.held && q.type.id === type);
    if (!p) return false;
    p.launch(this.frame.toWorld(at.x, at.y, at.h), new THREE.Vector3(v.x, v.h, -v.y), 0);
    return true;
  }

  get startPose() {
    return this.season.startPoses[this.alliance][this.station] ?? this.season.startPoses[this.alliance][0];
  }

  get driverEyeWorld(): THREE.Vector3 {
    const ds = this.season.driverStations[this.alliance][this.station];
    return this.frame.toWorld(ds.x, ds.y, 1.75);
  }

  /** Begin a practice match or free drive from a clean field. */
  startSession(mode: SessionMode) {
    this.mode = mode;
    this.resetRobot();
    this.resetPieces();
    this.rules.reset();
    this.events = [];
    this.match.start(mode === 'free');
  }

  resetRobot() {
    this.robot.reset(this.startPose);
    this.gyroOffset = this.season.allianceForward[this.alliance];
    this.lastCommand = { x: 0, y: 0 };
  }

  /** Move the player to another alliance station (recolors bumpers, resets pose). */
  setStation(alliance: Alliance, station: number) {
    this.alliance = alliance;
    this.station = station;
    this.robot.alliance = alliance;
    this.robot.model.setAlliance(alliance);
    this.resetRobot();
  }

  /** Park the robot somewhere photogenic for the main menu. */
  showcase() {
    this.robot.reset(this.season.showcasePose);
  }

  resetPieces() {
    this.pieces.forEach((p, i) => {
      if (i < this.season.initialPieces().length) p.reset();
      else {
        p.reset();
        p.deactivate();
      }
    });
    this.robot.mech.reset();
  }

  zeroGyro() {
    this.gyroOffset = this.robot.telemetry.heading;
  }

  requestClimb() {
    this.pendingClimb = true;
  }

  /** Convert normalized driver input into a robot-frame drive request. */
  buildRequest(input: DriverInput, s: SimSettings, mode: DriveMode, cameraYaw: number, dt: number): DriveRequest {
    const dtrain = this.robot.drivetrain;
    const scale = input.precision ? s.precisionScale : 1;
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

  /** Advance by real elapsed time. Returns the render interpolation alpha. */
  update(frameSeconds: number, inputFor: () => StepInput): number {
    if (this.paused) {
      this.stepper.reset();
      return 1;
    }
    const { steps, alpha } = this.stepper.advance(frameSeconds);
    for (let i = 0; i < steps; i++) this.fixedStep(inputFor());
    return alpha;
  }

  fixedStep(inp: StepInput | null) {
    const dt = PHYSICS_DT;
    this.match.step(dt);
    const enabled = this.match.enabled;
    const robot = this.robot;

    let req = ZERO_REQ;
    if (inp && enabled) {
      req = this.buildRequest(inp.driver, inp.settings, inp.mode, inp.cameraYaw, dt);
      // Auto-align while shooting: a heading controller replaces the rotation stick.
      // Feedforward on the target bearing's rate keeps the lock while translating.
      const aim = robot.mech.aimHeading;
      if (aim !== null) {
        const ff = this.prevAim === null ? 0 : wrapAngle(aim - this.prevAim) / dt;
        const err = wrapAngle(aim - robot.telemetry.heading);
        const wMax = robot.drivetrain.maxOmega * 0.85;
        req = { ...req, omega: clamp(ff + 9 * err, -wMax, wMax) };
      }
      this.prevAim = aim;
    }
    this.lastRequest = req;
    robot.step(req, dt);

    const climb = this.pendingClimb;
    this.pendingClimb = false;
    const mechEvents = robot.mech.update(
      dt,
      { intake: !!inp?.driver.intake, shoot: !!inp?.driver.shoot, climb },
      {
        pose: robot.pose,
        enabled,
        pieces: this.pieces,
        frame: this.frame,
        planShot: (pose) => this.rules.planShot(this.alliance, pose),
        canClimb: (pose) => this.rules.canClimb(this.alliance, pose),
      },
    );
    for (const e of mechEvents) {
      this.events.push({ ...e, alliance: this.alliance });
      if (e.type === 'trap') this.rules.onRobotAction('trap', this.robotView(), this.rctx);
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
    for (const p of this.pieces) if (p.active) p.syncVisual(alpha);
  }

  dispose() {
    const scene = this.renderer.scene;
    scene.remove(this.fieldRoot, this.robot.model.root, ...this.pieces.map((p) => p.mesh));
    this.world.free();
  }
}
