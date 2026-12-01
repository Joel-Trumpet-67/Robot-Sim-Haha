import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, coralEffector, def2025, frontIntake, modeledOn } from './common';

/*
 * Team 1323 MadTown Robotics, 2025 (Championship winner, Newton captain). From match photos:
 * compact robot with black graphic side panels and blue anodized structure, a black elevator,
 * a black CORAL end effector with blue rollers, a sloped black front plate and a deep climber.
 */
const FRAME = inches(27);
const BLUE = 0x1f5fd6;
const COLORS = { primary: BLUE, accent: 0x16181b, frame: 0x16181b };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLUE, cross: [inches(4), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1323', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x1b1b1b });
  electronics(m, { deck, battery: [-inches(9), inches(6), 0], pdh: [-inches(9), -inches(7)], rio: [inches(8), inches(8)], radio: [inches(8), -inches(8)], wire: 0x2f74ff });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: 0x16181b, rollerColors: [BLUE, 0x1e1e1e, 0x1e1e1e] });
  // Black graphic side panels low on the body
  sidePanels(
    m.root,
    [
      [-FRAME / 2 + inches(1), deck],
      [FRAME / 2 - inches(3), deck],
      [FRAME / 2 - inches(6), deck + inches(8)],
      [-FRAME / 2 + inches(1), deck + inches(8)],
    ],
    FRAME / 2 - inches(1),
    M.plastic(0x101114, 0.45),
    { text: 'MADTOWN ROBOTICS', textBox: [-inches(1), deck + inches(4), inches(15), inches(2)] },
  );
  // Sloped black front plate (CORAL guide)
  const front = plate(
    [
      [-inches(10), 0],
      [inches(10), 0],
      [inches(10), inches(9)],
      [-inches(10), inches(9)],
    ],
    [],
    inches(0.12),
    M.plastic(0x101114, 0.45),
    0,
  );
  front.rotation.y = Math.PI / 2;
  front.rotation.x = -0.5;
  front.position.set(FRAME / 2 - inches(5), deck, 0);
  m.root.add(front);
  const carriage = elevator(m, { x: inches(1), deck, height: 0.72, width: inches(15), stages: 2, travel: 1.12, color: 0x16181b, stageColor: BLUE });
  coralEffector(m, carriage, { x: inches(2), y: inches(5), width: inches(12), plate: 0x16181b, roller: BLUE, tilt: -0.35 });
  cageHook(m, { x: -FRAME / 2 + inches(4), deck, height: 0.5, travel: 0.25, color: BLUE });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(inches(0.6), 10, 8), M.glow(0xff3a2a, 1.8));
  lamp.position.set(FRAME / 2 - inches(2), deck + inches(6), -FRAME / 2 + inches(2));
  m.root.add(lamp);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const madtown1323 = def2025({
  id: 'madtown-1323',
  teamNumber: '1323',
  teamName: 'MadTown Robotics',
  robotName: '2025 robot',
  location: 'Madera, CA',
  archetype: 'Fast CORAL cycler',
  summary: 'Compact and quick: ground CORAL pickup, a fast two-stage elevator to all four levels, REEF ALGAE removal and a deep climb. Championship winner.',
  inspiredBy: modeledOn('1323'),
  mechanisms: [
    { name: 'Swerve drive', description: 'L3 gearing' },
    { name: 'Ground CORAL intake', description: 'Under the bumper' },
    { name: 'Two-stage elevator', description: 'L1–L4 with a roller end effector' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 9, endgame: 9, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(37),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME),
    coralGround: true,
    algaeGround: false,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: false,
    elevator: { stow: 0.55, max: 1.95, speed: 3.0 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.12,
  },
});
