import * as THREE from 'three';
import { RAPIER, GROUP, groups } from '../physics/Physics';
import { planarFromWorld, yawFromQuat, type FieldFrame } from '../util/coords';
import type { Alliance, Pose2d } from '../seasons/types';
import type { DriveRequest, Drivetrain } from './drivetrain/Drivetrain';
import { SwerveDrivetrain } from './drivetrain/SwerveDrivetrain';
import type { RobotModel } from './RobotModel';
import type { RobotDefinition } from './types';
import { Mechanisms } from './Mechanisms';

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * A robot in the world: a Rapier rigid body (bumpers + superstructure colliders) driven by a
 * drivetrain model through the wheel contact solver. Rapier handles collisions; the
 * drivetrain handles traction. Pitch and roll are locked (robots don't tip in Phase 1).
 */
export class Robot {
  readonly body: RAPIER.RigidBody;
  readonly drivetrain: Drivetrain;
  readonly model: RobotModel;
  readonly inertia: number;
  readonly mech: Mechanisms;
  private kinematic = false;
  private groundY = 0;
  private readonly prevPos = new THREE.Vector3();
  private readonly prevQuat = new THREE.Quaternion();
  private readonly currPos = new THREE.Vector3();
  private readonly currQuat = new THREE.Quaternion();
  /** Latest field-frame telemetry. */
  readonly telemetry = { x: 0, y: 0, heading: 0, vx: 0, vy: 0, omega: 0, speed: 0 };

  constructor(
    readonly def: RobotDefinition,
    world: RAPIER.World,
    private readonly frame: FieldFrame,
    public alliance: Alliance,
    scene: THREE.Scene,
  ) {
    this.drivetrain = new SwerveDrivetrain(def.drivetrain);
    this.mech = new Mechanisms(def.mechanism);
    const outerL = def.frameLength + 2 * def.bumperThickness;
    const outerW = def.frameWidth + 2 * def.bumperThickness;
    // Yaw inertia of a uniform plate the size of the frame-plus-bumpers, a good approximation
    // for FRC robots (measured values are usually 4-7 kg m^2).
    this.inertia = (def.mass * (outerL * outerL + outerW * outerW)) / 12;

    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setAdditionalMassProperties(def.mass, { x: 0, y: 0.15, z: 0 }, { x: this.inertia, y: this.inertia, z: this.inertia }, { x: 0, y: 0, z: 0, w: 1 })
      .enabledRotations(false, true, false)
      // No CCD: at 120 Hz the robot moves < 4 cm per step, and CCD makes bodies stick on contact.
      .setCanSleep(false);
    this.body = world.createRigidBody(desc);

    const collide = (d: RAPIER.ColliderDesc) =>
      world.createCollider(
        d
          .setDensity(0)
          .setFriction(0) // traction is modeled by the drivetrain, not by contact friction
          .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
          .setRestitution(0.05)
          .setCollisionGroups(groups(GROUP.ROBOT, GROUP.FIELD | GROUP.ROBOT | GROUP.PIECE)),
        this.body,
      );
    // Bumper band, extended down to the carpet so the chassis rests on it (wheels are modeled).
    // Rounded corners (like real bumpers) let the robot slide off posts and walls instead of jamming.
    const r = 0.07;
    collide(RAPIER.ColliderDesc.roundCuboid(outerL / 2 - r, def.bumperTop / 2 - r + 0.002, outerW / 2 - r, r).setTranslation(0, def.bumperTop / 2, 0));
    // Superstructure inside the frame perimeter.
    const upperH = def.height - def.bumperTop;
    collide(
      RAPIER.ColliderDesc.cuboid(def.frameLength / 2 - 0.02, upperH / 2, def.frameWidth / 2 - 0.02).setTranslation(0, def.bumperTop + upperH / 2, 0),
    );

    this.model = def.buildModel(alliance);
    scene.add(this.model.root);
  }

  get mass() {
    return this.def.mass;
  }

  /** Place the robot at a field pose, stopped. */
  reset(pose: Pose2d) {
    this.setKinematic(false);
    this.mech.reset();
    const p = this.frame.toWorld(pose.x, pose.y, 0.005);
    const q = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, pose.heading);
    this.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.drivetrain.reset();
    this.capture();
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    this.updateTelemetry();
  }

  private setKinematic(on: boolean) {
    if (on === this.kinematic) return;
    this.kinematic = on;
    this.body.setBodyType(on ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Dynamic, true);
    if (on) this.groundY = this.body.translation().y;
    else {
      this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }

  /** Fixed-step update, called before world.step(). */
  step(req: DriveRequest, dt: number) {
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);

    // Climbing: the robot hangs from the chain, so the body follows the climber kinematically.
    if (this.mech.driveLocked) {
      this.setKinematic(true);
      const t = this.body.translation();
      this.body.setNextKinematicTranslation({ x: t.x, y: this.groundY + this.mech.lift * this.def.mechanism.climber.liftHeight, z: t.z });
      this.drivetrain.step({ vx: 0, vy: 0, omega: 0, brakeLock: false }, { vx: 0, vy: 0, omega: 0, yaw: this.telemetry.heading, mass: this.def.mass, inertia: this.inertia }, dt);
      return;
    }
    this.setKinematic(false);

    const lv = this.body.linvel();
    const av = this.body.angvel();
    const yaw = yawFromQuat(this.body.rotation());
    const v = planarFromWorld(lv.x, lv.z);
    const res = this.drivetrain.step(req, { vx: v.x, vy: v.y, omega: av.y, yaw, mass: this.def.mass, inertia: this.inertia }, dt);
    // Never hand Rapier a NaN (it aborts the WASM module); hold still instead.
    if (!Number.isFinite(res.vx + res.vy + res.omega)) return;
    // planar -> world: (x, y) -> (x, -y)
    this.body.setLinvel({ x: res.vx, y: lv.y, z: -res.vy }, true);
    this.body.setAngvel({ x: 0, y: res.omega, z: 0 }, true);
  }

  /** Called after world.step() to record the new pose. */
  postStep() {
    this.capture();
    this.updateTelemetry();
  }

  private capture() {
    const t = this.body.translation();
    const r = this.body.rotation();
    this.currPos.set(t.x, t.y, t.z);
    this.currQuat.set(r.x, r.y, r.z, r.w);
  }

  private updateTelemetry() {
    const f = this.frame.fromWorld(this.currPos.x, this.currPos.z);
    const lv = this.body.linvel();
    const tl = this.telemetry;
    tl.x = f.x;
    tl.y = f.y;
    tl.heading = yawFromQuat(this.currQuat);
    tl.vx = lv.x;
    tl.vy = -lv.z;
    tl.omega = this.body.angvel().y;
    tl.speed = Math.hypot(tl.vx, tl.vy);
  }

  /** Interpolate the visual between the last two physics states. */
  syncVisual(alpha: number, dt: number) {
    this.model.root.position.lerpVectors(this.prevPos, this.currPos, alpha);
    this.model.root.quaternion.slerpQuaternions(this.prevQuat, this.currQuat, alpha);
    this.model.updateWheels(this.drivetrain.wheels);
    const m = this.mech;
    this.model.animateMechanisms(
      {
        intakeSpeed: m.intakeRunning ? 40 : 0,
        flywheelSpeed: m.flywheel * 300,
        indexerSpeed: m.intakeRunning || m.shotReady ? 30 : 0,
        pivot: m.pivot,
        climb: m.climbExt,
        holding: !!m.holding,
        intakeDown: m.intakeDown,
      },
      dt,
    );
  }

  /** Planar pose in field coordinates. */
  get pose(): Pose2d {
    return { x: this.telemetry.x, y: this.telemetry.y, heading: this.telemetry.heading };
  }

  /** Interpolated world position (for cameras). */
  get visualPosition(): THREE.Vector3 {
    return this.model.root.position;
  }

  get visualYaw(): number {
    return yawFromQuat(this.model.root.quaternion);
  }
}
