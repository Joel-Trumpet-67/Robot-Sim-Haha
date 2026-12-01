import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, panel, rollerSet, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, def2025, frontIntake, heldAlgae, heldCoral, modeledOn } from './common';

/*
 * Team 4946 The Alpha Dogs, 2025 (Einstein, Galileo captain). From the match photo: a tall
 * gray elevator, clear polycarbonate around the base, black cable carriers, and an end
 * effector running green compliant wheels.
 */
const FRAME = inches(27);
const GRAY = 0x8f969e;
const GREEN = 0x3fd24a;
const COLORS = { primary: GREEN, accent: GRAY, frame: 0x2a2d32 };
const drivetrain = swerveConfig(FRAME, FRAME);
const ELEV_X = -inches(2);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: 0x2a2d32, cross: [inches(4), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4946' });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: GRAY, housing: 0x1b1d21 });
  electronics(m, { deck, battery: [inches(8), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(2), inches(8)], wire: GREEN });
  for (const z of [FRAME / 2 - inches(1.5), -FRAME / 2 + inches(1.5)]) panel(m, m.root, FRAME - inches(4), inches(9), 0, deck + inches(4.5), z, 0, GRAY);
  const carriage = elevator(m, { x: ELEV_X, deck, height: 0.85, width: inches(14), stages: 2, travel: 1.04, color: GRAY, stageColor: 0xa8afb6 });
  // Black cable carriers up the elevator
  for (const z of [inches(8.5), -inches(8.5)]) {
    const cc = new THREE.Mesh(new THREE.BoxGeometry(inches(1.4), 0.7, inches(1)), M.plastic(0x141414, 0.7));
    cc.position.set(ELEV_X - inches(2.5), deck + 0.37, z);
    m.root.add(cc);
  }
  const ee = new THREE.Group();
  ee.position.set(inches(4), inches(5), 0);
  ee.rotation.z = -0.25;
  carriage.add(ee);
  rollerSet(m, ee, 'effector', [[inches(3), inches(2.4)], [inches(3), -inches(1.8)], [-inches(1), inches(2.8)]], inches(11), [GREEN], [true, true, true]);
  heldCoral(m, ee, inches(1), inches(0.3));
  heldAlgae(m, ee, inches(9), 0);
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.5, travel: 0.25, color: GRAY });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const alphadogs4946 = def2025({
  id: 'alphadogs-4946',
  teamNumber: '4946',
  teamName: 'The Alpha Dogs',
  robotName: '2025 robot',
  location: 'Waterloo, ON',
  archetype: 'Green-wheel elevator',
  summary: 'A tall gray elevator with a green compliant-wheel end effector handles CORAL and ALGAE; deep climb. Galileo Division captain.',
  inspiredBy: modeledOn('4946'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Two-stage elevator', description: 'L1–L4' },
    { name: 'Compliant-wheel end effector', description: 'CORAL and ALGAE' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(39),
  mass: 121 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME, 0.3),
    coralGround: false,
    algaeGround: false,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: true,
    elevator: { stow: 0.55, max: 2.02, speed: 2.7 },
    climb: 'deep',
    climbTime: 2.1,
    placeTime: 0.14,
  },
});
