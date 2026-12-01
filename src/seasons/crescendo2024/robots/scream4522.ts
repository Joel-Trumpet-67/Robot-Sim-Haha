import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, shooter, swerveModules } from '../../../robot/kit';
import { strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 4522 Team SCREAM, 2024 "AXL" (Championship winner). From pit photos: raw aluminum
 * drilled-tube construction throughout, exposed electronics, an A-frame of drilled tube bracing
 * a center elevator, and a pivoting shooter at the top with four large gray/white wheels; under-
 * bumper intake and telescoping climber.
 */
const FRAME = inches(26);
const ELEV_X = -inches(2);
const SILVER = 0xc9ced4;
const COLORS = { primary: 0xd9dde2, accent: 0x8a9096, frame: SILVER };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: SILVER, cross: [inches(5), -inches(6)], crossLight: [0], pan: null });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4522' });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: SILVER, housing: 0x2b2e33 });
  electronics(m, { deck, battery: [-inches(9.5), -inches(6), 0], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [-inches(9), inches(7)], wire: 0xd8432b });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: SILVER, rollerColors: [0x1e1e1e, 0x3a3d42, 0x1e1e1e] });
  // Drilled-tube A-frame bracing the elevator from the front corners and the back
  for (const z of [inches(7.5), -inches(7.5)]) {
    strut(m.root, [FRAME / 2 - inches(2), deck], [ELEV_X + inches(1), deck + inches(17)], z, SILVER);
    strut(m.root, [-FRAME / 2 + inches(2), deck], [ELEV_X - inches(1), deck + inches(12)], z, SILVER);
    strut(m.root, [FRAME / 2 - inches(6), deck + inches(5)], [-FRAME / 2 + inches(5), deck + inches(5)], z * 1.25, SILVER);
  }
  const carriage = elevator(m, { x: ELEV_X, deck, height: inches(18), width: inches(15), stages: 2, travel: 0.25, color: SILVER, stageColor: 0xb4bac1 });
  const mount = new THREE.Group();
  carriage.add(mount);
  const L = inches(13);
  shooter(m, {
    pivotX: 0,
    pivotH: inches(6),
    length: L,
    width: inches(12),
    yaw: Math.PI,
    plateColor: SILVER,
    plateMat: M.tube(SILVER),
    wheelColors: [0xe3e5e8, 0x8a9096],
    hood: false,
    wheelR: inches(2),
    wheelWidth: inches(1.8),
    wheelsPerRow: 2,
    rollers: [
      [L - inches(2.2), inches(3.2)],
      [L - inches(6.2), inches(3.6)],
    ],
    outline: [
      [-inches(2), -inches(2.5)],
      [-inches(2), inches(2.5)],
      [L - inches(4), inches(6)],
      [L + inches(0.4), inches(5)],
      [L + inches(0.4), inches(0.6)],
      [L - inches(3), -inches(1.5)],
    ],
    holes: [circle(inches(2), 0, inches(0.9)), circle(inches(5.5), inches(1.3), inches(0.9)), circle(0, 0, inches(0.4), 10)],
    parent: mount,
  });
  heldNote(m, inches(2), deck + inches(4.2), -0.3);
  climberTubes(m, { x: inches(4), deck, zs: [FRAME / 2 - inches(2.2), -FRAME / 2 + inches(2.2)], height: inches(18), travel: inches(19), color: SILVER });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

const DECK = inches(2.25) + inches(0.5);

export const scream4522 = def2024({
  id: 'axl-4522',
  teamNumber: '4522',
  teamName: 'Team SCREAM',
  robotName: 'AXL',
  location: 'Sedalia, MO',
  archetype: 'Elevator shooter',
  summary: 'Raw drilled aluminum everywhere: an A-framed elevator lifts the four-wheel shooter for the AMP and TRAP, and the climb is the fastest in the roster.',
  inspiredBy: modeledOn('4522', 'AXL'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Hands NOTES up into the shooter' },
    { name: 'Elevator shooter', description: 'Two-stage elevator raises the four-wheel shooter' },
    { name: 'Fast climber', description: 'Fastest climb; TRAP from the chain' },
  ],
  ratings: { speed: 7, scoring: 8, auto: 7, endgame: 10, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(26.5),
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: ELEV_X, pivotH: DECK + inches(3) + inches(6), length: inches(13), minAngle: 0.3, maxAngle: 1.3, exitSpeed: 13.5, pivotRate: 4, spinUpTime: 0.5, range: 6 },
    amp: true,
    trap: true,
    pass: false,
    climber: { extendTime: 0.75, liftTime: 1.05, liftHeight: 0.45 },
    elevator: true,
  },
});
