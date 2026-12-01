import * as THREE from 'three';
import { inches, LB } from '../../util/units';
import { MOTORS } from '../drivetrain/MotorModel';
import type { SwerveConfig } from '../drivetrain/SwerveDrivetrain';
import { RobotModel, axleCylinder, box, mats, numberTexture } from '../RobotModel';
import type { RobotDefinition } from '../types';
import type { Alliance } from '../../seasons/types';

/*
 * KESTREL — an original example robot from the fictional Team 24601 "Ironbark Robotics".
 * Built to the 2024 CRESCENDO rules: 27" x 27" frame, L2 Kraken swerve, under-28" profile
 * so it can drive under the STAGE.
 */

const FRAME = inches(27);
const MODULE_INSET = inches(2.625);
const MOD = FRAME / 2 - MODULE_INSET;
const WHEEL_R = inches(2);
const BUMPER_T = inches(3.25);
const BUMPER_BOTTOM = inches(0.75);
const BUMPER_TOP = inches(5.75);

const drivetrain: SwerveConfig = {
  kind: 'swerve',
  // FL, FR, BL, BR (robot frame: +x forward, +y left)
  modules: [
    { x: MOD, y: MOD },
    { x: MOD, y: -MOD },
    { x: -MOD, y: MOD },
    { x: -MOD, y: -MOD },
  ],
  driveMotor: MOTORS.krakenX60,
  driveRatio: 6.75,
  wheelRadius: WHEEL_R,
  driveCurrentLimit: 70,
  steerRate: 20,
  wheelMu: 1.1,
  maxOmega: 2.25 * Math.PI,
};

const COLORS = { primary: 0x17b3a3, accent: 0xf2b134, frame: 0x2a2d31 };

function buildModel(alliance: Alliance): RobotModel {
  const model = new RobotModel();
  const R = model.root;
  const alu = mats.aluminum();
  const frameMat = mats.anodized(COLORS.frame);
  const tealMat = mats.anodized(COLORS.primary);
  const goldMat = mats.anodized(COLORS.accent);
  const black = mats.plastic(0x141518);
  const rubber = mats.rubber();
  const poly = mats.polycarb();

  // --- Chassis -------------------------------------------------------------------------------
  const railH = inches(1);
  const railW = inches(2);
  const railY = inches(1.75);
  R.add(box(FRAME, railH, railW, frameMat, 0, railY, FRAME / 2 - railW / 2));
  R.add(box(FRAME, railH, railW, frameMat, 0, railY, -FRAME / 2 + railW / 2));
  R.add(box(railW, railH, FRAME - 2 * railW, frameMat, FRAME / 2 - railW / 2, railY, 0));
  R.add(box(railW, railH, FRAME - 2 * railW, frameMat, -FRAME / 2 + railW / 2, railY, 0));
  // Cross rails and belly pan
  R.add(box(railW, railH, FRAME - 2 * railW, frameMat, -0.05, railY, 0));
  R.add(box(FRAME - 0.02, 0.004, FRAME - 0.02, mats.plastic(0x2c2f34), 0, railY - railH / 2 - 0.002, 0));

  // --- Bumpers -------------------------------------------------------------------------------
  const bumperH = BUMPER_TOP - BUMPER_BOTTOM;
  const bumperY = BUMPER_BOTTOM + bumperH / 2;
  const fabric = new THREE.MeshStandardMaterial({ color: 0x1d4fbf, roughness: 0.92, metalness: 0 });
  model.registerBumperMaterial(fabric);
  const outer = FRAME + 2 * BUMPER_T;
  const fb = (x: number) => box(BUMPER_T, bumperH, outer, fabric, x, bumperY, 0);
  const side = (z: number) => box(FRAME, bumperH, BUMPER_T, fabric, 0, bumperY, z);
  R.add(fb(FRAME / 2 + BUMPER_T / 2), fb(-FRAME / 2 - BUMPER_T / 2));
  R.add(side(FRAME / 2 + BUMPER_T / 2), side(-FRAME / 2 - BUMPER_T / 2));
  // Rounded-looking top/bottom seams
  const seam = mats.plastic(0x0e0f11);
  R.add(box(outer + 0.004, 0.006, outer + 0.004, seam, 0, BUMPER_BOTTOM + 0.003, 0));
  // Team number decals on both sides and the back
  const numTex = numberTexture('24601');
  const decalMat = new THREE.MeshBasicMaterial({ map: numTex, transparent: true, depthWrite: false });
  const decal = (x: number, z: number, ry: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), decalMat);
    p.position.set(x, bumperY, z);
    p.rotation.y = ry;
    p.castShadow = false;
    R.add(p);
  };
  decal(0, outer / 2 + 0.002, 0); // right side (+Z)
  decal(0, -outer / 2 - 0.002, Math.PI); // left side
  decal(-outer / 2 - 0.002, 0, -Math.PI / 2); // back

  // --- Swerve modules ------------------------------------------------------------------------
  for (const m of drivetrain.modules) {
    const mx = m.x;
    const mz = -m.y;
    const top = new THREE.Group();
    top.position.set(mx, 0, mz);
    // Fixed module plate and the two motors on top
    top.add(box(inches(4.6), inches(0.25), inches(4.6), alu, 0, inches(2.6), 0));
    const kraken = (dx: number, dz: number) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(inches(1.2), inches(1.2), inches(2.4), 20), black);
      body.position.y = inches(2.6) + inches(1.2);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(inches(1.05), inches(1.2), inches(0.25), 20), alu);
      cap.position.y = inches(2.6) + inches(2.5);
      g.add(body, cap);
      g.position.set(dx, 0, dz);
      return g;
    };
    top.add(kraken(inches(-0.9) * Math.sign(mx), 0));
    top.add(kraken(inches(1.1) * Math.sign(mx), inches(1.1) * Math.sign(mz)));
    // Rotating part: fork + wheel
    const pivot = new THREE.Group();
    const fork = mats.anodized(0x3a3f46);
    pivot.add(box(inches(3.6), inches(0.2), inches(2.4), fork, 0, inches(2.35), 0));
    pivot.add(box(inches(2.2), inches(2.3), inches(0.2), fork, 0, inches(1.2) + WHEEL_R * 0.3, inches(1.0)));
    pivot.add(box(inches(2.2), inches(2.3), inches(0.2), fork, 0, inches(1.2) + WHEEL_R * 0.3, -inches(1.0)));
    const wheel = new THREE.Group();
    wheel.position.y = WHEEL_R;
    wheel.add(axleCylinder(WHEEL_R, inches(1.5), rubber, 28));
    const hub = axleCylinder(WHEEL_R * 0.62, inches(1.55), goldMat, 6);
    wheel.add(hub);
    // Tread marks so the spin is visible
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const t = box(inches(0.25), inches(0.08), inches(1.52), mats.plastic(0x444444), Math.cos(a) * WHEEL_R, Math.sin(a) * WHEEL_R, 0);
      t.rotation.z = a + Math.PI / 2;
      wheel.add(t);
    }
    pivot.add(wheel);
    top.add(pivot);
    R.add(top);
    model.modules.push({ pivot, wheel });
  }

  // --- Electronics ---------------------------------------------------------------------------
  const elecY = railY + railH / 2;
  R.add(box(inches(7), inches(6.6), inches(3), black, -0.17, elecY + inches(3.3), 0)); // battery
  R.add(box(inches(0.6), inches(0.6), inches(1.2), mats.plastic(0xc0392b), -0.17, elecY + inches(6.9), inches(0.8)));
  R.add(box(inches(7), inches(1), inches(5.7), mats.plastic(0xeeeeee), 0.05, elecY + inches(0.5), 0.12)); // roboRIO
  R.add(box(inches(6), inches(1.4), inches(4.5), mats.plastic(0x1b1b1b), 0.05, elecY + inches(0.7), -0.12)); // PDH
  R.add(box(inches(4), inches(1.2), inches(3), mats.plastic(0xf4f4f4), -0.02, elecY + inches(0.6), -0.02)); // radio

  // --- Intake (front, under/over bumper roller intake) ---------------------------------------
  const intake = new THREE.Group();
  intake.position.set(FRAME / 2 - inches(1), 0, 0);
  const plateW = inches(0.25);
  for (const z of [-FRAME / 2 + inches(1.2), FRAME / 2 - inches(1.2)]) {
    const p = box(inches(11), inches(3), plateW, tealMat, inches(3.5), inches(6), z);
    p.rotation.z = -0.35;
    intake.add(p);
  }
  const rollerLen = FRAME - inches(2.6);
  const roller = (x: number, y: number, color: number) => {
    const r = axleCylinder(inches(1), rollerLen, mats.plastic(color), 18);
    r.position.set(x, y, 0);
    return r;
  };
  intake.add(roller(inches(8.5), inches(4.0), 0x2f8f3a));
  intake.add(roller(inches(5.8), inches(5.0), 0xe8641c));
  intake.add(roller(inches(2.5), inches(6.7), 0xe8641c));
  R.add(intake);

  // --- Indexer + Shooter (fires toward the back of the robot) --------------------------------
  const shooter = new THREE.Group();
  shooter.position.set(-inches(2), inches(9.5), 0);
  shooter.rotation.z = -0.62; // pivot angle: back end raised, fires up and out the back
  const cheek = (z: number) => {
    const g = box(inches(15), inches(7), inches(0.25), alu, -inches(4), inches(3), z);
    return g;
  };
  shooter.add(cheek(inches(7.6)), cheek(-inches(7.6)));
  for (const [x, y] of [
    [-inches(9), inches(5.2)],
    [-inches(9), inches(0.8)],
    [-inches(2), inches(3)],
  ]) {
    const f = axleCylinder(inches(2), inches(14.8), mats.plastic(0x2b2b2b), 24);
    f.position.set(x, y, 0);
    shooter.add(f);
    const ring = axleCylinder(inches(2.05), inches(1), goldMat, 24);
    ring.position.set(x, y, 0);
    shooter.add(ring);
  }
  for (const z of [inches(9), -inches(9)]) {
    const mot = axleCylinder(inches(1.2), inches(2.4), black, 20);
    mot.position.set(-inches(9), inches(3), z);
    shooter.add(mot);
  }
  shooter.add(box(inches(15), inches(0.12), inches(15), poly, -inches(4), inches(6.6), 0));
  R.add(shooter);
  // Shooter pivot towers
  for (const z of [inches(8.5), -inches(8.5)]) {
    R.add(box(inches(2), inches(8), inches(1), frameMat, -inches(2), inches(6), z));
  }
  // Pivot motor + gearbox
  const pivotMotor = axleCylinder(inches(1.2), inches(2.4), black, 20);
  pivotMotor.position.set(-inches(2), inches(9.5), inches(10.6));
  R.add(pivotMotor);

  // --- Climber tubes -------------------------------------------------------------------------
  for (const z of [FRAME / 2 - inches(2.5), -FRAME / 2 + inches(2.5)]) {
    R.add(box(inches(1.5), inches(20), inches(1.5), goldMat, -inches(8), inches(12), z));
    R.add(box(inches(1), inches(4), inches(1), alu, -inches(8), inches(23.5), z));
    const hook = box(inches(2.5), inches(0.6), inches(1), alu, -inches(6.8), inches(25.2), z);
    R.add(hook);
  }

  // --- LED strips (team color) ---------------------------------------------------------------
  const led = mats.glow(COLORS.primary, 1.8);
  R.add(box(FRAME - inches(6), inches(0.3), inches(0.4), led, 0, BUMPER_TOP + inches(0.3), FRAME / 2 + inches(0.1)));
  R.add(box(FRAME - inches(6), inches(0.3), inches(0.4), led, 0, BUMPER_TOP + inches(0.3), -FRAME / 2 - inches(0.1)));

  model.setAlliance(alliance);
  model.finalize();
  // Decals shouldn't cast shadows
  R.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material === decalMat) o.castShadow = false;
  });
  return model;
}

export const kestrel: RobotDefinition = {
  id: 'kestrel-24601',
  teamNumber: '24601',
  teamName: 'Ironbark Robotics',
  robotName: 'Kestrel',
  summary: 'A compact, low-slung swerve bot that fits under the STAGE and shoots from the subwoofer or the podium.',
  mechanisms: [
    { name: 'Swerve drive', description: 'Four L2 Kraken X60 modules, 6.75:1, 4" wheels', functional: true },
    { name: 'Over-bumper intake', description: 'Full-width roller intake for ground NOTES', functional: false },
    { name: 'Pivoting shooter', description: 'Dual flywheel shooter on an adjustable pivot', functional: false },
    { name: 'Telescoping climber', description: 'Twin hooks for the STAGE chain', functional: false },
  ],
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(26),
  mass: 125 * LB + 15 * LB, // robot + bumpers & battery
  colors: COLORS,
  season: 'crescendo-2024',
  buildModel,
};
