import * as THREE from 'three';
import type { WheelTelemetry } from './drivetrain/Drivetrain';
import type { Alliance } from '../seasons/types';

/**
 * Visual representation of a robot. Local frame: +X forward, +Y up, +Z to the robot's right
 * (so field-left is -Z). Origin at the center of the frame on the carpet.
 */
export class RobotModel {
  readonly root = new THREE.Group();
  /** Per-wheel pivot (azimuth) and spinning wheel nodes, in drivetrain module order. */
  readonly modules: { pivot: THREE.Object3D; wheel: THREE.Object3D }[] = [];
  private bumperMaterials: THREE.MeshStandardMaterial[] = [];
  /** Optional mechanism handles (robots register what they have). */
  readonly intakeRollers: THREE.Object3D[] = [];
  readonly flywheels: THREE.Object3D[] = [];
  readonly indexerRollers: THREE.Object3D[] = [];
  shooterPivot: THREE.Object3D | null = null;
  /** Telescoping climber stages: moved along +Y by the climber extension. */
  readonly climberStages: { obj: THREE.Object3D; baseY: number; travel: number }[] = [];
  /** Shown when the robot is holding a game piece. */
  heldPiece: THREE.Object3D | null = null;
  intakeDeploy: THREE.Object3D | null = null;

  constructor() {
    this.root.name = 'robot';
  }

  registerBumperMaterial(m: THREE.MeshStandardMaterial) {
    this.bumperMaterials.push(m);
  }

  setAlliance(alliance: Alliance) {
    for (const m of this.bumperMaterials) m.color.set(alliance === 'blue' ? 0x1d4fbf : 0xc8202a);
  }

  updateWheels(wheels: WheelTelemetry[]) {
    wheels.forEach((w, i) => {
      const m = this.modules[i];
      if (!m) return;
      m.pivot.rotation.y = w.angle;
      m.wheel.rotation.z = -w.spin;
    });
  }

  /** Pose the mechanisms. Angles in radians, speeds in rad/s, extension 0..1. */
  animateMechanisms(m: { intakeSpeed: number; flywheelSpeed: number; indexerSpeed: number; pivot: number; climb: number; holding: boolean; intakeDown: number }, dt: number) {
    for (const r of this.intakeRollers) r.rotation.z += m.intakeSpeed * dt;
    for (const r of this.flywheels) r.rotation.z += m.flywheelSpeed * dt;
    for (const r of this.indexerRollers) r.rotation.z += m.indexerSpeed * dt;
    if (this.shooterPivot) this.shooterPivot.rotation.z = -m.pivot;
    for (const c of this.climberStages) c.obj.position.y = c.baseY + c.travel * m.climb;
    if (this.heldPiece) this.heldPiece.visible = m.holding;
    if (this.intakeDeploy) this.intakeDeploy.rotation.z = 1.25 * (1 - m.intakeDown);
  }

  finalize() {
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Part helpers used by robot definitions.

export const mats = {
  aluminum: () => new THREE.MeshStandardMaterial({ color: 0xc3c8ce, roughness: 0.32, metalness: 0.9 }),
  anodized: (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.75 }),
  plastic: (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05 }),
  rubber: () => new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.95, metalness: 0 }),
  polycarb: () =>
    new THREE.MeshPhysicalMaterial({ color: 0xd8e4ee, roughness: 0.1, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
  glow: (color: number, intensity = 1.6) =>
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 }),
};

export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** Cylinder whose axis runs along local Z (wheel/roller orientation). */
export function axleCylinder(radius: number, length: number, mat: THREE.Material, segments = 24): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), mat);
  m.rotation.x = Math.PI / 2;
  return m;
}

/** Bumper number decal texture (white digits on transparent background). */
export function numberTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 104px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
