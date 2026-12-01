import * as THREE from 'three';
import { RAPIER, GROUP, groups } from '../physics/Physics';
import type { FieldFrame } from '../util/coords';
import type { GamePieceType, PieceSpawn } from '../seasons/types';

/** A physically simulated game piece with interpolated rendering. */
export class GamePiece {
  readonly body: RAPIER.RigidBody;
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
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setLinearDamping(0.4).setAngularDamping(0.8).setCcdEnabled(true));
    const s = type.shape;
    const shape =
      s.kind === 'cylinder'
        ? RAPIER.ColliderDesc.cylinder(s.halfHeight, s.radius)
        : s.kind === 'ball'
          ? RAPIER.ColliderDesc.ball(s.radius)
          : RAPIER.ColliderDesc.cuboid(s.hx, s.hy, s.hz);
    world.createCollider(
      shape
        .setMass(type.mass)
        .setFriction(type.friction)
        .setRestitution(type.restitution)
        .setCollisionGroups(groups(GROUP.PIECE, GROUP.FIELD | GROUP.ROBOT | GROUP.PIECE)),
      this.body,
    );
    this.mesh = type.createMesh();
    scene.add(this.mesh);
    this.reset();
  }

  reset() {
    const p = this.frame.toWorld(this.spawn.x, this.spawn.y, this.spawn.h);
    this.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.capture();
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
  }

  preStep() {
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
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
