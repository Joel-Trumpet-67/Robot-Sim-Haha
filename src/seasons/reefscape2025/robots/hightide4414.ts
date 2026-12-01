import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels, strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { algaeWheels, boxTruss, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, coralEffector, def2025, frontIntake, modeledOn } from './common';

/*
 * Team 4414 HighTide, 2025 (Einstein finalist, Johnson). From match photos: a tall black
 * elevator with two black columns joined at the top by a teal triangulated truss crossbar,
 * black panels with team graphics low on the body, and a gray end effector on the carriage.
 */
const FRAME = inches(27);
const TEAL = 0x13a3b8;
const BLACK = 0x16181b;
const COLORS = { primary: TEAL, accent: 0xf4f6f8, frame: BLACK };
const drivetrain = swerveConfig(FRAME, FRAME);
const ELEV_X = -inches(2);
const COL_H = 1.02;

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLACK, cross: [inches(3), -inches(8)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4414', numbers: ['left', 'right', 'back', 'front'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: TEAL, housing: 0x1e2228 });
  electronics(m, { deck, battery: [-inches(9.5), -inches(6)], pdh: [inches(9), inches(7)], rio: [inches(9), -inches(7)], radio: [-inches(9), inches(7)], wire: TEAL });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(0.5), style: 'over', plateColor: BLACK, rollerColors: [0x2a2a2a, TEAL, 0x2a2a2a], reach: inches(13) });
  // Tall fixed columns joined by the teal truss crossbar
  for (const z of [inches(10.5), -inches(10.5)]) strut(m.root, [ELEV_X, deck], [ELEV_X, deck + COL_H], z, BLACK, inches(2), inches(2));
  const cross = boxTruss(m.root, inches(23), inches(2.5), inches(3.5), TEAL);
  cross.rotation.y = Math.PI / 2;
  cross.position.set(ELEV_X, deck + COL_H + inches(1.5), inches(11.5));
  sidePanels(
    m.root,
    [
      [-FRAME / 2 + inches(1), deck],
      [FRAME / 2 - inches(2), deck],
      [FRAME / 2 - inches(2), deck + inches(7)],
      [-FRAME / 2 + inches(1), deck + inches(7)],
    ],
    FRAME / 2 - inches(1),
    M.plastic(0x101114, 0.45),
    { text: 'HIGHTIDE', textColor: '#2ad0e6', textBox: [0, deck + inches(3.5), inches(10), inches(2.2)] },
  );
  const carriage = elevator(m, { x: ELEV_X, deck, height: 0.8, width: inches(15), stages: 2, travel: 1.12, color: BLACK, stageColor: 0x2a2d32 });
  coralEffector(m, carriage, { x: inches(2), y: inches(6), width: inches(12), plate: 0x8f969e, roller: TEAL, tilt: -0.3 });
  algaeWheels(m, carriage, { x: inches(1), y: -inches(1), width: inches(11), color: 0x8f969e, ballX: inches(8), ballY: -inches(3) });
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.52, travel: 0.26, color: TEAL });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const hightide4414 = def2025({
  id: 'hightide-4414',
  teamNumber: '4414',
  teamName: 'HighTide',
  robotName: '2025 robot',
  location: 'Ventura, CA',
  archetype: 'Tall-elevator ALGAE expert',
  summary: 'Tall black columns with a teal truss crossbar: CORAL on L2–L4, ground and REEF ALGAE, NET shots and a deep climb. Einstein finalist.',
  inspiredBy: modeledOn('4414'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Round-housing modules' },
    { name: 'ALGAE intake', description: 'Over-bumper ground pickup' },
    { name: 'Two-stage elevator', description: 'CORAL L2–L4 and NET' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 9, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(42),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME, 0.3),
    intakeDeploySeconds: 0.3,
    coralGround: false,
    algaeGround: true,
    algaeReef: true,
    levels: [2, 3, 4],
    processor: true,
    net: true,
    elevator: { stow: 0.6, max: 2.1, speed: 2.8 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.15,
  },
});
