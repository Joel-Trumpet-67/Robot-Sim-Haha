import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, led, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { algaeWheels, boxTruss, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, coralEffector, def2025, frontIntake, modeledOn } from './common';

/*
 * Team 2910 Jack in the Bot, 2025 (Championship winner, Newton). From match photos: drilled
 * silver structure lit green, and a big blue tube-truss arm carrying the end effector, which
 * swings up from the lift. CORAL and ALGAE handling, deep climb.
 */
const FRAME = inches(28);
const BLUE = 0x2060e0;
const SILVER = 0xc4c9cf;
const GREEN = 0x39ff6a;
const COLORS = { primary: BLUE, accent: GREEN, frame: SILVER };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: SILVER, cross: [inches(6), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2910', split: true });
  swerveModules(m, drivetrain.modules, { style: 'x2', wheelR: drivetrain.wheelRadius, hub: SILVER, housing: 0x26292e });
  electronics(m, { deck, battery: [inches(9), -inches(7), Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [inches(9), inches(7)], radio: [-inches(9), -inches(7)], wire: GREEN });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: SILVER, rollerColors: [GREEN, 0x1e1e1e, 0x1e1e1e] });
  const carriage = elevator(m, { x: -inches(4), deck, height: 0.72, width: inches(16), stages: 2, travel: 0.92, color: SILVER, stageColor: 0xb4bac1 });
  // Blue tube-truss arm on the carriage: stowed down-back, swings up/forward to score.
  const arm = new THREE.Group();
  arm.position.set(inches(2), inches(4), 0);
  arm.rotation.z = -0.9;
  carriage.add(arm);
  boxTruss(arm, inches(18), inches(8), inches(5), BLUE);
  coralEffector(m, arm, { x: inches(18), y: 0, width: inches(11), plate: 0x26292e, roller: GREEN, tilt: 0.4 });
  algaeWheels(m, arm, { x: inches(15), y: -inches(4), width: inches(10), color: 0x26292e, ballX: inches(10), ballY: -inches(5) });
  m.addPivot('arm', arm, 'z', 1.4);
  climberTubes(m, { x: -inches(10), deck, zs: [FRAME / 2 - inches(2.5), -FRAME / 2 + inches(2.5)], height: inches(20), travel: inches(10), color: BLUE });
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(8), GREEN);
  for (const z of [inches(6), -inches(6)]) ledBar(m.root, new THREE.Vector3(inches(6), deck + inches(0.5), z), new THREE.Vector3(inches(10), deck + inches(5), z), GREEN);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const jack2910 = def2025({
  id: 'jitb-2910',
  teamNumber: '2910',
  teamName: 'Jack in the Bot',
  robotName: '2025 robot',
  location: 'Mill Creek, WA',
  archetype: 'Truss-arm all-rounder',
  summary: 'A blue truss arm swings the end effector from the floor to L4: ground CORAL and ALGAE, NET and PROCESSOR, and a deep climb. Championship winner.',
  inspiredBy: modeledOn('2910'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Compact X-style modules' },
    { name: 'Ground intake', description: 'CORAL and ALGAE from the carpet' },
    { name: 'Truss arm on a lift', description: 'Reaches L1–L4 and the NET' },
    { name: 'Deep climber', description: 'Twin climber tubes' },
  ],
  ratings: { speed: 8, scoring: 10, auto: 10, endgame: 9, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(36),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME),
    coralGround: true,
    algaeGround: true,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: true,
    elevator: { stow: 0.55, max: 2.05, speed: 2.6 },
    climb: 'deep',
    climbTime: 2.2,
    placeTime: 0.18,
  },
});
