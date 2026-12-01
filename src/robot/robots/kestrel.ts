import * as THREE from 'three';
import { inches, LB } from '../../util/units';
import { MOTORS } from '../drivetrain/MotorModel';
import type { SwerveConfig } from '../drivetrain/SwerveDrivetrain';
import { RobotModel, numberTexture } from '../RobotModel';
import { M, bumperRing, circle, motor, plate, roundedRect, spinner, tube, tubeBetween, wheel, zCylinder, type P2 } from '../parts';
import type { RobotDefinition } from '../types';
import type { Alliance } from '../../seasons/types';
import { NOTE } from '../../seasons/crescendo2024/pieces';

/*
 * KESTREL — original example robot, fictional Team 24601 "Ironbark Robotics".
 * 2024 CRESCENDO: 27"x27" frame, L2 Kraken swerve, over-bumper intake feeding a pivoting
 * dual-flywheel shooter that fires out the back, telescoping climber. Under 28" stowed.
 */

const FRAME = inches(27);
const MODULE_INSET = inches(2.625);
const MOD = FRAME / 2 - MODULE_INSET;
const WHEEL_R = inches(2);
const BUMPER_T = inches(3.25);
const BUMPER_BOTTOM = inches(0.75);
const BUMPER_TOP = inches(5.75);
const RAIL_Y = inches(2.25); // frame rail center height
const PIVOT = { x: -inches(1), y: inches(10.5) };
const SHOOTER_LEN = inches(14);

const drivetrain: SwerveConfig = {
  kind: 'swerve',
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

function swerveModule(model: RobotModel, x: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const top = RAIL_Y + inches(0.5);
  // Module housing plate (rounded square) bolted on top of the frame corner
  const housing = plate(roundedRect(0, 0, inches(4.9), inches(4.9), inches(0.6)), [circle(0, 0, inches(1.6), 20)], inches(0.25), M.anodized(0x30343a));
  housing.rotation.x = -Math.PI / 2;
  housing.position.y = top + inches(0.125);
  g.add(housing);
  // Drive + steer motors on top
  const sx = Math.sign(x);
  const sz = Math.sign(z);
  const m1 = motor();
  m1.position.set(-sx * inches(1.1), top + inches(0.25), sz * inches(0.9));
  const m2 = motor();
  m2.position.set(sx * inches(1.1), top + inches(0.25), -sz * inches(0.9));
  g.add(m1, m2);
  // Encoder puck
  const enc = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.7), inches(0.7), inches(0.5), 16), M.plastic(0xd94f2b));
  enc.position.set(sx * inches(1.4), top + inches(0.5), sz * inches(1.4));
  g.add(enc);

  // Rotating fork + wheel
  const pivot = new THREE.Group();
  const forkMat = M.anodized(0x8d949c);
  const forkSide = (zz: number) => {
    const f = plate(
      [
        [-inches(1.4), top - inches(0.1)],
        [inches(1.4), top - inches(0.1)],
        [inches(0.8), WHEEL_R - inches(0.2)],
        [-inches(0.8), WHEEL_R - inches(0.2)],
      ],
      [circle(0, top - inches(1.3), inches(0.45), 10)],
      inches(0.19),
      forkMat,
    );
    f.position.z = zz;
    return f;
  };
  pivot.add(forkSide(inches(1.0)), forkSide(-inches(1.0)));
  const w = wheel(WHEEL_R, inches(1.5), COLORS.accent);
  const spin = spinner(w);
  spin.position.y = WHEEL_R;
  pivot.add(spin);
  g.add(pivot);
  model.modules.push({ pivot, wheel: spin });
  return g;
}

/** Side plate with triangular/round lightening pockets. Lies in XY, thickness along Z. */
function shooterPlate(): THREE.Mesh {
  const L = SHOOTER_LEN;
  const outline: P2[] = [
    [inches(1.5), -inches(2.2)],
    [inches(1.5), inches(2.6)],
    [-L + inches(2), inches(4.4)],
    [-L - inches(0.6), inches(2.4)],
    [-L - inches(0.6), -inches(1.2)],
    [-L + inches(2), -inches(2.6)],
  ];
  const holes = [circle(-inches(3.2), 0, inches(1.0)), circle(-inches(7.2), inches(0.6), inches(1.15)), circle(-inches(11), inches(0.9), inches(0.8)), circle(0, 0, inches(0.4), 10)];
  return plate(outline, holes, inches(0.25), M.anodized(COLORS.primary));
}

function buildModel(alliance: Alliance): RobotModel {
  const model = new RobotModel();
  const R = model.root;
  const half = FRAME / 2;

  // --- Frame: 2x1 perimeter + cross members ---------------------------------------------------
  const tw = inches(2) / 2;
  R.add(tubeBetween(-half, half - tw, half, half - tw, RAIL_Y));
  R.add(tubeBetween(-half, -half + tw, half, -half + tw, RAIL_Y));
  R.add(tubeBetween(half - tw, -half + 2 * tw, half - tw, half - 2 * tw, RAIL_Y));
  R.add(tubeBetween(-half + tw, -half + 2 * tw, -half + tw, half - 2 * tw, RAIL_Y));
  R.add(tubeBetween(-inches(4), -half + 2 * tw, -inches(4), half - 2 * tw, RAIL_Y));
  R.add(tubeBetween(inches(6), -half + 2 * tw, inches(6), half - 2 * tw, RAIL_Y, inches(1), inches(1)));
  // Belly pan (polycarb-black) with a few pockets
  const pan = plate(roundedRect(0, 0, FRAME - inches(1), FRAME - inches(1), inches(0.5)), [], inches(0.09), M.plastic(0x1c1f24, 0.7), 0);
  pan.rotation.x = -Math.PI / 2;
  pan.position.y = RAIL_Y - inches(0.55);
  R.add(pan);

  // --- Bumpers -------------------------------------------------------------------------------
  const outer = FRAME + 2 * BUMPER_T;
  const bumper = bumperRing(outer, outer, BUMPER_T, BUMPER_TOP - BUMPER_BOTTOM, BUMPER_BOTTOM, 0x1d4fbf);
  model.registerBumperMaterial(bumper.material as THREE.MeshStandardMaterial);
  R.add(bumper);
  const numTex = numberTexture('24601');
  const decalMat = new THREE.MeshBasicMaterial({ map: numTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const bumperMid = (BUMPER_TOP + BUMPER_BOTTOM) / 2;
  const decal = (x: number, z: number, ry: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), decalMat);
    p.position.set(x, bumperMid, z);
    p.rotation.y = ry;
    p.userData.noShadow = true;
    R.add(p);
  };
  decal(0, outer / 2 + 0.003, 0);
  decal(0, -outer / 2 - 0.003, Math.PI);
  decal(-outer / 2 - 0.003, 0, -Math.PI / 2);

  // --- Swerve modules (FL, FR, BL, BR) ---------------------------------------------------------
  for (const m of drivetrain.modules) R.add(swerveModule(model, m.x, -m.y));

  // --- Electronics bay -----------------------------------------------------------------------
  const deck = RAIL_Y + inches(0.5);
  const battery = new THREE.Group();
  battery.add(new THREE.Mesh(new THREE.BoxGeometry(inches(3), inches(6.6), inches(7.1)), M.plastic(0x1a1a1a, 0.5)));
  const label = new THREE.Mesh(new THREE.BoxGeometry(inches(3.02), inches(2.2), inches(5)), M.plastic(0xd8b23a, 0.6));
  battery.add(label);
  const lead = new THREE.Mesh(new THREE.BoxGeometry(inches(1), inches(1), inches(1.2)), M.plastic(0xb3261e));
  lead.position.set(0, inches(3.6), inches(1.8));
  battery.add(lead);
  battery.position.set(-inches(9.2), deck + inches(3.3), inches(6.5));
  R.add(battery);
  const pdh = new THREE.Mesh(new THREE.BoxGeometry(inches(6.5), inches(1.5), inches(4.7)), M.plastic(0x202326));
  pdh.position.set(inches(8), deck + inches(0.75), -inches(7.5));
  const rio = new THREE.Mesh(new THREE.BoxGeometry(inches(5.6), inches(1.1), inches(5.6)), M.plastic(0xe9e9e9));
  rio.position.set(inches(8.5), deck + inches(0.55), inches(7));
  const radio = new THREE.Mesh(new THREE.BoxGeometry(inches(3.5), inches(1.2), inches(5)), M.plastic(0xf2f2f2));
  radio.position.set(-inches(9), deck + inches(0.6), -inches(6.5));
  const breaker = new THREE.Mesh(new THREE.BoxGeometry(inches(1.6), inches(1.2), inches(1.6)), M.plastic(0xc0392b));
  breaker.position.set(-inches(12), deck + inches(0.6), -inches(1));
  R.add(pdh, rio, radio, breaker);

  // --- Over-bumper intake (pivots from the front cross member) --------------------------------
  const intake = new THREE.Group();
  intake.position.set(half - inches(1), RAIL_Y + inches(4.5), 0);
  const armOutline: P2[] = [
    [-inches(1), -inches(1)],
    [inches(1), inches(1)],
    [inches(12.5), -inches(2.5)],
    [inches(12.5), -inches(5.2)],
    [inches(10.5), -inches(5.6)],
  ];
  for (const zz of [half - inches(1.6), -half + inches(1.6)]) {
    const arm = plate(armOutline, [circle(inches(5.5), -inches(1.6), inches(0.7), 12)], inches(0.25), M.anodized(COLORS.primary));
    arm.position.z = zz;
    intake.add(arm);
  }
  const rollerLen = FRAME - inches(3.6);
  const mkRoller = (x: number, y: number, color: number, compliant: boolean) => {
    const g = new THREE.Group();
    g.add(zCylinder(inches(0.5), rollerLen, M.alu(), 10));
    if (compliant) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const cw = zCylinder(inches(1.0), inches(0.9), M.plastic(color, 0.8), 8);
        cw.position.z = -rollerLen / 2 + inches(1) + (i * (rollerLen - inches(2))) / (n - 1);
        g.add(cw);
      }
    } else {
      g.add(zCylinder(inches(0.85), rollerLen, M.plastic(color, 0.7), 18));
    }
    g.position.set(x, y, 0);
    model.intakeRollers.push(g);
    return g;
  };
  intake.add(mkRoller(inches(11.6), -inches(4.1), 0x37b24d, true));
  intake.add(mkRoller(inches(6.5), -inches(2.2), 0xe8641c, false));
  intake.add(mkRoller(inches(1.5), -inches(0.4), 0xe8641c, false));
  const intakeMotor = motor(inches(1.0), inches(2));
  intakeMotor.rotation.x = Math.PI / 2;
  intakeMotor.position.set(inches(6.5), -inches(2.2), half - inches(0.2));
  intake.add(intakeMotor);
  model.intakeDeploy = intake;
  R.add(intake);

  // --- Indexer: tunnel from intake to shooter -------------------------------------------------
  for (const zz of [inches(7.6), -inches(7.6)]) {
    const side = plate(
      [
        [inches(11), deck],
        [inches(11), deck + inches(5)],
        [-inches(2), PIVOT.y + inches(1)],
        [-inches(4), PIVOT.y - inches(2)],
        [-inches(2), deck],
      ],
      [circle(inches(4), deck + inches(3), inches(1.1))],
      inches(0.19),
      M.polycarb(),
      0,
    );
    side.position.z = zz;
    R.add(side);
  }
  for (const [x, y] of [
    [inches(8), deck + inches(2.6)],
    [inches(2.5), deck + inches(5.1)],
  ]) {
    const r = spinner(zCylinder(inches(0.8), inches(14.8), M.plastic(0x2b2b2b, 0.6), 14));
    r.position.set(x, y, 0);
    model.indexerRollers.push(r);
    R.add(r);
  }
  // Held NOTE, sitting in the indexer
  const held = NOTE.createMesh();
  held.position.set(inches(3), deck + inches(3.6), 0);
  held.rotation.z = -0.35;
  held.scale.setScalar(0.92);
  held.visible = false;
  model.heldPiece = held;
  R.add(held);

  // --- Shooter: towers + pivoting flywheel assembly -------------------------------------------
  for (const zz of [inches(9), -inches(9)]) {
    const tower = plate(
      [
        [-inches(3.5), deck],
        [inches(2.5), deck],
        [inches(0.8), PIVOT.y + inches(1.2)],
        [-inches(2.8), PIVOT.y + inches(1.2)],
      ],
      [circle(-inches(0.5), deck + inches(3), inches(1)), circle(-inches(1), PIVOT.y, inches(0.4), 10)],
      inches(0.25),
      M.anodized(COLORS.frame),
    );
    tower.position.z = zz;
    R.add(tower);
  }
  const shooter = new THREE.Group();
  shooter.position.set(PIVOT.x, PIVOT.y, 0);
  for (const zz of [inches(7.75), -inches(7.75)]) {
    const p = shooterPlate();
    p.position.z = zz;
    shooter.add(p);
  }
  const fwLen = inches(15);
  for (const [x, y] of [
    [-inches(11.5), inches(2.9)],
    [-inches(11.5), -inches(0.4)],
    [-inches(5), inches(0.8)],
  ]) {
    const g = new THREE.Group();
    g.add(zCylinder(inches(0.5), fwLen, M.alu(), 10));
    for (let i = 0; i < 4; i++) {
      const fw = zCylinder(inches(2), inches(1.5), M.plastic(i % 2 ? 0xe8641c : 0x1e1e1e, 0.6), 22);
      fw.position.z = -fwLen / 2 + inches(2) + (i * (fwLen - inches(4))) / 3;
      g.add(fw);
    }
    g.position.set(x, y, 0);
    model.flywheels.push(g);
    shooter.add(g);
  }
  for (const zz of [inches(9.2), -inches(9.2)]) {
    const fm = motor(inches(1.2), inches(2.2));
    fm.rotation.x = zz > 0 ? Math.PI / 2 : -Math.PI / 2;
    fm.position.set(-inches(11.5), inches(1.2), zz);
    shooter.add(fm);
  }
  const hood = plate(roundedRect(0, 0, inches(13), inches(15.2), inches(0.4)), [], inches(0.12), M.polycarb(), 0);
  hood.rotation.x = -Math.PI / 2;
  hood.rotation.z = 0.12;
  hood.position.set(-inches(6.5), inches(4.6), 0);
  shooter.add(hood);
  model.shooterPivot = shooter;
  R.add(shooter);

  // --- Telescoping climber (2 stages per side) -------------------------------------------------
  for (const zz of [half - inches(2.5), -half + inches(2.5)]) {
    const base = tube(inches(18), inches(2), inches(1), COLORS.accent);
    base.rotation.z = Math.PI / 2;
    base.position.set(-inches(6), deck + inches(9), zz);
    R.add(base);
    const stage = new THREE.Group();
    const inner = tube(inches(16), inches(1.5), inches(0.75));
    inner.rotation.z = Math.PI / 2;
    stage.add(inner);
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
    hook.position.set(0, inches(7.6), 0);
    stage.add(hook);
    const baseY = deck + inches(10);
    stage.position.set(-inches(6), baseY, zz);
    model.climberStages.push({ obj: stage, baseY, travel: inches(20) });
    R.add(stage);
  }

  // --- LEDs -----------------------------------------------------------------------------------
  const led = M.glow(COLORS.primary, 2.2);
  for (const zz of [half + inches(0.05), -half - inches(0.05)]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(FRAME - inches(8), inches(0.35), inches(0.3)), led);
    strip.position.set(0, BUMPER_TOP + inches(0.4), zz);
    strip.userData.noShadow = true;
    R.add(strip);
  }

  model.setAlliance(alliance);
  model.finalize();
  R.traverse((o) => {
    if (o.userData.noShadow) o.castShadow = false;
  });
  return model;
}

export const kestrel: RobotDefinition = {
  id: 'kestrel-24601',
  teamNumber: '24601',
  teamName: 'Ironbark Robotics',
  robotName: 'Kestrel',
  summary: 'Compact, low-slung swerve bot. Fits under the STAGE, shoots out the back from anywhere in the wing, and climbs.',
  mechanisms: [
    { name: 'Swerve drive', description: 'Four L2 Kraken X60 modules, 6.75:1, 4" wheels', functional: true },
    { name: 'Over-bumper intake', description: 'Full-width compliant roller intake for ground NOTES', functional: true },
    { name: 'Pivoting shooter', description: 'Dual flywheels on an auto-aiming pivot; SPEAKER + AMP', functional: true },
    { name: 'Telescoping climber', description: 'Twin hooks for the STAGE chain', functional: true },
  ],
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(26),
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  season: 'crescendo-2024',
  buildModel,
  mechanism: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.06, xMax: FRAME / 2 + BUMPER_T + 0.2, halfWidth: FRAME / 2 - inches(2), maxHeight: 0.12 },
    shooter: { pivotX: PIVOT.x, pivotH: PIVOT.y, length: SHOOTER_LEN, minAngle: 0.25, maxAngle: 1.3, exitSpeed: 13.5, pivotRate: 3.5, spinUpTime: 0.5 },
    climber: { extendTime: 1.1, liftTime: 1.6, liftHeight: 0.42 },
  },
};
