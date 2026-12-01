import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { clamp, dampFactor } from '../util/math';

export type CameraMode = 'driver' | 'chase' | 'broadcast' | 'orbit';
export const CAMERA_MODES: CameraMode[] = ['driver', 'chase', 'broadcast', 'orbit'];
export const CAMERA_LABELS: Record<CameraMode, string> = {
  driver: 'Driver Station',
  chase: 'Chase',
  broadcast: 'Broadcast',
  orbit: 'Orbit',
};

export interface CameraTarget {
  position: THREE.Vector3; // world
  yaw: number; // world yaw (rad)
}

/** Drives the single perspective camera through several viewpoints. */
export class CameraRig {
  mode: CameraMode = 'driver';
  /** Driver eye position (world), set from the season's driver stations. */
  driverEye = new THREE.Vector3(-9, 1.7, 0);
  private readonly orbit: OrbitControls;
  private readonly smoothedTarget = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();
  private chaseYaw = 0;
  private chaseYawOffset = 0;
  private chasePitch = 0.38;
  private chaseDist = 3.4;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private initialized = false;
  /** Menu showcase: slowly circle the target. */
  showcase = false;
  showcaseAngle = 0.6;
  showcaseRadius = 3.3;
  showcaseHeight = 1.25;
  showcaseSpeed = 0.12;

  constructor(
    readonly camera: THREE.PerspectiveCamera,
    readonly dom: HTMLElement,
  ) {
    this.orbit = new OrbitControls(camera, dom);
    this.orbit.enableDamping = true;
    this.orbit.maxPolarAngle = Math.PI * 0.49;
    this.orbit.minDistance = 1.2;
    this.orbit.maxDistance = 25;
    this.orbit.enabled = false;

    dom.addEventListener('pointerdown', (e) => {
      // Chase cam: middle-drag orbits (left/right buttons are shoot/intake).
      if (this.mode !== 'chase' || e.button !== 1) return;
      e.preventDefault();
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.chaseYawOffset -= (e.clientX - this.lastX) * 0.006;
      this.chasePitch = clamp(this.chasePitch + (e.clientY - this.lastY) * 0.004, 0.05, 1.3);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    const stop = () => (this.dragging = false);
    dom.addEventListener('pointerup', stop);
    dom.addEventListener('pointercancel', stop);
    dom.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'chase') this.chaseDist = clamp(this.chaseDist * (1 + Math.sign(e.deltaY) * 0.1), 1.5, 12);
      },
      { passive: true },
    );
    dom.addEventListener('dblclick', () => {
      this.chaseYawOffset = 0;
    });
  }

  setMode(mode: CameraMode, target: CameraTarget) {
    this.mode = mode;
    this.orbit.enabled = mode === 'orbit';
    if (mode === 'orbit') {
      this.orbit.target.copy(target.position).setY(0.3);
      const off = new THREE.Vector3(-Math.cos(target.yaw) * 3, 2.2, Math.sin(target.yaw) * 3);
      this.camera.position.copy(target.position).add(off);
      this.orbit.update();
    }
    this.initialized = false;
  }

  /** World-space yaw the camera is looking along (for camera-relative driving). */
  get viewYaw(): number {
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    return Math.atan2(-d.z, d.x);
  }

  update(target: CameraTarget, dt: number) {
    const first = !this.initialized;
    this.initialized = true;
    const k = first ? 1 : dampFactor(10, dt);
    this.smoothedTarget.lerp(target.position, first ? 1 : dampFactor(14, dt));
    const tgt = this.smoothedTarget;

    if (this.showcase) {
      this.showcaseAngle += dt * this.showcaseSpeed;
      const r = this.showcaseRadius;
      this.camera.position.set(tgt.x + Math.cos(this.showcaseAngle) * r, this.showcaseHeight, tgt.z + Math.sin(this.showcaseAngle) * r);
      this.camera.lookAt(tgt.x, 0.25, tgt.z);
      return;
    }

    switch (this.mode) {
      case 'driver': {
        // Driver stands still and turns their head to follow the robot.
        this.camera.position.copy(this.driverEye);
        const desired = new THREE.Vector3(tgt.x, 0.25, tgt.z);
        if (first) this.lookAt.copy(desired);
        else this.lookAt.lerp(desired, dampFactor(6, dt));
        this.camera.lookAt(this.lookAt);
        break;
      }
      case 'chase': {
        // Follow behind the robot with a slight lag on yaw so turning feels weighty.
        const desiredYaw = target.yaw;
        let dy = desiredYaw - this.chaseYaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        this.chaseYaw += first ? dy : dy * dampFactor(5, dt);
        const yaw = this.chaseYaw + this.chaseYawOffset;
        const horiz = this.chaseDist * Math.cos(this.chasePitch);
        const pos = new THREE.Vector3(tgt.x - Math.cos(yaw) * horiz, 0.3 + this.chaseDist * Math.sin(this.chasePitch), tgt.z + Math.sin(yaw) * horiz);
        if (first) this.camera.position.copy(pos);
        else this.camera.position.lerp(pos, k);
        this.camera.lookAt(tgt.x + Math.cos(yaw) * 0.8, 0.35, tgt.z - Math.sin(yaw) * 0.8);
        break;
      }
      case 'broadcast': {
        // High camera on the audience side tracking along the field.
        const pos = new THREE.Vector3(clamp(tgt.x * 0.8, -6.5, 6.5), 6.2, 9.2);
        if (first) this.camera.position.copy(pos);
        else this.camera.position.lerp(pos, dampFactor(3, dt));
        const look = new THREE.Vector3(tgt.x, 0, tgt.z * 0.6);
        if (first) this.lookAt.copy(look);
        else this.lookAt.lerp(look, dampFactor(4, dt));
        this.camera.lookAt(this.lookAt);
        break;
      }
      case 'orbit': {
        // Keep the orbit target glued to the robot while preserving the user's view offset.
        const delta = new THREE.Vector3(tgt.x, 0.3, tgt.z).sub(this.orbit.target);
        this.orbit.target.add(delta);
        this.camera.position.add(delta);
        this.orbit.update();
        break;
      }
    }
  }
}
