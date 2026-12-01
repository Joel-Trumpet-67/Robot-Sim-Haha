import * as THREE from 'three';
import { inches } from '../../../util/units';
import { M, plate, roundedRect, tube } from '../../../robot/parts';
import type { RobotModel } from '../../../robot/RobotModel';
import type { RobotDefinition } from '../../../robot/types';
import { netMaterial } from '../../../field/details';
import { zCylinder, type P2 } from '../../../robot/parts';
import { FUEL_R } from '../constants';
import type { RebuiltMech } from '../mechanisms';

export const BUMPER_T = inches(3.25);
export const BUMPER_BOTTOM = inches(1.5);
export const BUMPER_TOP = inches(6);

const fuelGeo = new THREE.SphereGeometry(FUEL_R, 12, 8);
const fuelMat = new THREE.MeshStandardMaterial({ color: 0xffd21a, roughness: 0.8 });

/**
 * Polycarbonate hopper with a tube frame; 24 FUEL visuals fill it bottom-up (showHeld('fuel')).
 * x0/x1: front/back extent, width (z), floor height and wall height.
 */
export function hopper(m: RobotModel, s: { x0: number; x1: number; width: number; floor: number; height: number; color: number }) {
  const g = new THREE.Group();
  m.root.add(g);
  const len = Math.abs(s.x1 - s.x0);
  const cx = (s.x0 + s.x1) / 2;
  const wallMat = M.polycarb();
  const side = (w: number, h: number, x: number, z: number, ry: number) => {
    const p = plate(roundedRect(0, 0, w, h, inches(0.4)), [], inches(0.12), wallMat, 0);
    p.position.set(x, s.floor + h / 2, z);
    p.rotation.y = ry;
    g.add(p);
  };
  side(len, s.height, cx, s.width / 2, 0);
  side(len, s.height, cx, -s.width / 2, 0);
  side(s.width, s.height, s.x0, 0, Math.PI / 2);
  side(s.width, s.height, s.x1, 0, Math.PI / 2);
  for (const z of [s.width / 2, -s.width / 2]) {
    for (const y of [s.floor + s.height, s.floor]) {
      const t = tube(len, inches(1), inches(1), s.color);
      t.position.set(cx, y, z);
      g.add(t);
    }
  }
  // FUEL inside: 24 balls in layers
  const nx = Math.max(2, Math.floor(len / (FUEL_R * 2.1)));
  const nz = Math.max(2, Math.floor(s.width / (FUEL_R * 2.1)));
  let k = 0;
  for (let layer = 0; layer < 4 && k < 24; layer++) {
    for (let i = 0; i < nx && k < 24; i++) {
      for (let j = 0; j < nz && k < 24; j++) {
        const b = new THREE.Mesh(fuelGeo, fuelMat);
        b.position.set(Math.min(s.x0, s.x1) + FUEL_R * 1.1 + i * FUEL_R * 2.05, s.floor + FUEL_R + layer * FUEL_R * 1.8, -s.width / 2 + FUEL_R * 1.1 + j * FUEL_R * 2.05 + (layer % 2) * FUEL_R * 0.5);
        g.add(b);
        m.addHeld('fuel', b);
        k++;
      }
    }
  }
  return g;
}

/** Reference note shown on the robot card (sources are listed in docs/ROBOT_REFERENCES.md). */
export const modeledOn = (team: string, name?: string) =>
  `Modeled on Team ${team}'s 2026 robot${name ? ` ${name}` : ''} from public photos and team media (sources in docs/ROBOT_REFERENCES.md). Simplified for the game; not an exact reproduction.`;

/** Fill in the REBUILT-wide fields of a robot definition. */
export function def2026(d: Omit<RobotDefinition<RebuiltMech>, 'season' | 'bumperThickness' | 'bumperBottom' | 'bumperTop'>): RobotDefinition<RebuiltMech> {
  return { season: 'rebuilt-2026', bumperThickness: BUMPER_T, bumperBottom: BUMPER_BOTTOM, bumperTop: BUMPER_TOP, ...d };
}

export const frontIntake = (len: number, wid: number, reach = 0.26) => ({ xMin: len / 2 + BUMPER_T - 0.06, xMax: len / 2 + BUMPER_T + reach, halfWidth: wid / 2 - inches(1) });

/** Max model height for robots that drive under the TRENCH (22.25" clearance). */
export const TRENCH_FIT = inches(21.5);

/** Plate with zig-zag triangular pockets (truss / lattice look), in the x/y plane. */
export function trussPlate(x0: number, x1: number, y0: number, y1: number, mat: THREE.Material, cells = 5, web = inches(0.6)): THREE.Mesh {
  const outline: P2[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  const holes: P2[][] = [];
  const w = (x1 - x0) / cells;
  const lo = y0 + web;
  const hi = y1 - web;
  for (let i = 0; i < cells; i++) {
    const a = x0 + i * w;
    const b = a + w;
    // up-triangle and down-triangle per cell (clockwise for holes)
    holes.push([
      [a + web * 1.2, lo],
      [(a + b) / 2, hi - web * 0.6],
      [b - web * 1.2, lo],
    ]);
    if (i < cells - 1)
      holes.push([
        [(a + b) / 2 + web * 1.2, hi],
        [b + w / 2 - web * 1.2, hi],
        [b, lo + web * 0.6],
      ]);
  }
  return plate(outline, holes, inches(0.12), mat, 0);
}

export interface BoxSpec {
  /** Front / back extents (x0 > x1), width (z), hopper floor height. */
  x0: number;
  x1: number;
  width: number;
  floor: number;
  /** Wall heights above the floor at the front and back (a wedge when they differ). */
  frontH: number;
  backH: number;
  sides: THREE.Material;
  ends?: THREE.Material;
  frame: number;
  /** Black netting over the top opening. */
  net?: boolean;
  /** Leave a hopper end open for a gated dumping outlet. */
  openEnd?: 'front' | 'back';
  /** Chamfered vertical corners (octagonal footprint), size in m. */
  chamfer?: number;
}

/** Box hopper body: walls, corner posts, top rim, optional net, 24 held FUEL visuals. */
export function boxHopper(m: RobotModel, s: BoxSpec) {
  const g = new THREE.Group();
  m.root.add(g);
  const hz = s.width / 2;
  const top = (x: number) => s.floor + s.backH + ((s.frontH - s.backH) * (x - s.x1)) / (s.x0 - s.x1);
  const c = s.chamfer ?? 0;
  for (const z of [hz, -hz]) {
    const p = plate(
      [
        [s.x1 + c, s.floor],
        [s.x0 - c, s.floor],
        [s.x0 - c, top(s.x0 - c)],
        [s.x1 + c, top(s.x1 + c)],
      ],
      [],
      inches(0.12),
      s.sides,
      0,
    );
    p.position.z = z;
    g.add(p);
  }
  for (const end of [
    { x: s.x0, height: s.frontH, open: s.openEnd === 'front' },
    { x: s.x1, height: s.backH, open: s.openEnd === 'back' },
  ]) {
    if (end.open) continue;
    const p = plate(roundedRect(0, end.height / 2, s.width - 2 * c, end.height, inches(0.3)), [], inches(0.12), s.ends ?? s.sides, 0);
    p.rotation.y = Math.PI / 2;
    p.position.set(end.x, s.floor, 0);
    g.add(p);
  }
  if (c > 0) {
    for (const [x, h] of [
      [s.x0, s.frontH],
      [s.x1, s.backH],
    ])
      for (const z of [hz, -hz]) {
        const p = plate(roundedRect(0, h / 2, c * Math.SQRT2, h, inches(0.2)), [], inches(0.12), s.sides, 0);
        p.rotation.y = (Math.sign(x) * Math.sign(z) * Math.PI) / 4 + Math.PI / 2;
        p.position.set(x - Math.sign(x) * (c / 2), s.floor, z - Math.sign(z) * (c / 2));
        g.add(p);
      }
  }
  // Corner posts and top rim
  for (const x of [s.x0 - c, s.x1 + c])
    for (const z of [hz, -hz]) {
      const h = top(x) - s.floor;
      const t = tube(h, inches(1), inches(1), s.frame);
      t.rotation.z = Math.PI / 2;
      t.position.set(x, s.floor + h / 2, z);
      g.add(t);
    }
  const len = s.x0 - s.x1 - 2 * c;
  const slope = Math.atan2(s.frontH - s.backH, s.x0 - s.x1);
  for (const z of [hz, -hz]) {
    const t = tube(len / Math.cos(slope), inches(1), inches(1), s.frame);
    t.rotation.z = slope;
    t.position.set((s.x0 + s.x1) / 2, (top(s.x0) + top(s.x1)) / 2, z);
    g.add(t);
  }
  if (s.net) {
    const net = new THREE.Mesh(new THREE.PlaneGeometry((s.x0 - s.x1) / Math.cos(slope), s.width), netMaterial(0x111214, 0.05, 0.9));
    net.rotation.x = -Math.PI / 2;
    net.rotation.y = slope;
    net.position.set((s.x0 + s.x1) / 2, (top(s.x0) + top(s.x1)) / 2 + inches(0.3), 0);
    const uv = net.geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ((s.x0 - s.x1) / Math.cos(slope)), uv.getY(i) * s.width);
    g.add(net);
  }
  fuelLoad(m, g, s.x0 - inches(2), s.x1 + inches(2), s.width - inches(2), s.floor);
  return g;
}

/** 24 FUEL visuals in layers (shown as the hopper fills). */
export function fuelLoad(m: RobotModel, parent: THREE.Object3D, x0: number, x1: number, width: number, floor: number) {
  const len = Math.abs(x0 - x1);
  const nx = Math.max(2, Math.floor(len / (FUEL_R * 2.1)));
  const nz = Math.max(2, Math.floor(width / (FUEL_R * 2.1)));
  let k = 0;
  for (let layer = 0; layer < 4 && k < 24; layer++)
    for (let i = 0; i < nx && k < 24; i++)
      for (let j = 0; j < nz && k < 24; j++) {
        const b = new THREE.Mesh(fuelGeo, fuelMat);
        b.position.set(Math.min(x0, x1) + FUEL_R * 1.1 + i * FUEL_R * 2.05, floor + FUEL_R + layer * FUEL_R * 1.8, -width / 2 + FUEL_R * 1.1 + j * FUEL_R * 2.05 + (layer % 2) * FUEL_R * 0.5);
        parent.add(b);
        m.addHeld('fuel', b);
        k++;
      }
}

/** Hooded FUEL shooter: side plates, curved hood and a flywheel ('flywheel'). Optional turret ring ('turret'). */
export function hoodShooter(m: RobotModel, s: { x: number; h: number; yaw: number; width: number; plate: number; hood: number; wheel: number; turret?: { r: number; color: number } }) {
  const yawG = new THREE.Group();
  yawG.position.set(s.x, s.h, 0);
  yawG.rotation.y = s.yaw;
  m.root.add(yawG);
  if (s.turret) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(s.turret.r, s.turret.r, inches(1.2), 36), M.anodized(s.turret.color));
    ring.position.y = -inches(0.6);
    yawG.add(ring);
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(s.turret.r * 1.05, s.turret.r * 1.05, inches(0.35), 48), M.alu());
    gear.position.y = -inches(1.3);
    yawG.add(gear);
    m.addPivot('turret', yawG, 'y', 1);
  }
  const R = inches(4.2);
  for (const z of [s.width / 2, -s.width / 2]) {
    const p = plate(
      [
        [-inches(3), 0],
        [inches(4), 0],
        [inches(5.5), inches(5)],
        [inches(1), inches(7.5)],
        [-inches(3), inches(4)],
      ],
      [roundedRect(inches(0.5), inches(3), inches(2.5), inches(2), inches(0.4), true)],
      inches(0.19),
      M.anodized(s.plate),
    );
    p.position.z = z;
    yawG.add(p);
  }
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(R, R, s.width, 20, 1, true, Math.PI * 0.05, Math.PI * 0.6), M.plastic(s.hood, 0.5));
  hood.material.side = THREE.DoubleSide;
  hood.rotation.x = Math.PI / 2;
  hood.position.set(inches(1), inches(3), 0);
  yawG.add(hood);
  const fw = new THREE.Group();
  fw.add(zCylinder(inches(0.5), s.width - inches(0.5), M.alu(), 10));
  for (let i = 0; i < 3; i++) {
    const w = zCylinder(inches(2), inches(1.8), M.plastic(s.wheel, 0.6), 22);
    w.position.z = (i - 1) * (s.width / 3);
    fw.add(w);
  }
  fw.position.set(inches(1), inches(3), 0);
  yawG.add(fw);
  m.addRoller('flywheel', fw);
  return yawG;
}

/** Pair of long rollers across the top (flywheel-style shooters seen from above). */
export function topRollers(m: RobotModel, x: number, h: number, width: number, color: number, gap = inches(5)) {
  for (const dx of [gap / 2, -gap / 2]) {
    const r = new THREE.Group();
    r.add(zCylinder(inches(1.9), width, M.plastic(color, 0.55), 24));
    r.position.set(x + dx, h, 0);
    m.root.add(r);
    m.addRoller('flywheel', r);
  }

  /** Hinged hopper gate for a gravity-fed dumper (pivot 'dumper'). */
  export function dumperGate(m: RobotModel, s: { x: number; h: number; width: number; height: number; color: number }) {
    const gate = new THREE.Group();
    gate.position.set(s.x, s.h, 0);
    m.root.add(gate);
    const panel = plate(roundedRect(0, s.height / 2, s.width, s.height, inches(0.35)), [], inches(0.19), M.anodized(s.color));
    gate.add(panel);
    for (const z of [s.width / 2 - inches(1), -s.width / 2 + inches(1)]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.7), inches(0.7), inches(1.5), 12), M.alu());
      hinge.rotation.x = Math.PI / 2;
      hinge.position.set(0, 0, z);
      gate.add(hinge);
      const brace = tube(Math.hypot(s.height, inches(2.5)), inches(0.65), inches(0.65), s.color);
      brace.rotation.z = Math.atan2(s.height, inches(2.5));
      brace.position.set(-inches(1.25), s.height / 2, z);
      gate.add(brace);
    }
    m.addPivot('dumper', gate, 'z', 1);
  }
}
