import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, shooter, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 294 Beach Cities Robotics, 2024 (Einstein finalist, Newton). From pit photos: a blue
 * anodized center elevator with orange cable chain, a gray pocketed shooter block full of orange
 * compliant rollers on the carriage, gray pocketed module covers at the corners, a blue
 * polycarbonate belly pan and an under-bumper intake.
 */
const FRAME = inches(26);
const ELEV_X = -inches(1);
const BLUE = 0x2155c9;
const ORANGE = 0xff7a1a;
const GRAY = 0x8f969e;
const COLORS = { primary: ORANGE, accent: BLUE, frame: 0x2a2d32 };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: 0x2a2d32, cross: [inches(4), -inches(6)], pan: 0x2457c8 });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '294', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: ORANGE, housing: 0x2a2d32 });
  // Gray pocketed covers over each module
  for (const md of drivetrain.modules) {
    const c = plate(circle(0, 0, inches(3.4), 24), [circle(0, inches(1.2), inches(0.9)), circle(inches(1.1), -inches(0.8), inches(0.9)), circle(-inches(1.1), -inches(0.8), inches(0.9))], inches(0.12), M.anodized(GRAY));
    c.rotation.x = -Math.PI / 2;
    c.position.set(md.x, deck + inches(2.6), -md.y);
    m.root.add(c);
  }
  electronics(m, { deck, battery: [inches(7), 0, Math.PI / 2], pdh: [-inches(8), inches(7)], rio: [-inches(8), -inches(7)], radio: [inches(2), inches(8)], wire: ORANGE });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: GRAY, rollerColors: [ORANGE, 0x1e1e1e, ORANGE] });
  const carriage = elevator(m, { x: ELEV_X, deck, height: inches(21), width: inches(14), stages: 1, travel: 0.3, color: BLUE, stageColor: BLUE });
  // Orange cable chain up the elevator side
  const chain = new THREE.Mesh(new THREE.BoxGeometry(inches(1.2), inches(16), inches(1)), M.plastic(ORANGE, 0.6));
  chain.position.set(ELEV_X - inches(2), deck + inches(10), inches(8.5));
  m.root.add(chain);
  const mount = new THREE.Group();
  carriage.add(mount);
  const L = inches(12);
  shooter(m, {
    pivotX: 0,
    pivotH: inches(5),
    length: L,
    width: inches(12),
    yaw: Math.PI,
    plateColor: GRAY,
    wheelColors: [ORANGE, ORANGE],
    hood: false,
    wheelR: inches(1.8),
    wheelWidth: inches(1.6),
    wheelsPerRow: 4,
    rows: 3,
    holes: [circle(L * 0.25, -inches(0.6), inches(1.2)), circle(L * 0.6, inches(0.4), inches(1.2)), circle(0, 0, inches(0.4), 10)],
    parent: mount,
  });
  heldNote(m, inches(2), deck + inches(4), -0.3);
  climberTubes(m, { x: inches(7), deck, zs: [FRAME / 2 - inches(2.4), -FRAME / 2 + inches(2.4)], height: inches(17), travel: inches(18), color: BLUE });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

const DECK = inches(2.75);

export const beachbots294 = def2024({
  id: 'bcr-294',
  teamNumber: '294',
  teamName: 'Beach Cities Robotics',
  robotName: '2024 robot',
  location: 'Redondo Beach, CA',
  archetype: 'Elevator shooter',
  summary: 'A blue center elevator lifts an orange-wheeled shooter block for the AMP and TRAP; Newton Division winner.',
  inspiredBy: modeledOn('294'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Covered inverted modules' },
    { name: 'Under-bumper intake', description: 'Orange compliant rollers' },
    { name: 'Elevator shooter', description: 'Raises the shooter for AMP and TRAP' },
    { name: 'Climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 8, scoring: 8, auto: 8, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(27),
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: ELEV_X, pivotH: DECK + inches(3) + inches(5), length: inches(12), minAngle: 0.3, maxAngle: 1.3, exitSpeed: 13.5, pivotRate: 4, spinUpTime: 0.5, range: 6.5 },
    amp: true,
    trap: true,
    pass: true,
    climber: { extendTime: 0.9, liftTime: 1.3, liftHeight: 0.43 },
    elevator: true,
  },
});
