import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, electronics, elevator, frame, panel, swerveConfig, swerveModules } from '../../../robot/kit';
import { sectorGear } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { algaeWheels, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, coralEffector, def2025, frontIntake, funnel, modeledOn } from './common';

/*
 * Team 118 Robonauts, 2025 (Einstein, Milstein captain). From the match photo: a tall
 * gold-anodized mast, a large red/yellow gear on the end-effector pivot at the top, a silver
 * frame with lots of polycarbonate, and a funnel for station loading.
 */
const FRAME = inches(27);
const GOLD = 0xc9962c;
const RED = 0xd8262e;
const COLORS = { primary: GOLD, accent: RED, frame: 0xc4c9cf };
const drivetrain = swerveConfig(FRAME, FRAME);
const ELEV_X = -inches(2);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: 0xc4c9cf, cross: [inches(4), -inches(7)], pan: 0x8d939a });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '118', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: GOLD, housing: 0x1b1d21 });
  electronics(m, { deck, battery: [inches(7), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(9), inches(8)], wire: RED });
  for (const z of [FRAME / 2 - inches(1.5), -FRAME / 2 + inches(1.5)]) panel(m, m.root, FRAME - inches(4), inches(8), 0, deck + inches(4), z, 0, 0xc4c9cf);
  const carriage = elevator(m, { x: ELEV_X, deck, height: 0.92, width: inches(11), stages: 2, travel: 0.98, color: GOLD, stageColor: 0xd9a93a });
  const pivot = new THREE.Group();
  pivot.position.set(inches(1), inches(7), 0);
  carriage.add(pivot);
  for (const z of [inches(6.2), -inches(6.2)]) {
    const gear = sectorGear(inches(5), 0, Math.PI * 2, z > 0 ? RED : 0xf2c418);
    gear.position.z = z;
    pivot.add(gear);
  }
  coralEffector(m, pivot, { x: inches(2), y: inches(1), width: inches(11), plate: RED, roller: 0x1e1e1e, tilt: -0.3 });
  algaeWheels(m, pivot, { x: 0, y: -inches(3), width: inches(10), color: RED, ballX: inches(7), ballY: -inches(4) });
  funnel(m, { x: -inches(9), y: deck + inches(14), width: inches(14), color: GOLD });
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.52, travel: 0.26, color: GOLD });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const robonauts118 = def2025({
  id: 'robonauts-118',
  teamNumber: '118',
  teamName: 'Robonauts',
  robotName: '2025 robot',
  location: 'League City, TX',
  archetype: 'Tall-mast scorer',
  summary: 'A gold mast with a big red-and-yellow geared wrist at the top: CORAL L2–L4, REEF ALGAE to the NET, deep climb. Milstein Division captain.',
  inspiredBy: modeledOn('118'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Gold two-stage mast', description: 'Tall, narrow elevator' },
    { name: 'Geared wrist', description: 'CORAL and ALGAE end effector' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 9, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(41),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME, 0.3),
    coralGround: false,
    algaeGround: false,
    algaeReef: true,
    levels: [2, 3, 4],
    processor: true,
    net: true,
    elevator: { stow: 0.6, max: 2.08, speed: 2.7 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.14,
  },
});
