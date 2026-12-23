import * as THREE from 'three';
import { applyFinish } from '../render/finish';
import { RAPIER, GROUP, groups } from '../physics/Physics';
import { planarFromWorld, yawFromQuat, type FieldFrame } from '../util/coords';
import type { Alliance, Pose2d } from '../seasons/types';
import type { DriveRequest, Drivetrain } from './drivetrain/Drivetrain';
import { SwerveDrivetrain } from './drivetrain/SwerveDrivetrain';
import { TankDrivetrain } from './drivetrain/TankDrivetrain';
import type { MechanismSystem } from './mechanism';
import type { RobotModel } from './RobotModel';
import type { RobotDefinition } from './types';

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * A robot in the world: a Rapier rigid body (bumpers + superstructure colliders) driven by a
 * drivetrain model through the wheel contact solver, plus a season MechanismSystem. Rapier
 * handles collisions; the drivetrain handles traction. Pitch and roll are locked.
 */
export class Robot {
  readonly body: RAPIER.RigidBody;
  readonly drivetrain: Drivetrain;
  readonly model: RobotModel;
  readonly inertia: number;
  private kinematic = false;
  private readonly upper: RAPIER.Collider;
  private upperH = 0;
  /** Piece-only colliders for mechanism contact bars (deployed intake rollers). */
  private readonly bars: RAPIER.Collider[] = [];
  private readonly barLocal: THREE.Vector3[] = [];
  private groundY = 0;
  private readonly prevPos = new THREE.Vector3();
  private readonly prevQuat = new THREE.Quaternion();
  private readonly currPos = new THREE.Vector3();
  private readonly currQuat = new THREE.Quaternion();
  /** Latest field-frame telemetry. */
  readonly telemetry = { x: 0, y: 0, heading: 0, vx: 0, vy: 0, omega: 0, speed: 0 };

  constructor(
    readonly def: RobotDefinition,
    readonly world: RAPIER.World,
    private readonly frame: FieldFrame,
    public alliance: Alliance,
    private readonly scene: THREE.Scene,
    readonly mech: MechanismSystem,
  ) {
    this.drivetrain = def.drivetrain.kind === 'tank' ? new TankDrivetrain(def.drivetrain) : new SwerveDrivetrain(def.drivetrain);
    const front = def.bumperFront ?? def.bumperThickness;
    const outerL = def.frameLength + def.bumperThickness + front;
    const outerW = def.frameWidth + 2 * def.bumperThickness;
    // Yaw inertia of a uniform plate the size of the frame-plus-bumpers (FRC robots: 4–7 kg m²).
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
    // Rounded corners (like real bumpers) let the robot slide off posts and walls instead of jamming.
    const r = 0.07;
    collide(RAPIER.ColliderDesc.roundCuboid(outerL / 2 - r, def.bumperTop / 2 - r + 0.002, outerW / 2 - r, r).setTranslation((front - def.bumperThickness) / 2, def.bumperTop / 2, 0));
    const upperH = def.height - def.bumperTop;
    this.upperH = upperH;
    this.upper = collide(
      RAPIER.ColliderDesc.cuboid(def.frameLength / 2 - 0.02, upperH / 2, def.frameWidth / 2 - 0.02).setTranslation(0, def.bumperTop + upperH / 2, 0),
    );

    this.model = def.buildModel(alliance);
    applyFinish(this.model.root);
    // Every opaque part casts and receives soft shadows (contact shadows inside the frame and hopper).
    // See-through sheets only receive: a clear panel casting a solid shadow would black out the hopper.
    this.model.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.Material;
      const clear = !Array.isArray(mat) && mat.transparent && (mat.opacity < 0.95 || mat.depthWrite === false);
      mesh.castShadow = !clear;
      mesh.receiveShadow = true;
    });
    scene.add(this.model.root);
  }

  get mass() {
    return this.def.mass;
  }

  /** Remove from the world and scene (robot swap). */
  dispose() {
    this.scene.remove(this.model.root);
    this.world.removeRigidBody(this.body);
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

  /** Grow/shrink the superstructure collider when the mechanism reports extra height (heaped nets). */
  private fitHeight() {
    const h = this.def.height + (this.mech.extraHeight ?? 0) - this.def.bumperTop;
    if (Math.abs(h - this.upperH) < 0.004) return;
    this.upperH = h;
    this.upper.setHalfExtents({ x: this.def.frameLength / 2 - 0.02, y: h / 2, z: this.def.frameWidth / 2 - 0.02 });
    this.upper.setTranslationWrtParent({ x: 0, y: this.def.bumperTop + h / 2, z: 0 });
  }

  /**
   * Keep the mechanism's contact bars (deployed intake rollers) as colliders that push pieces. Each
   * bar is created at its position and only switched on/off (a collider moved relative to a
   * resting parent keeps stale broad-phase bounds); if a bar's position changes it is recreated.
   */
  private fitContacts() {
    const list = this.mech.contacts;
    if (!list) return;
    list.forEach((c, i) => {
      let col = this.bars[i];
      const at = this.barLocal[i];
      // Moved, or switched off: removed (a disabled collider can keep stale contact pairs and still push pieces).
      if (col && at && (!c.on || Math.abs(at.x - c.x) + Math.abs(at.y - c.y) + Math.abs(at.z - c.z) > 0.002)) {
        this.world.removeCollider(col, false);
        col = undefined as unknown as RAPIER.Collider;
        this.bars[i] = col;
      }
      if (!col && !c.on) return;
      if (!col) {
        col = this.world.createCollider(
          RAPIER.ColliderDesc.capsule(c.halfLength, c.r)
            .setTranslation(c.x, c.y, c.z)
            .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
            .setDensity(0)
            .setFriction(0.6)
            .setRestitution(0.1)
            .setCollisionGroups(groups(GROUP.ROBOT, GROUP.PIECE)),
          this.body,
        );
        this.bars[i] = col;
        this.barLocal[i] = new THREE.Vector3(c.x, c.y, c.z);
      }
      if (col.isEnabled() !== c.on) col.setEnabled(c.on);
    });
  }

  /** Fixed-step update, called before world.step(). */
  step(req: DriveRequest, dt: number) {
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    this.fitHeight();
    this.fitContacts();

    // Climbing: the robot hangs from the field element, so the body follows the climber.
    if (this.mech.driveLocked || this.mech.liftHeight > 0.001) {
      this.setKinematic(true);
      const t = this.body.translation();
      this.body.setNextKinematicTranslation({ x: t.x, y: this.groundY + this.mech.liftHeight, z: t.z });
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
    tl.vx = this.kinematic ? 0 : lv.x;
    tl.vy = this.kinematic ? 0 : -lv.z;
    tl.omega = this.kinematic ? 0 : this.body.angvel().y;
    tl.speed = Math.hypot(tl.vx, tl.vy);
  }

  /** Interpolate the visual between the last two physics states and animate mechanisms. */
  syncVisual(alpha: number, dt: number) {
    this.model.root.position.lerpVectors(this.prevPos, this.currPos, alpha);
    this.model.root.quaternion.slerpQuaternions(this.prevQuat, this.currQuat, alpha);
    this.model.updateWheels(this.drivetrain.wheels);
    this.mech.animate(this.model, dt, alpha);
  }

  /** Planar pose in field coordinates. */
  get pose(): Pose2d {
    return { x: this.telemetry.x, y: this.telemetry.y, heading: this.telemetry.heading };
  }

  get visualPosition(): THREE.Vector3 {
    return this.model.root.position;
  }

  get visualYaw(): number {
    return yawFromQuat(this.model.root.quaternion);
  }
}
