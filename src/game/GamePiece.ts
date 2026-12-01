import * as THREE from 'three';
import { RAPIER, GROUP, groups } from '../physics/Physics';
import type { FieldFrame } from '../util/coords';
import type { GamePieceType, PieceSpawn } from '../seasons/types';

const SOLID = groups(GROUP.PIECE, GROUP.FIELD | GROUP.ROBOT | GROUP.PIECE);
const GHOST = groups(GROUP.PIECE, GROUP.FIELD | GROUP.PIECE);
const GROUND_DAMPING = 0.4;

/** A physically simulated game piece with interpolated rendering. */
export class GamePiece {
  readonly body: RAPIER.RigidBody;
  private readonly collider: RAPIER.Collider;
  /** False while held by a robot, scored, or waiting in the pool. */
  active = true;
  /** Inside a robot (not available to the pool). */
  held = false;
  /** Seconds remaining where the piece ignores robots (just launched). */
  private ghost = 0;
  private inFlight = false;
  readonly mesh: THREE.Object3D;
  private readonly prevPos = new THREE.Vector3();
  private readonly prevQuat = new THREE.Quaternion();
  private readonly currPos = new THREE.Vector3();
  private readonly currQuat = new THREE.Quaternion();

  constructor(
    readonly type: GamePieceType,
    readonly spawn: PieceSpawn,
    world: RAPIER.World,
    private readonly frame: FieldFrame,
    scene: THREE.Scene,
  ) {
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setLinearDamping(GROUND_DAMPING).setAngularDamping(0.8).setCcdEnabled(true));
    const s = type.shape;
    const shape =
      s.kind === 'cylinder'
        ? RAPIER.ColliderDesc.cylinder(s.halfHeight, s.radius)
        : s.kind === 'ball'
          ? RAPIER.ColliderDesc.ball(s.radius)
          : RAPIER.ColliderDesc.cuboid(s.hx, s.hy, s.hz);
    this.collider = world.createCollider(
      shape
        .setMass(type.mass)
        .setFriction(type.friction)
        .setRestitution(type.restitution)
        .setCollisionGroups(SOLID),
      this.body,
    );
    this.mesh = type.createMesh();
    scene.add(this.mesh);
    this.reset();
  }

  /** Field position (x, y) and height of the piece's center. */
  fieldPos() {
    const t = this.body.translation();
    const f = this.frame.fromWorld(t.x, t.z);
    return { x: f.x, y: f.y, h: t.y };
  }

  /** Remove from play (held by a robot, scored, or pooled). */
  deactivate() {
    this.active = false;
    this.body.setEnabled(false);
    this.mesh.visible = false;
  }

  /** Put the piece into play at a world position with a world velocity. */
  launch(pos: THREE.Vector3, vel: THREE.Vector3, ghostSeconds = 0.3, spin = 0) {
    this.active = true;
    this.body.setEnabled(true);
    this.mesh.visible = true;
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
    this.body.setAngvel({ x: 0, y: spin, z: 0 }, true);
    this.body.setLinearDamping(0);
    this.inFlight = true;
    this.ghost = ghostSeconds;
    this.collider.setCollisionGroups(ghostSeconds > 0 ? GHOST : SOLID);
    this.capture();
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
  }

  reset() {
    this.active = true;
    this.held = false;
    this.body.setEnabled(true);
    this.mesh.visible = true;
    this.ghost = 0;
    this.inFlight = false;
    this.body.setLinearDamping(GROUND_DAMPING);
    this.collider.setCollisionGroups(SOLID);
    const p = this.frame.toWorld(this.spawn.x, this.spawn.y, this.spawn.h);
    this.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.capture();
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
  }

  preStep(dt: number) {
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    if (this.ghost > 0) {
      this.ghost -= dt;
      if (this.ghost <= 0) this.collider.setCollisionGroups(SOLID);
    }
    // Free flight has no drag; once it lands, let it settle like foam on carpet.
    if (this.inFlight && this.currPos.y < 0.2) {
      this.inFlight = false;
      this.body.setLinearDamping(GROUND_DAMPING);
    }
  }

  postStep() {
    this.capture();
  }

  private capture() {
    const t = this.body.translation();
    const r = this.body.rotation();
    this.currPos.set(t.x, t.y, t.z);
    this.currQuat.set(r.x, r.y, r.z, r.w);
  }

  syncVisual(alpha: number) {
    this.mesh.position.lerpVectors(this.prevPos, this.currPos, alpha);
    this.mesh.quaternion.slerpQuaternions(this.prevQuat, this.currQuat, alpha);
  }
}
