import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate, roundedRect } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, rollerSet, swerveConfig, swerveModules } from '../../../robot/kit';
import { strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, def2025, frontIntake, heldAlgae, heldCoral, modeledOn } from './common';

/*
 * Team 5166 Fabricators, 2025 (Einstein finalist, Johnson). From the match photo: a tall
 * drilled silver elevator braced by a long diagonal tube, and a gray pivoting arm on the
 * carriage whose end effector runs large green compliant wheels.
 */
const FRAME = inches(27);
const SILVER = 0xc4c9cf;
const GREEN = 0x3fd24a;
const COLORS = { primary: GREEN, accent: 0x8f969e, frame: SILVER };
const drivetrain = swerveConfig(FRAME, FRAME);
const ELEV_X = -inches(4);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: SILVER, cross: [inches(4), -inches(8)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '5166', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: SILVER, housing: 0x1b1d21 });
  electronics(m, { deck, battery: [inches(6), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(9), inches(8)], wire: GREEN });
  const carriage = elevator(m, { x: ELEV_X, deck, height: 0.86, width: inches(14), stages: 2, travel: 1.0, color: SILVER, stageColor: 0xb4bac1 });
  for (const z of [inches(7.5), -inches(7.5)]) strut(m.root, [FRAME / 2 - inches(2), deck], [ELEV_X + inches(1), deck + 0.84], z * 1.2, SILVER);
  // Gray arm on the carriage with green-wheeled end effector
  const arm = new THREE.Group();
  arm.position.set(inches(1.5), inches(5), 0);
  arm.rotation.z = -1.0;
  carriage.add(arm);
  for (const z of [inches(4), -inches(4)]) {
    const bar = plate(roundedRect(inches(6), 0, inches(14), inches(2.4), inches(1)), [circle(inches(2), 0, inches(0.6), 10), circle(inches(10), 0, inches(0.6), 10)], inches(0.25), M.anodized(0x8f969e));
    bar.position.z = z;
    arm.add(bar);
  }
  const ee = new THREE.Group();
  ee.position.set(inches(13), 0, 0);
  arm.add(ee);
  rollerSet(m, ee, 'effector', [[inches(1), inches(2.2)], [inches(1), -inches(2.2)]], inches(9), [GREEN], [true, true]);
  for (const y of [inches(2.2), -inches(2.2)]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(inches(2), inches(2), inches(1.6), 20), M.plastic(GREEN, 0.75));
    w.rotation.x = Math.PI / 2;
    w.position.set(inches(1), y, 0);
    ee.add(w);
  }
  heldCoral(m, ee, -inches(1), 0);
  heldAlgae(m, ee, inches(6), 0);
  m.addPivot('arm', arm, 'z', 1.5);
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.5, travel: 0.25, color: SILVER });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const fabricators5166 = def2025({
  id: 'fabricators-5166',
  teamNumber: '5166',
  teamName: 'Fabricators',
  robotName: '2025 robot',
  location: 'Jamestown, NY',
  archetype: 'Arm-on-elevator',
  summary: 'A braced silver elevator lifts a gray arm with big green wheels: CORAL L2–L4, REEF ALGAE to the NET or PROCESSOR, deep climb. Einstein finalist.',
  inspiredBy: modeledOn('5166'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Braced elevator', description: 'Diagonal brace to the frame' },
    { name: 'Green-wheel arm', description: 'CORAL and ALGAE end effector' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(40),
  mass: 121 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME),
    coralGround: false,
    algaeGround: false,
    algaeReef: true,
    levels: [2, 3, 4],
    processor: true,
    net: true,
    elevator: { stow: 0.6, max: 2.05, speed: 2.6 },
    climb: 'deep',
    climbTime: 2.1,
    placeTime: 0.15,
  },
});
