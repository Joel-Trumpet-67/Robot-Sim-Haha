import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar, sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, coralEffector, def2025, frontIntake, latticeTower, modeledOn } from './common';

/*
 * Team 2056 OP Robotics, 2025 (Einstein, Daly captain). From the team photo: a tall elevator
 * built from two silver lattice-truss towers with blue LED strips, triangular silver gussets
 * at the base, black front panels with graphics and a ground CORAL intake.
 */
const FRAME = inches(27);
const SILVER = 0xc4c9cf;
const BLUE_LED = 0x3a6bff;
const COLORS = { primary: 0x8a3ce0, accent: SILVER, frame: 0x16181b };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 5.9 });
const ELEV_X = -inches(3);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: 0x16181b, cross: [inches(5), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2056' });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: SILVER, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [inches(1), inches(8)], wire: BLUE_LED });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: 0x16181b, rollerColors: [0x1e1e1e, SILVER, 0x1e1e1e] });
  // Two lattice towers as the fixed elevator stage, gusseted at the base
  for (const z of [inches(9), -inches(9)]) {
    latticeTower(m.root, ELEV_X, deck, z, 0.92, inches(3), SILVER);
    const g = plate(
      [
        [ELEV_X - inches(7), deck],
        [ELEV_X + inches(7), deck],
        [ELEV_X, deck + inches(11)],
      ],
      [],
      inches(0.19),
      M.anodized(SILVER),
    );
    g.position.z = z * 0.82;
    m.root.add(g);
    ledBar(m.root, new THREE.Vector3(ELEV_X + inches(2), deck + inches(1), z * 1.2), new THREE.Vector3(ELEV_X + inches(2), deck + 0.9, z * 1.2), BLUE_LED);
  }
  sidePanels(
    m.root,
    [
      [-inches(4), 0],
      [inches(4), 0],
      [inches(4), inches(7)],
      [-inches(4), inches(7)],
    ],
    0,
    M.plastic(0x101114, 0.45),
    { mirror: false },
  ).forEach((p) => {
    p.rotation.y = Math.PI / 2;
    p.position.set(FRAME / 2 - inches(2.5), deck, 0);
  });
  const carriage = elevator(m, { x: ELEV_X + inches(2), deck, height: 0.8, width: inches(13), stages: 2, travel: 1.08, color: SILVER, stageColor: 0xb4bac1 });
  coralEffector(m, carriage, { x: inches(2), y: inches(5), width: inches(11), plate: 0x16181b, roller: SILVER, tilt: -0.3 });
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.5, travel: 0.25, color: SILVER });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const opr2056 = def2025({
  id: 'opr-2056',
  teamNumber: '2056',
  teamName: 'OP Robotics',
  robotName: '2025 robot',
  location: 'Stoney Creek, ON',
  archetype: 'Lattice-tower elevator',
  summary: 'Two silver lattice towers lit in blue carry a fast elevator: ground CORAL, all four levels and a deep climb. Daly Division captain.',
  inspiredBy: modeledOn('2056'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Low, fast modules' },
    { name: 'Ground CORAL intake', description: 'Under the bumper' },
    { name: 'Lattice elevator', description: 'L1–L4' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 9, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(39),
  mass: 121 * LB + 15 * LB,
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
    elevator: { stow: 0.55, max: 1.98, speed: 3.0 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.12,
  },
});
