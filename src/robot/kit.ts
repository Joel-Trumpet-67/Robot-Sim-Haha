import * as THREE from 'three';
import { inches } from '../util/units';
import { M, bumperRing, chamferRect, circle, motor, plate, roundedRect, spinner, tube, tubeBetween, wheel, zCylinder, type P2 } from './parts';
import { BUMPER_BLUE, RobotModel, numberTexture } from './RobotModel';
import { MOTORS } from './drivetrain/MotorModel';
import type { SwerveConfig } from './drivetrain/SwerveDrivetrain';

/** Standard swerve config for a rectangular frame (modules inset from the corners). */
export function swerveConfig(length: number, width: number, opts: Partial<SwerveConfig> & { inset?: number } = {}): SwerveConfig {
  const inset = opts.inset ?? inches(2.625);
  const mx = length / 2 - inset;
  const my = width / 2 - inset;
  return {
    kind: 'swerve',
    modules: [
      { x: mx, y: my },
      { x: mx, y: -my },
      { x: -mx, y: my },
      { x: -mx, y: -my },
    ],
    driveMotor: MOTORS.krakenX60,
    driveRatio: 6.75,
    wheelRadius: inches(2),
    driveCurrentLimit: 70,
    steerRate: 20,
    wheelMu: 1.1,
    maxOmega: 2.25 * Math.PI,
    ...opts,
  };
}

/*
 * Robot construction kit. Every season's robots are composed from these builders so they share
 * the established modeling style (drilled tube, pocketed plates, fabric bumpers, lathed tires),
 * while proportions, layouts, module styles, mechanisms and colors make each robot distinct.
 * Local frame: +X forward, +Y up, +Z right (robot-left = -Z).
 */

// ---------------------------------------------------------------------------------------------
// Chassis

export interface FrameSpec {
  length: number;
  width: number;
  /** Rail center height (default 2.25"). */
  railY?: number;
  /** Tube color (default bare aluminum). */
  color?: number;
  /** X positions of 2x1 cross members. */
  cross?: number[];
  /** X positions of 1x1 cross members. */
  crossLight?: number[];
  /** Belly pan color (null = none). */
  pan?: number | null;
  /** Chamfered rear (-x) corners: leg length on the frame outline. */
  chamferRear?: number;
}

/** Perimeter frame of 2x1 tube with cross members and belly pan. Returns the deck height. */
export function frame(m: RobotModel, s: FrameSpec): number {
  const R = m.root;
  const railY = s.railY ?? inches(2.25);
  const hl = s.length / 2;
  const hw = s.width / 2;
  const t = inches(2) / 2;
  const col = s.color;
  const c = s.chamferRear ?? 0;
  // Side rails stop at the rear chamfers; a diagonal rail closes each chamfered corner.
  const sideEnd = c > 0 ? -hl + c : -hl;
  R.add(tubeBetween(sideEnd, hw - t, hl, hw - t, railY, inches(1), inches(2), col));
  R.add(tubeBetween(sideEnd, -hw + t, hl, -hw + t, railY, inches(1), inches(2), col));
  R.add(tubeBetween(hl - t, -hw + 2 * t, hl - t, hw - 2 * t, railY, inches(1), inches(2), col));
  const rearHalf = c > 0 ? hw - c : hw - 2 * t;
  R.add(tubeBetween(-hl + t, -rearHalf, -hl + t, rearHalf, railY, inches(1), inches(2), col));
  if (c > 0) {
    // Centerline 1" inside the chamfer line, ends running into the side and rear rails.
    const k = t * (Math.SQRT2 - 1);
    for (const z of [1, -1]) R.add(tubeBetween(-hl + c + k, z * (hw - t), -hl + t, z * (hw - c - k), railY, inches(1), inches(2), col));
  }
  for (const x of s.cross ?? []) R.add(tubeBetween(x, -hw + 2 * t, x, hw - 2 * t, railY, inches(1), inches(2), col));
  for (const x of s.crossLight ?? []) R.add(tubeBetween(x, -hw + 2 * t, x, hw - 2 * t, railY, inches(1), inches(1), col));
  if (s.pan !== null) {
    const outline = c > 0 ? chamferRect(s.length - inches(1), s.width - inches(1), inches(0.5), c - inches(0.5) * (2 - Math.SQRT2)) : roundedRect(0, 0, s.length - inches(1), s.width - inches(1), inches(0.5));
    const pan = plate(outline, [], inches(0.09), M.plastic(s.pan ?? 0x1c1f24, 0.7), 0);
    pan.rotation.x = -Math.PI / 2;
    pan.position.y = railY - inches(0.55);
    R.add(pan);
  }
  return railY + inches(0.5);
}

export interface BumperSpec {
  length: number;
  width: number;
  thickness: number;
  bottom: number;
  top: number;
  number: string;
  /** Number color (CSS). */
  numberColor?: string;
  /** Where to put numbers. */
  numbers?: ('left' | 'right' | 'back' | 'front')[];
  /** Split corners (separate bumper segments). */
  split?: boolean;
  /** Chamfered rear corners: chamfer leg on the bumper's inner outline (the frame it wraps). */
  chamferRear?: number;
}

/** Rounded fabric bumpers (alliance-colored) with stitching and team-number decals. */
export function bumpers(m: RobotModel, s: BumperSpec) {
  const R = m.root;
  const outerL = s.length + 2 * s.thickness;
  const outerW = s.width + 2 * s.thickness;
  const h = s.top - s.bottom;
  // Outer chamfer leg: the inner one grown by the thickness (45° chamfer).
  const ch = s.chamferRear ? s.chamferRear + s.thickness * (2 - Math.SQRT2) : 0;
  const ring = bumperRing(outerL, outerW, s.thickness, h, s.bottom, BUMPER_BLUE, ch);
  m.registerBumperMaterial(ring.material as THREE.MeshStandardMaterial);
  R.add(ring);
  // Stitch line: a thin dark band around the middle of the fabric.
  const stitch = bumperRing(outerL + 0.003, outerW + 0.003, 0.004, 0.004, s.bottom + h * 0.5 - 0.002, 0x0d0f12, ch ? ch + 0.0015 * (2 - Math.SQRT2) : 0);
  stitch.material = M.plastic(0x0d0f12, 0.9);
  R.add(stitch);
  if (s.split) {
    for (const [x, z] of [
      [outerL / 2 - 0.01, outerW / 2 - 0.01],
      [outerL / 2 - 0.01, -outerW / 2 + 0.01],
      [-outerL / 2 + 0.01, outerW / 2 - 0.01],
      [-outerL / 2 + 0.01, -outerW / 2 + 0.01],
    ]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, h * 0.96, 0.03), M.plastic(0x101215, 0.9));
      seam.position.set(x, s.bottom + h / 2, z);
      R.add(seam);
    }
  }
  const tex = numberTexture(s.number, s.numberColor ?? '#ffffff');
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mid = (s.top + s.bottom) / 2;
  const tall = Math.min(0.12, h * 0.85);
  const place = (x: number, z: number, ry: number, w: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, tall), mat);
    p.position.set(x, mid, z);
    p.rotation.y = ry;
    p.userData.noShadow = true;
    R.add(p);
  };
  for (const side of s.numbers ?? ['left', 'right', 'back']) {
    if (side === 'right') place(0, outerW / 2 + 0.003, 0, Math.min(0.5, s.length * 0.62));
    if (side === 'left') place(0, -outerW / 2 - 0.003, Math.PI, Math.min(0.5, s.length * 0.62));
    if (side === 'back') place(-outerL / 2 - 0.003, 0, -Math.PI / 2, Math.min(0.5, s.width * 0.62, (outerW - 2 * ch) * 0.8));
    if (side === 'front') place(outerL / 2 + 0.003, 0, Math.PI / 2, Math.min(0.5, s.width * 0.62));
  }
}

// ---------------------------------------------------------------------------------------------
// Drivetrains

export type ModuleStyle = 'mk4n' | 'mk4i' | 'x2' | 'mk5n';

export interface SwerveSpec {
  style: ModuleStyle;
  wheelR: number;
  railY?: number;
  housing?: number;
  hub?: number;
  motorBody?: number;
  wheelWidth?: number;
}

/** Swerve modules at robot-frame positions (+x forward, +y left), in drivetrain order. */
export function swerveModules(m: RobotModel, positions: { x: number; y: number }[], s: SwerveSpec) {
  const railY = s.railY ?? inches(2.25);
  const top = railY + inches(0.5);
  const housingMat = M.anodized(s.housing ?? 0x30343a);
  const forkMat = M.anodized(0x8d949c);
  const ww = s.wheelWidth ?? inches(1.5);
  for (const pos of positions) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0, -pos.y);
    const sx = Math.sign(pos.x) || 1;
    const sz = Math.sign(-pos.y) || 1;
    // Housing plate by style
    let outline: P2[];
    if (s.style === 'x2') outline = circle(0, 0, inches(2.7), 28).reverse();
    else if (s.style === 'mk5n') outline = roundedRect(0, 0, inches(5.2), inches(4.4), inches(1.6));
    else outline = roundedRect(0, 0, inches(4.9), inches(4.9), inches(0.6));
    const housing = plate(outline, [circle(0, 0, inches(1.5), 20)], inches(0.25), housingMat);
    housing.rotation.x = -Math.PI / 2;
    housing.position.y = top + inches(0.125);
    g.add(housing);
    const addMotor = (x: number, z: number, down = false, body = s.motorBody) => {
      const mo = motor(inches(1.2), inches(2.4), body ?? 0x16181b);
      if (down) {
        mo.rotation.x = Math.PI;
        mo.position.set(x, top - inches(0.1), z);
      } else mo.position.set(x, top + inches(0.25), z);
      g.add(mo);
    };
    if (s.style === 'mk4n') {
      addMotor(-sx * inches(1.1), sz * inches(0.9));
      addMotor(sx * inches(1.1), -sz * inches(0.9));
    } else if (s.style === 'mk4i') {
      // Inverted: motors hang below the plate, top stays flat for low robots.
      addMotor(-sx * inches(1.5), sz * inches(1.4), true);
      addMotor(sx * inches(1.5), -sz * inches(1.4), true);
    } else if (s.style === 'x2') {
      addMotor(0, 0);
      const side = motor(inches(1.0), inches(2), s.motorBody ?? 0x16181b);
      side.rotation.z = (Math.PI / 2) * sx;
      side.position.set(-sx * inches(2.2), top + inches(1.2), 0);
      g.add(side);
    } else {
      addMotor(-sx * inches(1.3), 0);
      addMotor(sx * inches(1.3), 0);
    }
    const enc = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.7), inches(0.7), inches(0.5), 16), M.plastic(s.style === 'x2' ? 0x2f74ff : 0xd94f2b));
    enc.position.set(sx * inches(1.6), top + inches(0.5), sz * inches(1.6));
    if (s.style !== 'x2') g.add(enc);

    const pivot = new THREE.Group();
    const forkSide = (zz: number) => {
      const f = plate(
        [
          [-inches(1.4), top - inches(0.1)],
          [inches(1.4), top - inches(0.1)],
          [inches(0.8), s.wheelR - inches(0.2)],
          [-inches(0.8), s.wheelR - inches(0.2)],
        ],
        [circle(0, top - inches(1.3), inches(0.45), 10)],
        inches(0.19),
        forkMat,
      );
      f.position.z = zz;
      return f;
    };
    pivot.add(forkSide(ww / 2 + inches(0.25)), forkSide(-ww / 2 - inches(0.25)));
    const spin = spinner(wheel(s.wheelR, ww, s.hub ?? 0xf2b134));
    spin.position.y = s.wheelR;
    pivot.add(spin);
    g.add(pivot);
    m.root.add(g);
    m.modules.push({ pivot, wheel: spin });
  }
}

export interface TankSpec {
  trackWidth: number;
  wheelbase: number;
  wheelR: number;
  wheelWidth?: number;
  dropCenter: number;
  hub?: number;
  gearbox?: number;
  railY?: number;
}

/** West-coast 6-wheel drop-center drive. Wheel order matches TankDrivetrain.positions. */
export function tankDrive(m: RobotModel, s: TankSpec) {
  const hw = s.trackWidth / 2;
  const hb = s.wheelbase / 2;
  const ww = s.wheelWidth ?? inches(1.5);
  const railY = s.railY ?? inches(2.25);
  for (const y of [hw, -hw]) {
    // Inner drive rail (2x1 standing up) the wheels cantilever from
    const rail = tube(s.wheelbase + inches(6), inches(2), inches(1));
    rail.position.set(0, railY + inches(0.5), -y + Math.sign(y) * (ww / 2 + inches(0.75)));
    m.root.add(rail);
    for (const x of [hb, 0, -hb]) {
      const sp = spinner(wheel(s.wheelR, ww, s.hub ?? 0x2f74ff));
      sp.position.set(x, s.wheelR + (x === 0 ? 0 : s.dropCenter), -y);
      m.root.add(sp);
      m.modules.push({ pivot: null, wheel: sp });
    }
    // Chain run (visual) along the wheels
    const chain = new THREE.Mesh(new THREE.BoxGeometry(s.wheelbase, inches(0.35), inches(0.3)), M.plastic(0x2a2a2a, 0.5));
    chain.position.set(0, s.wheelR, -y + Math.sign(y) * (ww / 2 + inches(0.3)));
    m.root.add(chain);
    // Gearbox + 2 motors
    const gb = plate(roundedRect(0, 0, inches(5), inches(4), inches(0.8)), [circle(0, 0, inches(0.8), 14)], inches(1.2), M.anodized(s.gearbox ?? 0x3a3f46));
    gb.position.set(0, s.wheelR + inches(1.5), -y + Math.sign(y) * (ww / 2 + inches(2)));
    m.root.add(gb);
    for (const dx of [-inches(1.3), inches(1.3)]) {
      const mo = motor(inches(1.2), inches(2.4));
      mo.rotation.x = (Math.PI / 2) * Math.sign(y);
      mo.position.set(dx, s.wheelR + inches(1.8), -y + Math.sign(y) * (ww / 2 + inches(2.6)));
      m.root.add(mo);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Electronics

export interface ElectronicsSpec {
  deck: number;
  /** Battery position (center) and yaw. */
  battery: [number, number, number?];
  pdh: [number, number];
  rio: [number, number];
  radio: [number, number];
  /** Extra motor controllers/CAN wiring hint color. */
  wire?: number;
  /** Battery laid on its side (3" tall) instead of standing (6.6"), e.g. under a hopper floor. */
  batteryFlat?: boolean;
}

export function electronics(m: RobotModel, s: ElectronicsSpec) {
  const R = m.root;
  const d = s.deck;
  const bat = new THREE.Group();
  bat.add(new THREE.Mesh(new THREE.BoxGeometry(inches(3), inches(6.6), inches(7.1)), M.plastic(0x1a1a1a, 0.5)));
  bat.add(new THREE.Mesh(new THREE.BoxGeometry(inches(3.02), inches(2.2), inches(5)), M.plastic(0xd8b23a, 0.6)));
  const lead = new THREE.Mesh(new THREE.BoxGeometry(inches(1), inches(1), inches(1.2)), M.plastic(0xb3261e));
  lead.position.set(0, inches(3.6), inches(1.8));
  bat.add(lead);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(inches(3.3), inches(0.4), inches(7.3)), M.plastic(0x222222, 0.9));
  strap.position.y = inches(1.5);
  bat.add(strap);
  bat.position.set(s.battery[0], d + (s.batteryFlat ? inches(1.5) : inches(3.3)), s.battery[1]);
  if (s.batteryFlat) bat.rotation.z = Math.PI / 2;
  bat.rotation.y = s.battery[2] ?? 0;
  R.add(bat);
  const pdh = new THREE.Mesh(new THREE.BoxGeometry(inches(6.5), inches(1.5), inches(4.7)), M.plastic(0x202326));
  pdh.position.set(s.pdh[0], d + inches(0.75), s.pdh[1]);
  const rio = new THREE.Mesh(new THREE.BoxGeometry(inches(5.6), inches(1.1), inches(5.6)), M.plastic(0xe9e9e9));
  rio.position.set(s.rio[0], d + inches(0.55), s.rio[1]);
  const radio = new THREE.Mesh(new THREE.BoxGeometry(inches(3.5), inches(1.2), inches(5)), M.plastic(0xf2f2f2));
  radio.position.set(s.radio[0], d + inches(0.6), s.radio[1]);
  const breaker = new THREE.Mesh(new THREE.BoxGeometry(inches(1.6), inches(1.2), inches(1.6)), M.plastic(0xc0392b));
  breaker.position.set(s.pdh[0] - inches(4.5), d + inches(0.6), s.pdh[1]);
  R.add(pdh, rio, radio, breaker);
  // CAN/power wire runs (thin colored tubes) from PDH toward the rio
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.12), inches(0.12), Math.hypot(s.rio[0] - s.pdh[0], s.rio[1] - s.pdh[1]), 6), M.plastic(s.wire ?? 0xf2c230));
  wire.position.set((s.rio[0] + s.pdh[0]) / 2, d + inches(0.2), (s.rio[1] + s.pdh[1]) / 2);
  wire.rotation.z = Math.PI / 2;
  wire.rotation.y = -Math.atan2(s.rio[1] - s.pdh[1], s.rio[0] - s.pdh[0]);
  R.add(wire);
}

// ---------------------------------------------------------------------------------------------
// Mechanisms

/** Rollers along local Z (width) at (x, y) inside `parent`; registers a roller group. */
export function rollerSet(m: RobotModel, parent: THREE.Object3D, group: string, pts: [number, number][], width: number, colors: number[], compliant: boolean[] = []) {
  pts.forEach(([x, y], i) => {
    const g = new THREE.Group();
    g.add(zCylinder(inches(0.5), width, M.alu(), 10));
    const col = colors[i % colors.length];
    if (compliant[i]) {
      const n = Math.max(3, Math.round(width / inches(2.6)));
      for (let k = 0; k < n; k++) {
        const w = zCylinder(inches(1.0), inches(0.9), M.plastic(col, 0.8), 8);
        w.position.z = -width / 2 + inches(1) + (k * (width - inches(2))) / (n - 1);
        g.add(w);
      }
    } else g.add(zCylinder(inches(0.85), width, M.plastic(col, 0.7), 18));
    g.position.set(x, y, 0);
    parent.add(g);
    m.addRoller(group, g);
  });
}

export interface IntakeSpec {
  /** Frame edge x where the intake mounts (positive = front, negative = back). */
  x: number;
  deck: number;
  width: number;
  style: 'over' | 'under';
  plateColor: number;
  rollerColors: number[];
  /** Over-bumper reach beyond the frame (m). */
  reach?: number;
}

/** Ground intake. 'over' pivots over the bumper (registers pivot 'intake'); 'under' is fixed. */
export function groundIntake(m: RobotModel, s: IntakeSpec) {
  const dir = Math.sign(s.x) || 1;
  const wrap = new THREE.Group();
  wrap.position.set(s.x - dir * inches(1), 0, 0);
  wrap.rotation.y = dir > 0 ? 0 : Math.PI;
  m.root.add(wrap);
  const rollerW = s.width - inches(3);
  if (s.style === 'over') {
    const reach = s.reach ?? inches(12.5);
    const arm = new THREE.Group();
    arm.position.y = s.deck + inches(4);
    wrap.add(arm);
    const outline: P2[] = [
      [-inches(1), -inches(1)],
      [inches(1), inches(1)],
      [reach, -inches(2.5)],
      [reach, -inches(5.2)],
      [reach - inches(2), -inches(5.6)],
    ];
    for (const z of [s.width / 2 - inches(0.6), -s.width / 2 + inches(0.6)]) {
      const p = plate(outline, [circle(reach * 0.45, -inches(1.6), inches(0.7), 12)], inches(0.25), M.anodized(s.plateColor));
      p.position.z = z;
      arm.add(p);
    }
    rollerSet(m, arm, 'intake', [
      [reach - inches(0.9), -inches(4.1)],
      [reach * 0.55, -inches(2.2)],
      [inches(1.5), -inches(0.4)],
    ], rollerW, s.rollerColors, [true, false, false]);
    const mo = motor(inches(1.0), inches(2));
    mo.rotation.x = Math.PI / 2;
    mo.position.set(reach * 0.55, -inches(2.2), s.width / 2 + inches(0.4));
    arm.add(mo);
    // Pivot handle: angle 1 = stowed (folded up), 0 = deployed.
    m.addPivot('intake', arm, 'z', 1.25);
  } else {
    // Under-bumper: rollers sit low inside the bumper line, side plates up to the deck.
    for (const z of [s.width / 2 - inches(1.2), -s.width / 2 + inches(1.2)]) {
      const p = plate(
        [
          [inches(2), inches(1.2)],
          [-inches(6), inches(1.2)],
          [-inches(6), s.deck + inches(3)],
          [-inches(1), s.deck + inches(3)],
        ],
        [circle(-inches(3), s.deck - inches(0.5), inches(0.8), 12)],
        inches(0.19),
        M.anodized(s.plateColor),
      );
      p.position.z = z;
      wrap.add(p);
    }
    rollerSet(m, wrap, 'intake', [
      [inches(1.2), inches(1.6)],
      [-inches(1.8), inches(2.6)],
      [-inches(4.8), inches(3.8)],
    ], rollerW - inches(1.5), s.rollerColors, [true, true, false]);
  }
}

export interface ShooterSpec {
  pivotX: number;
  pivotH: number;
  /** Assembly length along the firing direction (m). */
  length: number;
  width: number;
  /** 0 = fires forward, π = fires out the back. */
  yaw: number;
  plateColor: number;
  wheelColors: [number, number];
  /** Number of flywheel rows (2 or 3). */
  rows?: number;
  /** Mount on a turret (registers pivot 'turret'). */
  turret?: boolean;
  /** Attach to this parent instead of the root (e.g. an elevator carriage). */
  parent?: THREE.Object3D;
  /** Custom side-plate outline/holes in the pitch frame (x along the barrel, y up). */
  outline?: P2[];
  holes?: P2[][];
  /** Custom roller axle positions (pitch frame) instead of the default rows. */
  rollers?: [number, number][];
  wheelR?: number;
  wheelWidth?: number;
  wheelsPerRow?: number;
  /** Polycarbonate hood over the wheels (default true). */
  hood?: boolean;
  /** Side-plate material override (e.g. raw aluminum). */
  plateMat?: THREE.Material;
  /** Turret ring radius and how far below the pivot it sits (defaults: 0.55·width, 3"). */
  turretR?: number;
  turretDrop?: number;
}

/** Pivoting flywheel shooter (registers pivot 'shooter' and rollers 'flywheel'). */
export function shooter(m: RobotModel, s: ShooterSpec) {
  const yawG = new THREE.Group();
  yawG.position.set(s.pivotX, s.pivotH, 0);
  yawG.rotation.y = s.yaw;
  (s.parent ?? m.root).add(yawG);
  if (s.turret) {
    const tr = s.turretR ?? s.width * 0.55;
    const drop = s.turretDrop ?? inches(3);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr * 1.08, inches(1.2), 40), M.anodized(0x2b2e33));
    ring.position.y = -drop;
    yawG.add(ring);
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(tr * 1.08, tr * 1.08, inches(0.4), 60), M.alu());
    gear.position.y = -drop - inches(0.7);
    yawG.add(gear);
    const tm = motor(inches(1.0), inches(2));
    tm.position.set(-tr * 0.8, -drop - inches(1.5), tr * 0.8);
    yawG.add(tm);
    m.addPivot('turret', yawG, 'y', 1);
  }
  const pg = new THREE.Group();
  yawG.add(pg);
  const L = s.length;
  const outline: P2[] = s.outline ?? [
    [-inches(1.5), -inches(2.2)],
    [-inches(1.5), inches(2.6)],
    [L - inches(2), inches(4.4)],
    [L + inches(0.6), inches(2.4)],
    [L + inches(0.6), -inches(1.2)],
    [L - inches(2), -inches(2.6)],
  ];
  const holes = s.holes ?? [circle(L * 0.23, 0, inches(1.0)), circle(L * 0.51, inches(0.6), inches(1.15)), circle(L * 0.79, inches(0.9), inches(0.8)), circle(0, 0, inches(0.4), 10)];
  for (const z of [s.width / 2, -s.width / 2]) {
    const p = plate(outline, holes, inches(0.25), s.plateMat ?? M.anodized(s.plateColor));
    p.position.z = z;
    pg.add(p);
  }
  const fwLen = s.width - inches(0.6);
  const rows = s.rows ?? 2;
  const pts: [number, number][] = s.rollers ?? (rows >= 3 ? [[L - inches(2.5), inches(2.9)], [L - inches(2.5), -inches(0.4)], [L * 0.36, inches(0.8)]] : [[L - inches(2.5), inches(2.6)], [L * 0.42, inches(0.4)]]);
  const wr = s.wheelR ?? inches(2);
  const ww = s.wheelWidth ?? inches(1.5);
  for (const [x, y] of pts) {
    const g = new THREE.Group();
    g.add(zCylinder(inches(0.5), fwLen, M.alu(), 10));
    const n = s.wheelsPerRow ?? 4;
    for (let i = 0; i < n; i++) {
      const fw = zCylinder(wr, ww, M.plastic(i % 2 ? s.wheelColors[0] : s.wheelColors[1], 0.6), 22);
      fw.position.z = n === 1 ? 0 : -fwLen / 2 + ww / 2 + inches(0.5) + (i * (fwLen - ww - inches(1))) / (n - 1);
      g.add(fw);
    }
    g.position.set(x, y, 0);
    pg.add(g);
    m.addRoller('flywheel', g);
  }
  for (const z of [s.width / 2 + inches(1.4), -s.width / 2 - inches(1.4)]) {
    const fm = motor(inches(1.2), inches(2.2));
    fm.rotation.x = z > 0 ? Math.PI / 2 : -Math.PI / 2;
    fm.position.set(pts[0][0], pts[0][1] - inches(1.2), z);
    pg.add(fm);
  }
  if (s.hood ?? true) {
    const hood = plate(roundedRect(0, 0, L * 0.9, s.width + inches(0.2), inches(0.4)), [], inches(0.12), M.polycarb(), 0);
    hood.rotation.x = -Math.PI / 2;
    hood.rotation.z = -0.12;
    hood.position.set(L * 0.5, inches(4.6), 0);
    pg.add(hood);
  }
  m.addPivot('shooter', pg, 'z', 1);
  return { yawGroup: yawG, pitchGroup: pg };
}

/** Pivot towers (pocketed plates) supporting a shooter/arm axle at (x, h). */
export function towers(m: RobotModel, x: number, h: number, deck: number, spread: number, color: number) {
  for (const z of [spread / 2, -spread / 2]) {
    const t = plate(
      [
        [x - inches(3.5), deck],
        [x + inches(2.5), deck],
        [x + inches(0.8), h + inches(1.2)],
        [x - inches(1.8), h + inches(1.2)],
      ],
      [circle(x - inches(0.5), deck + (h - deck) * 0.35, inches(1)), circle(x - inches(0.5), h, inches(0.4), 10)],
      inches(0.25),
      M.anodized(color),
    );
    t.position.z = z;
    m.root.add(t);
  }
}

export interface ElevatorSpec {
  x: number;
  deck: number;
  /** Fixed stage height above the deck. */
  height: number;
  width: number;
  stages: number;
  /** Total carriage travel (m). */
  travel: number;
  color: number;
  stageColor?: number;
  /** Lean back from vertical (rad), like many 2025 elevators. */
  tilt?: number;
}

/**
 * Cascade elevator: fixed rails + moving stages registered as slide group 'elevator'.
 * Returns the carriage group (attach the end effector to it).
 */
export function elevator(m: RobotModel, s: ElevatorSpec): THREE.Group {
  const base = new THREE.Group();
  base.position.set(s.x, s.deck, 0);
  base.rotation.z = s.tilt ?? 0;
  m.root.add(base);
  const rail = (h: number, z: number, color: number, w = inches(2), d = inches(1)) => {
    const t = tube(h, w, d, color);
    t.rotation.z = Math.PI / 2;
    t.position.set(0, h / 2, z);
    return t;
  };
  base.add(rail(s.height, s.width / 2, s.color), rail(s.height, -s.width / 2, s.color));
  const topBar = tube(s.width + inches(1), inches(1), inches(2), s.color);
  topBar.rotation.y = Math.PI / 2;
  topBar.position.y = s.height;
  base.add(topBar);
  const axis = new THREE.Vector3(0, 1, 0);
  let parent: THREE.Object3D = base;
  for (let k = 0; k < s.stages; k++) {
    const st = new THREE.Group();
    const inset = (k + 1) * inches(1.1);
    const h = s.height - inches(2) * (k + 1);
    st.add(rail(h, s.width / 2 - inset, s.stageColor ?? s.color, inches(1.5), inches(1)), rail(h, -s.width / 2 + inset, s.stageColor ?? s.color, inches(1.5), inches(1)));
    const bar = tube(s.width - 2 * inset, inches(1), inches(1), s.stageColor ?? s.color);
    bar.rotation.y = Math.PI / 2;
    bar.position.y = h;
    st.add(bar);
    st.position.y = inches(1);
    parent.add(st);
    m.addSlide('elevator', st, s.travel / s.stages, axis);
    parent = st;
  }
  const carriage = new THREE.Group();
  carriage.position.y = inches(2);
  parent.add(carriage);
  // Belt / chain run (visual)
  const belt = new THREE.Mesh(new THREE.BoxGeometry(inches(0.3), s.height * 0.95, inches(0.6)), M.plastic(0x222222, 0.6));
  belt.position.set(-inches(0.8), s.height / 2, s.width / 2 - inches(0.4));
  base.add(belt);
  const mo = motor(inches(1.2), inches(2.4));
  mo.rotation.x = Math.PI / 2;
  mo.position.set(-inches(2), inches(2), s.width / 2 + inches(1.6));
  base.add(mo);
  return carriage;
}

/** Telescoping climber tubes with hooks (slide group 'climber'). */
export function climberTubes(m: RobotModel, s: { x: number; deck: number; zs: number[]; height: number; travel: number; color: number; hook?: boolean }) {
  for (const z of s.zs) {
    const base = tube(s.height, inches(2), inches(1), s.color);
    base.rotation.z = Math.PI / 2;
    base.position.set(s.x, s.deck + s.height / 2, z);
    m.root.add(base);
    const stage = new THREE.Group();
    const inner = tube(s.height - inches(2), inches(1.5), inches(0.75));
    inner.rotation.z = Math.PI / 2;
    stage.add(inner);
    if (s.hook !== false) {
      const hook = plate(
        [
          [-inches(0.6), 0],
          [inches(0.6), 0],
          [inches(0.6), inches(1.8)],
          [inches(2.6), inches(1.8)],
          [inches(2.6), inches(0.6)],
          [inches(3.4), inches(0.6)],
          [inches(3.4), inches(2.6)],
          [-inches(0.6), inches(2.6)],
        ],
        [],
        inches(0.25),
        M.alu(),
      );
      hook.position.set(0, (s.height - inches(2)) / 2 - inches(0.4), 0);
      stage.add(hook);
    }
    stage.position.set(s.x, s.deck + s.height / 2 + inches(1), z);
    m.root.add(stage);
    m.addSlide('climber', stage, s.travel);
  }
}

/** LED strip in a team color. */
export function led(m: RobotModel, x: number, y: number, z: number, length: number, color: number, alongZ = false) {
  const g = alongZ ? new THREE.BoxGeometry(inches(0.3), inches(0.35), length) : new THREE.BoxGeometry(length, inches(0.35), inches(0.3));
  const s = new THREE.Mesh(g, M.glow(color, 2.2));
  s.position.set(x, y, z);
  s.userData.noShadow = true;
  m.root.add(s);
}

/** Polycarbonate panel with a tube frame (side guard, hopper wall). */
export function panel(_m: RobotModel, parent: THREE.Object3D, w: number, h: number, x: number, y: number, z: number, ry = 0, frameColor?: number) {
  const g = new THREE.Group();
  const pc = plate(roundedRect(0, 0, w, h, inches(0.3)), [], inches(0.12), M.polycarb(), 0);
  g.add(pc);
  for (const yy of [h / 2, -h / 2]) {
    const t = tube(w, inches(1), inches(1), frameColor);
    t.position.y = yy;
    g.add(t);
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

export { inches };
