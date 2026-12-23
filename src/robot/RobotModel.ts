import * as THREE from 'three';
import type { WheelTelemetry } from './drivetrain/Drivetrain';
import type { Alliance } from '../seasons/types';

interface Roller {
  obj: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  ratio: number;
}

/** Bumper cloth (dyed Cordura): a deep royal blue and a true red, not screen-saturated primaries. */
export const BUMPER_BLUE = 0x1b42aa;
export const BUMPER_RED = 0xb5161e;

interface Slide {
  obj: THREE.Object3D;
  base: THREE.Vector3;
  axis: THREE.Vector3;
  travel: number;
}

/**
 * Visual representation of a robot. Local frame: +X forward, +Y up, +Z to the robot's right
 * (field-left is -Z). Origin at the center of the frame on the carpet.
 *
 * Robots register named animation handles (rollers, pivots, slides, held pieces); season
 * mechanism systems drive them by name, so any season can animate any robot it built.
 */
export class RobotModel {
  readonly root = new THREE.Group();
  /** Drive wheels: pivot (azimuth; null for fixed wheels) and spinning wheel node. */
  readonly modules: { pivot: THREE.Object3D | null; wheel: THREE.Object3D }[] = [];
  private bumperMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly rollers = new Map<string, Roller[]>();
  private readonly pivots = new Map<string, { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; sign: number; offset: number }>();
  private readonly slides = new Map<string, Slide[]>();
  private readonly held = new Map<string, THREE.Object3D[]>();
  private readonly drivers = new Map<string, ((v: number) => void)[]>();

  constructor() {
    this.root.name = 'robot';
  }

  registerBumperMaterial(m: THREE.MeshStandardMaterial) {
    this.bumperMaterials.push(m);
  }

  setAlliance(alliance: Alliance) {
    for (const m of this.bumperMaterials) m.color.set(alliance === 'blue' ? BUMPER_BLUE : BUMPER_RED);
  }

  /**
   * Spinning parts: axle along the object's local Z unless `axis` says otherwise; `ratio` scales the
   * group's speed (parts of one mechanism geared differently, negative = the other way).
   */
  addRoller(group: string, obj: THREE.Object3D, { axis = 'z', ratio = 1 }: Partial<Omit<Roller, 'obj'>> = {}) {
    if (!this.rollers.has(group)) this.rollers.set(group, []);
    this.rollers.get(group)!.push({ obj, axis, ratio });
  }

  /** Rotating joint: angle applied about `axis` as sign * angle + offset. */
  addPivot(name: string, obj: THREE.Object3D, axis: 'x' | 'y' | 'z' = 'z', sign = 1) {
    this.pivots.set(name, { obj, axis, sign, offset: obj.rotation[axis] });
  }

  /** Linear stage: position = base + axis * travel * t (t in 0..1). Several objects per group (cascades). */
  addSlide(group: string, obj: THREE.Object3D, travel: number, axis = new THREE.Vector3(0, 1, 0)) {
    if (!this.slides.has(group)) this.slides.set(group, []);
    this.slides.get(group)!.push({ obj, base: obj.position.clone(), axis: axis.clone().normalize(), travel });
  }

  /** Object shown while the robot holds a piece of `type` (several allowed, e.g. FUEL in a hopper). */
  addHeld(type: string, obj: THREE.Object3D) {
    if (!this.held.has(type)) this.held.set(type, []);
    this.held.get(type)!.push(obj);
    obj.visible = false;
  }

  /**
   * Named scalar driver for compound motion (four-bar links, a hopper wall riding on an intake,
   * a lifting floor). The mechanism sets the value; the robot's builder decides what moves.
   */
  addDriver(name: string, fn: (v: number) => void) {
    if (!this.drivers.has(name)) this.drivers.set(name, []);
    this.drivers.get(name)!.push(fn);
  }

  drive(name: string, v: number) {
    const list = this.drivers.get(name);
    if (list) for (const fn of list) fn(v);
  }

  hasDriver(name: string) {
    return this.drivers.has(name);
  }

  hasPivot(name: string) {
    return this.pivots.has(name);
  }

  hasSlide(group: string) {
    return this.slides.has(group);
  }

  spin(group: string, speed: number, dt: number) {
    const list = this.rollers.get(group);
    if (list) for (const r of list) r.obj.rotation[r.axis] += speed * r.ratio * dt;
  }

  setPivot(name: string, angle: number) {
    const p = this.pivots.get(name);
    if (p) p.obj.rotation[p.axis] = p.offset + p.sign * angle;
  }

  /** t in 0..1; cascade stages each travel their own share. */
  setSlide(group: string, t: number) {
    const list = this.slides.get(group);
    if (!list) return;
    for (const s of list) s.obj.position.copy(s.base).addScaledVector(s.axis, s.travel * t);
  }

  /** Show `count` of the held-piece visuals registered for `type`. */
  showHeld(type: string, count: number) {
    const list = this.held.get(type);
    if (list) list.forEach((o, i) => (o.visible = i < count));
  }

  updateWheels(wheels: WheelTelemetry[]) {
    wheels.forEach((w, i) => {
      const m = this.modules[i];
      if (!m) return;
      if (m.pivot) m.pivot.rotation.y = w.angle;
      m.wheel.rotation.z = -w.spin;
    });
  }

  finalize() {
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = !o.userData.noShadow;
        o.receiveShadow = true;
      }
    });
  }
}

/** Bumper number decal texture (white digits on transparent background). */
export function numberTexture(text: string, color = '#ffffff'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = color;
  ctx.font = 'bold 104px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
