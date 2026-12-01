import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, electronics, elevator, frame, rollerSet, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar, strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, def2025, frontIntake, funnel, heldCoral, modeledOn } from './common';

/*
 * Team 8044 Denham Venom, 2025 (Einstein, Archimedes captain). From the team photo: an
 * all-black robot built around a square black tower frame with a diagonal front brace, a wide
 * row of black compliant rollers on the carriage, blue LED accents and a black funnel.
 */
const FRAME = inches(27);
const BLACK = 0x16181b;
const BLUE_LED = 0x2f6bff;
const COLORS = { primary: BLUE_LED, accent: 0xc4c9cf, frame: BLACK };
const drivetrain = swerveConfig(FRAME, FRAME);
const ELEV_X = -inches(1);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLACK, cross: [inches(4), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '8044', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: BLACK, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [inches(1), inches(8)], wire: BLUE_LED });
  // Square black tower frame with a diagonal front brace
  const top = deck + 0.88;
  for (const z of [inches(11), -inches(11)]) {
    strut(m.root, [ELEV_X - inches(5), deck], [ELEV_X - inches(5), top], z, BLACK, inches(2), inches(1));
    strut(m.root, [ELEV_X + inches(5), deck], [ELEV_X + inches(5), top], z, BLACK, inches(2), inches(1));
    strut(m.root, [ELEV_X - inches(6), top], [ELEV_X + inches(6), top], z, BLACK, inches(2), inches(1));
    strut(m.root, [FRAME / 2 - inches(2), deck], [ELEV_X + inches(5), deck + 0.55], z, BLACK, inches(1), inches(1));
    ledBar(m.root, new THREE.Vector3(ELEV_X + inches(6.2), deck + inches(2), z), new THREE.Vector3(ELEV_X + inches(6.2), top - inches(2), z), BLUE_LED);
  }
  const span = new THREE.Group();
  strut(span, [-inches(12), 0], [inches(12), 0], 0, BLACK, inches(2), inches(1));
  span.rotation.y = Math.PI / 2;
  span.position.set(ELEV_X, top, 0);
  m.root.add(span);
  const carriage = elevator(m, { x: ELEV_X, deck, height: 0.8, width: inches(15), stages: 2, travel: 1.06, color: BLACK, stageColor: 0x2a2d32 });
  const ee = new THREE.Group();
  ee.position.set(inches(3), inches(5), 0);
  carriage.add(ee);
  rollerSet(m, ee, 'effector', [[inches(3), inches(2.2)], [inches(3), -inches(1.6)]], inches(13), [0x111111], [true, true]);
  heldCoral(m, ee, inches(1), inches(0.3));
  funnel(m, { x: -inches(9), y: deck + inches(15), width: inches(14), color: BLACK });
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.5, travel: 0.25, color: BLACK });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const venom8044 = def2025({
  id: 'venom-8044',
  teamNumber: '8044',
  teamName: 'Denham Venom',
  robotName: '2025 robot',
  location: 'Denham Springs, LA',
  archetype: 'Funnel-fed elevator',
  summary: 'All black with blue LEDs: a square tower frame around a fast elevator, a black funnel for station loads, CORAL on every level and a deep climb. Archimedes Division captain.',
  inspiredBy: modeledOn('8044'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Station funnel', description: 'Black funnel up top' },
    { name: 'Two-stage elevator', description: 'L1–L4 in a braced tower' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(40),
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
    net: false,
    elevator: { stow: 0.55, max: 1.96, speed: 2.8 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.12,
  },
});
