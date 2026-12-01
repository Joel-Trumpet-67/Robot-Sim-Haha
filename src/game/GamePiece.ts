import * as THREE from 'three';
import { RAPIER, GROUP, groups } from '../physics/Physics';
import type { FieldFrame } from '../util/coords';
import type { GamePieceType, PieceSpawn } from '../seasons/types';

const SOLID = groups(GROUP.PIECE, GROUP.FIELD | GROUP.ROBOT | GROUP.PIECE);
const GHOST = groups(GROUP.PIECE, GROUP.FIELD | GROUP.PIECE);
const NONE = groups(0, 0);
/** Where inactive pieces are parked (far below the field). */
let parkSlot = 0;
const DEFAULT_DAMPING = 0.4;
const INSTANCE_CAPACITY = 1024;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Draws game pieces. Types flagged `instanced` share one InstancedMesh (one draw call for
 * hundreds of FUEL); others get their own mesh.
 */
export class PieceRenderer {
  private readonly inst = new Map<string, { mesh: THREE.InstancedMesh; used: number; dirty: boolean }>();
  private readonly meshes: THREE.Object3D[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  allocate(type: GamePieceType): { mesh: THREE.InstancedMesh; index: number } | THREE.Object3D {
    if (type.instanced) {
      let e = this.inst.get(type.id);
      if (!e) {
        const m = new THREE.InstancedMesh(type.instanced.geometry, type.instanced.material, INSTANCE_CAPACITY);
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        m.count = 0;
        this.scene.add(m);
        e = { mesh: m, used: 0, dirty: true };
        this.inst.set(type.id, e);
      }
      const index = e.used++;
      e.mesh.count = e.used;
      e.mesh.setMatrixAt(index, ZERO);
      return { mesh: e.mesh, index };
    }
    const obj = type.createMesh();
    this.scene.add(obj);
    this.meshes.push(obj);
    return obj;
  }

  markDirty(typeId: string) {
    const e = this.inst.get(typeId);
    if (e) e.dirty = true;
  }

  commit() {
    for (const e of this.inst.values()) {
      if (!e.dirty) continue;
      e.mesh.instanceMatrix.needsUpdate = true;
      e.dirty = false;
    }
  }

  dispose() {
    for (const e of this.inst.values()) this.scene.remove(e.mesh);
    for (const m of this.meshes) this.scene.remove(m);
  }
}

/** A physically simulated game piece with interpolated rendering. */
export class GamePiece {
  readonly body: RAPIER.RigidBody;
  private readonly collider: RAPIER.Collider;
  private readonly visual: { mesh: THREE.InstancedMesh; index: number } | THREE.Object3D;
  /** False while held by a robot, scored, or waiting in the pool. */
  active = true;
  /** Inside a robot (not available to the pool). */
  held = false;
  /** Fixed in place on a scoring structure (e.g. CORAL on a BRANCH). */
  pinned = false;
  /** Free-form tag for season rules (e.g. which branch a CORAL is on). */
  tag: string | null = null;
  private ghost = 0;
  private inFlight = false;
  private readonly damping: number;
  private readonly prevPos = new THREE.Vector3();
  private readonly prevQuat = new THREE.Quaternion();
  private readonly currPos = new THREE.Vector3();
  private readonly currQuat = new THREE.Quaternion();
  private static readonly tmpM = new THREE.Matrix4();
  private static readonly tmpP = new THREE.Vector3();
  private static readonly tmpQ = new THREE.Quaternion();
  private static readonly ONE = new THREE.Vector3(1, 1, 1);

  constructor(
    readonly type: GamePieceType,
    readonly spawn: PieceSpawn,
    world: RAPIER.World,
    private readonly frame: FieldFrame,
    private readonly renderer: PieceRenderer,
  ) {
    this.damping = type.linearDamping ?? DEFAULT_DAMPING;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setLinearDamping(this.damping)
        .setAngularDamping(type.angularDamping ?? 0.8)
        .setCcdEnabled(true),
    );
    const s = type.shape;
    const shape =
      s.kind === 'cylinder'
        ? RAPIER.ColliderDesc.cylinder(s.halfHeight, s.radius)
        : s.kind === 'ball'
          ? RAPIER.ColliderDesc.ball(s.radius)
          : RAPIER.ColliderDesc.cuboid(s.hx, s.hy, s.hz);
    this.collider = world.createCollider(shape.setMass(type.mass).setFriction(type.friction).setRestitution(type.restitution).setCollisionGroups(SOLID), this.body);
    this.visual = renderer.allocate(type);
    this.reset();
  }

  /** Legacy accessor for non-instanced visuals (tests/debug). */
  get mesh(): THREE.Object3D | null {
    return this.visual instanceof THREE.Object3D ? this.visual : null;
  }

  /** Field position (x, y) and height of the piece's center. */
  fieldPos() {
    const t = this.body.translation();
    const f = this.frame.fromWorld(t.x, t.z);
    return { x: f.x, y: f.y, h: t.y };
  }

  private setVisible(v: boolean) {
    if (this.visual instanceof THREE.Object3D) this.visual.visible = v;
    else if (!v) {
      this.visual.mesh.setMatrixAt(this.visual.index, ZERO);
      this.renderer.markDirty(this.type.id);
    }
  }

  private unpin() {
    if (!this.pinned) return;
    this.pinned = false;
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
  }

  /**
   * Remove from play (held by a robot, scored, or pooled). Rapier can keep stale contact
   * pairs with a disabled body, so we also drop its collision groups and park it far away.
   */
  deactivate() {
    this.unpin();
    this.active = false;
    this.collider.setCollisionGroups(NONE);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
    const slot = parkSlot++ % 4096;
    this.body.setTranslation({ x: (slot % 64) * 2 - 64, y: -40, z: Math.floor(slot / 64) * 2 - 64 }, false);
    this.body.setEnabled(false);
    this.setVisible(false);
  }

  /** Put the piece into play at a world position with a world velocity. */
  launch(pos: THREE.Vector3, vel: THREE.Vector3, ghostSeconds = 0.3, spin = 0, rotation?: THREE.Quaternion) {
    this.unpin();
    this.active = true;
    this.held = false;
    this.tag = null;
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    this.body.setEnabled(true);
    this.setVisible(true);
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    const q = rotation ?? new THREE.Quaternion();
    this.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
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

  /** Fix the piece in place (scored on a structure). Stays solid. */
  pin(pos: THREE.Vector3, rotation: THREE.Quaternion, tag: string | null = null) {
    this.active = true;
    this.held = false;
    this.tag = tag;
    this.body.setEnabled(true);
    this.setVisible(true);
    this.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
    this.pinned = true;
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.body.setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w }, true);
    this.collider.setCollisionGroups(SOLID);
    this.capture();
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
  }

  /** Release a pinned piece as a normal dynamic body (e.g. ALGAE knocked off the REEF). */
  release(vel = new THREE.Vector3()) {
    this.unpin();
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    this.body.setEnabled(true);
    this.active = true;
    this.held = false;
    this.collider.setCollisionGroups(SOLID);
    this.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
    this.tag = null;
  }

  /** Begin a visible, non-teleporting move through an intake into robot storage. */
  beginTransfer() {
    this.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.collider.setCollisionGroups(GHOST);
  }

  /** Restore a held piece at its mechanism's visible output before a timed scoring transfer. */
  beginTransferAt(pos: THREE.Vector3) {
    this.unpin();
    this.active = true;
    this.held = false;
    this.tag = null;
    this.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    this.body.setEnabled(true);
    this.setVisible(true);
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.collider.setCollisionGroups(GHOST);
    this.capture();
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
  }

  /** Advance an intake transfer by one physics step. */
  moveTransferTo(pos: THREE.Vector3) {
    this.body.setNextKinematicTranslation({ x: pos.x, y: pos.y, z: pos.z });
  }

  /** Finish an intake transfer and mark the piece as stored by its mechanism. */
  finishTransfer() {
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    this.deactivate();
    this.held = true;
  }

  reset() {
    this.unpin();
    this.active = true;
    this.held = false;
    this.tag = null;
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    this.body.setEnabled(true);
    this.setVisible(true);
    this.ghost = 0;
    this.inFlight = false;
    this.body.setLinearDamping(this.damping);
    this.collider.setCollisionGroups(SOLID);
    const p = this.frame.toWorld(this.spawn.x, this.spawn.y, this.spawn.h);
    this.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    const r = this.spawn.rotation ?? { x: 0, y: 0, z: 0, w: 1 };
    this.body.setRotation(r, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.capture();
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    if (this.spawn.pinned) this.pin(p, new THREE.Quaternion(r.x, r.y, r.z, r.w), this.spawn.tag ?? null);
  }

  preStep(dt: number) {
    if (!this.active) return;
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    if (this.ghost > 0) {
      this.ghost -= dt;
      if (this.ghost <= 0) this.collider.setCollisionGroups(SOLID);
    }
    // Free flight has no drag; once it lands, let it settle on the carpet.
    if (this.inFlight && this.currPos.y < 0.25) {
      this.inFlight = false;
      this.body.setLinearDamping(this.damping);
    }
  }

  postStep() {
    if (this.active && !this.pinned) this.capture();
  }

  private capture() {
    const t = this.body.translation();
    const r = this.body.rotation();
    this.currPos.set(t.x, t.y, t.z);
    this.currQuat.set(r.x, r.y, r.z, r.w);
  }

  syncVisual(alpha: number) {
    if (!this.active) return;
    const p = GamePiece.tmpP.lerpVectors(this.prevPos, this.currPos, alpha);
    const q = GamePiece.tmpQ.slerpQuaternions(this.prevQuat, this.currQuat, alpha);
    if (this.visual instanceof THREE.Object3D) {
      this.visual.position.copy(p);
      this.visual.quaternion.copy(q);
    } else {
      this.visual.mesh.setMatrixAt(this.visual.index, GamePiece.tmpM.compose(p, q, GamePiece.ONE));
      this.renderer.markDirty(this.type.id);
    }
  }
}
