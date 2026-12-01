import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, coralEffector, def2025, frontIntake, modeledOn } from './common';

/*
 * Team 1768 Nashoba Robotics, 2025 (Einstein, Hopper captain). From the match photo: a tall
 * black elevator rising from a large clear polycarbonate funnel/hopper that takes CORAL from
 * the station.
 */
const FRAME = inches(27);
const BLACK = 0x16181b;
const COLORS = { primary: 0x1d6fe0, accent: 0xdfe9f2, frame: BLACK };
const drivetrain = swerveConfig(FRAME, FRAME);
const ELEV_X = inches(1);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLACK, cross: [inches(4), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1768', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: 0x1d6fe0, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(9), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(3), inches(8)], wire: 0x2f74ff });
  // Big clear funnel/hopper around the elevator base
  for (const side of [1, -1]) {
    const wall = plate(
      [
        [-FRAME / 2 + inches(1), deck],
        [inches(4), deck],
        [inches(8), deck + inches(13)],
        [-FRAME / 2 + inches(1), deck + inches(13)],
      ],
      [],
      inches(0.12),
      M.polycarb(),
      0,
    );
    wall.rotation.x = side * 0.32;
    wall.position.z = side * inches(8.5);
    m.root.add(wall);
  }
  const back = plate(
    [
      [-inches(11), 0],
      [inches(11), 0],
      [inches(13), inches(13)],
      [-inches(13), inches(13)],
    ],
    [],
    inches(0.12),
    M.polycarb(),
    0,
  );
  back.rotation.y = Math.PI / 2;
  back.rotation.x = 0.35;
  back.position.set(-FRAME / 2 + inches(1.5), deck, 0);
  m.root.add(back);
  const carriage = elevator(m, { x: ELEV_X, deck, height: 0.84, width: inches(14), stages: 2, travel: 1.06, color: BLACK, stageColor: 0x2a2d32 });
  coralEffector(m, carriage, { x: inches(2), y: inches(5), width: inches(11), plate: BLACK, roller: 0x1d6fe0, tilt: -0.3 });
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.5, travel: 0.25, color: BLACK });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const nashoba1768 = def2025({
  id: 'nashoba-1768',
  teamNumber: '1768',
  teamName: 'Nashoba Robotics',
  robotName: '2025 robot',
  location: 'Bolton, MA',
  archetype: 'Station-fed elevator',
  summary: 'A tall black elevator inside a big clear hopper: fast CORAL STATION loads to any level and a deep climb. Hopper Division captain.',
  inspiredBy: modeledOn('1768'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Station hopper', description: 'Clear polycarbonate funnel' },
    { name: 'Two-stage elevator', description: 'L1–L4' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(39),
  mass: 120 * LB + 15 * LB,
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
    elevator: { stow: 0.55, max: 1.96, speed: 2.8 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.12,
  },
});
