import * as THREE from 'three';
import { FixedStep } from '../core/FixedStep';
import type { DriverInput } from '../core/Input';
import type { DriveMode, SimSettings } from '../core/Settings';
import { FieldBuilder } from '../field/FieldBuilder';
import { createWorld, PHYSICS_DT, type RAPIER } from '../physics/Physics';
import type { Renderer } from '../render/Renderer';
import type { DriveRequest } from '../robot/drivetrain/Drivetrain';
import { Robot } from '../robot/Robot';
import type { RobotDefinition } from '../robot/types';
import type { Alliance, SeasonDefinition } from '../seasons/types';
import { FieldFrame } from '../util/coords';
import { rotate2, wrapAngle } from '../util/math';
import { GamePiece } from './GamePiece';

/**
 * One loaded field with its robots and game pieces. Owns the physics world and advances it
 * at a fixed rate. Contains no season-specific logic: everything comes from the definitions.
 */
export class Simulation {
  readonly world: RAPIER.World;
  readonly frame: FieldFrame;
  readonly robot: Robot;
  readonly pieces: GamePiece[] = [];
  readonly stepper = new FixedStep(PHYSICS_DT);
  /** Gyro offset for field-relative driving: field heading the driver treats as "forward". */
  private gyroOffset: number;
  private lastCommand = { x: 0, y: 0 };
  /** Last drive request, exposed for telemetry/tests. */
  lastRequest: DriveRequest = { vx: 0, vy: 0, omega: 0, brakeLock: false };
  simTime = 0;
  paused = false;
  private readonly fieldRoot: THREE.Object3D;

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

    for (const spawn of season.initialPieces()) {
      const type = season.pieceTypes[spawn.type];
      this.pieces.push(new GamePiece(type, spawn, this.world, this.frame, renderer.scene));
    }

    this.robot = new Robot(robotDef, this.world, this.frame, alliance, renderer.scene);
    this.gyroOffset = season.allianceForward[alliance];
    this.resetRobot();
  }

  get startPose() {
    return this.season.startPoses[this.alliance][this.station] ?? this.season.startPoses[this.alliance][0];
  }

  get driverEyeWorld(): THREE.Vector3 {
    const ds = this.season.driverStations[this.alliance][this.station];
    return this.frame.toWorld(ds.x, ds.y, 1.75);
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
    for (const p of this.pieces) p.reset();
  }

  /** Make the robot's current heading "forward" for field-relative driving. */
  zeroGyro() {
    this.gyroOffset = this.robot.telemetry.heading;
  }

  /** Convert normalized driver input into a robot-frame drive request. */
  buildRequest(input: DriverInput, s: SimSettings, mode: DriveMode, cameraYaw: number, dt: number): DriveRequest {
    const dtrain = this.robot.drivetrain;
    const scale = input.precision ? s.precisionScale : 1;
    const vMax = dtrain.maxSpeed * s.translationScale * scale;
    const wMax = dtrain.maxOmega * s.rotationScale * scale;

    // Desired translation in the driver's chosen frame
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

  /** Advance the simulation by real elapsed time. Returns the render interpolation alpha. */
  update(frameSeconds: number, requestFor: (dt: number) => DriveRequest): number {
    if (this.paused) {
      this.stepper.reset();
      return 1;
    }
    const { steps, alpha } = this.stepper.advance(frameSeconds);
    for (let i = 0; i < steps; i++) this.fixedStep(requestFor(PHYSICS_DT));
    return alpha;
  }

  fixedStep(req: DriveRequest) {
    const dt = PHYSICS_DT;
    this.lastRequest = req;
    this.robot.step(req, dt);
    for (const p of this.pieces) p.preStep();
    this.world.step();
    this.robot.postStep();
    for (const p of this.pieces) p.postStep();
    this.simTime += dt;
  }

  syncVisuals(alpha: number) {
    this.robot.syncVisual(alpha);
    for (const p of this.pieces) p.syncVisual(alpha);
  }

  dispose() {
    const scene = this.renderer.scene;
    scene.remove(this.fieldRoot, this.robot.model.root, ...this.pieces.map((p) => p.mesh));
    this.world.free();
  }
}
