import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, coralEffector, def2025, frontIntake, funnel, modeledOn } from './common';

/*
 * Team 4272 Maverick Robotics, 2025 (Championship winner, Newton). From the team photo: a tall
 * single drilled-aluminum mast, a red end effector at its top, white side panels covered in
 * sponsor stickers (drawn plain here), station loading through a funnel and a shallow climb.
 */
const FRAME = inches(26);
const SILVER = 0xc4c9cf;
const RED = 0xd8262e;
const COLORS = { primary: RED, accent: 0xf2f2f2, frame: SILVER };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: SILVER, cross: [inches(5), -inches(6)], pan: 0x8d939a });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4272', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: SILVER, housing: 0x1b1d21 });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [-inches(2), inches(8)], wire: RED });
  // White sticker-covered side panels around the base
  sidePanels(
    m.root,
    [
      [-FRAME / 2 + inches(1), deck],
      [FRAME / 2 - inches(1), deck],
      [FRAME / 2 - inches(1), deck + inches(10)],
      [-FRAME / 2 + inches(1), deck + inches(10)],
    ],
    FRAME / 2 - inches(0.8),
    M.plastic(0xf0f1f3, 0.5),
    { text: 'MAVERICK ROBOTICS', textColor: '#c8202a', textBox: [0, deck + inches(5), inches(16), inches(2.2)] },
  );
  // Tall single mast with the red end effector
  const carriage = elevator(m, { x: inches(1), deck, height: 0.95, width: inches(10), stages: 2, travel: 0.9, color: SILVER, stageColor: 0xb4bac1 });
  coralEffector(m, carriage, { x: inches(2), y: inches(4), width: inches(10), plate: RED, roller: 0x1e1e1e, tilt: -0.3 });
  funnel(m, { x: -inches(8), y: deck + inches(14), width: inches(14), color: RED });
  climberTubes(m, { x: -inches(9), deck, zs: [FRAME / 2 - inches(2.5), -FRAME / 2 + inches(2.5)], height: inches(16), travel: inches(14), color: SILVER });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const maverick4272 = def2025({
  id: 'maverick-4272',
  teamNumber: '4272',
  teamName: 'Maverick Robotics',
  robotName: '2025 robot',
  location: 'Lafayette, IN',
  archetype: 'Tall-mast L4 scorer',
  summary: 'A tall single mast puts the red end effector on any level fast; station loading through a funnel and a shallow climb. Championship winner.',
  inspiredBy: modeledOn('4272'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Station funnel', description: 'CORAL from the CORAL STATION' },
    { name: 'Single-mast elevator', description: 'L1–L4' },
    { name: 'Shallow climber', description: 'Telescoping tubes' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 7, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(40),
  mass: 118 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME, 0.3),
    coralGround: false,
    algaeGround: false,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: false,
    elevator: { stow: 0.6, max: 1.92, speed: 2.4 },
    climb: 'shallow',
    climbTime: 1.6,
    placeTime: 0.08,
  },
});
