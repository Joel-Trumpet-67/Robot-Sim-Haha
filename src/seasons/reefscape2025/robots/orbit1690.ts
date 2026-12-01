import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, coralEffector, def2025, frontIntake, funnel, modeledOn } from './common';

/*
 * Team 1690 Orbit, 2025 (Einstein finalist, Johnson captain). From the team photo: a tall black
 * elevator with a blue LED strip, gray pocketed gussets at its base, a wide over-the-bumper
 * ground intake running a row of green compliant wheels, and a CORAL funnel at the top.
 */
const FRAME = inches(27);
const BLACK = 0x16181b;
const GREEN = 0x37c84a;
const COLORS = { primary: 0x1d6fe0, accent: GREEN, frame: BLACK };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLACK, cross: [inches(4), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1690', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: 0x1d6fe0, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(2), inches(8)], rio: [inches(2), -inches(8)], radio: [-inches(4), inches(8)], wire: 0x2f74ff });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(0.5), style: 'over', plateColor: BLACK, rollerColors: [GREEN, GREEN, BLACK], reach: inches(12) });
  const ELEV_X = -inches(3);
  // Gray pocketed gussets at the elevator base
  for (const z of [inches(8.2), -inches(8.2)]) {
    const g = plate(
      [
        [ELEV_X - inches(6), deck],
        [ELEV_X + inches(6), deck],
        [ELEV_X + inches(1), deck + inches(10)],
        [ELEV_X - inches(1), deck + inches(10)],
      ],
      [circle(ELEV_X - inches(1.5), deck + inches(3), inches(1.2)), circle(ELEV_X + inches(1.5), deck + inches(3), inches(1.2))],
      inches(0.19),
      M.anodized(0x8f969e),
    );
    g.position.z = z;
    m.root.add(g);
  }
  const carriage = elevator(m, { x: ELEV_X, deck, height: 0.78, width: inches(15), stages: 2, travel: 1.1, color: BLACK, stageColor: 0x2a2d32 });
  coralEffector(m, carriage, { x: inches(2), y: inches(5), width: inches(12), plate: BLACK, roller: GREEN, tilt: -0.3 });
  funnel(m, { x: -inches(10), y: deck + inches(14), width: inches(14), color: BLACK });
  ledBar(m.root, new THREE.Vector3(ELEV_X + inches(1.2), deck + inches(2), inches(7.6)), new THREE.Vector3(ELEV_X + inches(1.2), deck + 0.76, inches(7.6)), 0x2f74ff);
  cageHook(m, { x: -FRAME / 2 + inches(4), deck, height: 0.5, travel: 0.25, color: BLACK });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const orbit1690 = def2025({
  id: 'orbit-1690',
  teamNumber: '1690',
  teamName: 'Orbit',
  robotName: '2025 robot',
  location: 'Binyamina, Israel',
  archetype: 'Ground-intake elevator',
  summary: 'A wide green-wheeled ground intake feeds a tall black elevator; station funnel as a backup and a deep climb. Einstein finalist.',
  inspiredBy: modeledOn('1690'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Fast inverted modules' },
    { name: 'Ground CORAL intake', description: 'Over the bumper, green compliant wheels' },
    { name: 'Two-stage elevator', description: 'L1–L4' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 9, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(38),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME, 0.3),
    intakeDeploySeconds: 0.3,
    coralGround: true,
    algaeGround: false,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: false,
    elevator: { stow: 0.55, max: 1.98, speed: 3.0 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.12,
  },
});
