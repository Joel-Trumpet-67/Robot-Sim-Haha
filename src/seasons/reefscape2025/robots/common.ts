import * as THREE from 'three';
import { inches } from '../../../util/units';
import { M, circle, plate, roundedRect, tube } from '../../../robot/parts';
import { rollerSet } from '../../../robot/kit';
import type { RobotModel } from '../../../robot/RobotModel';
import { ALGAE, CORAL } from '../pieces';
import type { RobotDefinition } from '../../../robot/types';
import type { ReefMech } from '../mechanisms';

export const BUMPER_T = inches(3.25);
export const BUMPER_BOTTOM = inches(1.5);
export const BUMPER_TOP = inches(6);

/** CORAL shown in an end effector, lying sideways (across the robot). */
export function heldCoral(m: RobotModel, parent: THREE.Object3D, x: number, y: number) {
  const c = CORAL.createMesh();
  c.rotation.x = Math.PI / 2;
  c.position.set(x, y, 0);
  parent.add(c);
  m.addHeld('coral', c);
}

export function heldAlgae(m: RobotModel, parent: THREE.Object3D, x: number, y: number) {
  const a = ALGAE.createMesh();
  a.position.set(x, y, 0);
  parent.add(a);
  m.addHeld('algae', a);
}

/** Box end effector: pocketed side plates + two rollers ('effector') + held CORAL. */
export function coralEffector(m: RobotModel, parent: THREE.Object3D, s: { x: number; y: number; width: number; plate: number; roller: number; tilt?: number }) {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, 0);
  g.rotation.z = s.tilt ?? 0;
  parent.add(g);
  for (const z of [s.width / 2, -s.width / 2]) {
    const p = plate(
      [
        [-inches(3), -inches(2.5)],
        [inches(5), -inches(2.5)],
        [inches(6.5), inches(1)],
        [inches(4), inches(3.5)],
        [-inches(3), inches(3.5)],
      ],
      [circle(inches(1.5), inches(0.5), inches(0.9), 12)],
      inches(0.19),
      M.anodized(s.plate),
    );
    p.position.z = z;
    g.add(p);
  }
  rollerSet(m, g, 'effector', [[inches(4.5), inches(2.2)], [inches(4.5), -inches(1.6)]], s.width - inches(0.5), [s.roller]);
  heldCoral(m, g, inches(2), inches(0.3));
  return g;
}

/** Pair of compliant wheels on a short arm for ALGAE ('effector'), with a held ALGAE ball. */
export function algaeWheels(m: RobotModel, parent: THREE.Object3D, s: { x: number; y: number; width: number; color: number; ballX: number; ballY: number }) {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, 0);
  parent.add(g);
  for (const z of [s.width / 2, -s.width / 2]) {
    const arm = plate(roundedRect(inches(4), 0, inches(10), inches(2), inches(0.8)), [circle(inches(2), 0, inches(0.5), 10), circle(inches(6), 0, inches(0.5), 10)], inches(0.19), M.anodized(s.color));
    arm.position.z = z;
    g.add(arm);
  }
  rollerSet(m, g, 'effector', [[inches(8.5), 0]], s.width, [0x2a2a2a], [true]);
  heldAlgae(m, g, s.ballX, s.ballY);
  return g;
}

/** Polycarbonate V funnel (CORAL STATION loading) with a tube frame. */
export function funnel(m: RobotModel, s: { x: number; y: number; width: number; color: number }) {
  const g = new THREE.Group();
  g.position.set(s.x, s.y, 0);
  m.root.add(g);
  for (const sz of [1, -1]) {
    const pc = plate(roundedRect(0, 0, inches(9), inches(7), inches(0.4)), [], inches(0.12), M.polycarb(), 0);
    pc.rotation.y = sz * 0.55;
    pc.position.set(inches(1.5), inches(3), sz * (s.width / 2 - inches(2)));
    g.add(pc);
  }
  const lip = tube(s.width, inches(1), inches(1), s.color);
  lip.rotation.y = Math.PI / 2;
  lip.position.set(inches(5), inches(6.5), 0);
  g.add(lip);
  return g;
}

/** Deep-cage climber: guide rails + sliding hook plate (slide 'climber'). */
export function cageHook(m: RobotModel, s: { x: number; deck: number; height: number; travel: number; color: number }) {
  for (const z of [inches(3), -inches(3)]) {
    const t = tube(s.height, inches(1), inches(1), s.color);
    t.rotation.z = Math.PI / 2;
    t.position.set(s.x, s.deck + s.height / 2, z);
    m.root.add(t);
  }
  const hook = new THREE.Group();
  const p = plate(
    [
      [-inches(1), 0],
      [inches(1), 0],
      [inches(1), inches(4)],
      [inches(3.5), inches(6)],
      [inches(3.5), inches(8)],
      [-inches(1), inches(5)],
    ],
    [circle(0, inches(2), inches(0.5), 10)],
    inches(0.25),
    M.anodized(s.color),
  );
  hook.add(p);
  const p2 = p.clone();
  p2.position.z = inches(2.5);
  const p3 = p.clone();
  p3.position.z = -inches(2.5);
  hook.add(p2, p3);
  hook.position.set(s.x, s.deck + s.height - inches(4), 0);
  m.root.add(hook);
  m.addSlide('climber', hook, s.travel);
}

/** Reference note shown on the robot card (sources are listed in docs/ROBOT_REFERENCES.md). */
export const modeledOn = (team: string, name?: string) =>
  `Modeled on Team ${team}'s 2025 robot${name ? ` ${name}` : ''} from public photos and team media (sources in docs/ROBOT_REFERENCES.md). Simplified for the game; not an exact reproduction.`;

/** Fill in the REEFSCAPE-wide fields of a robot definition. */
export function def2025(d: Omit<RobotDefinition<ReefMech>, 'season' | 'bumperThickness' | 'bumperBottom' | 'bumperTop'>): RobotDefinition<ReefMech> {
  return { season: 'reefscape-2025', bumperThickness: BUMPER_T, bumperBottom: BUMPER_BOTTOM, bumperTop: BUMPER_TOP, ...d };
}

/** Standard front capture box. */
export const frontIntake = (len: number, wid: number, reach = 0.24) => ({ xMin: len / 2 + BUMPER_T - 0.06, xMax: len / 2 + BUMPER_T + reach, halfWidth: wid / 2 - inches(1.5) });

/** Rectangular tube-truss arm along +x (four chords, cross members and diagonals). */
export function boxTruss(parent: THREE.Object3D, length: number, w: number, h: number, color: number) {
  const g = new THREE.Group();
  parent.add(g);
  const mat = M.anodized(color);
  const r = inches(0.5);
  const bar = (a: THREE.Vector3, b: THREE.Vector3) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true;
    g.add(m);
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const [y, z] of [
    [h / 2, w / 2],
    [h / 2, -w / 2],
    [-h / 2, w / 2],
    [-h / 2, -w / 2],
  ])
    bar(V(0, y, z), V(length, y, z));
  const n = Math.max(2, Math.round(length / inches(6)));
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * length;
    bar(V(x, h / 2, w / 2), V(x, h / 2, -w / 2));
    bar(V(x, -h / 2, w / 2), V(x, -h / 2, -w / 2));
    bar(V(x, h / 2, w / 2), V(x, -h / 2, w / 2));
    bar(V(x, h / 2, -w / 2), V(x, -h / 2, -w / 2));
    if (i < n) {
      const x2 = ((i + 1) / n) * length;
      bar(V(x, (i % 2 ? 1 : -1) * (h / 2), w / 2), V(x2, (i % 2 ? -1 : 1) * (h / 2), w / 2));
      bar(V(x, (i % 2 ? 1 : -1) * (h / 2), -w / 2), V(x2, (i % 2 ? -1 : 1) * (h / 2), -w / 2));
    }
  }
  return g;
}

/** Square lattice tower (vertical), base at (x, y0, z). */
export function latticeTower(parent: THREE.Object3D, x: number, y0: number, z: number, height: number, size: number, color: number) {
  const g = boxTruss(parent, height, size, size, color);
  g.rotation.z = Math.PI / 2;
  g.position.set(x, y0, z);
  return g;
}
