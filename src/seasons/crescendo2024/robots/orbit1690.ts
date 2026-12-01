import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, shooter, swerveModules } from '../../../robot/kit';
import { ledBar, sectorGear, strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_T, BUMPER_TOP, BUMPER_BOTTOM, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 1690 Orbit, 2024 (Championship winner, Daly captain). From match photos: low black
 * chassis, under-bumper intake with green compliant wheels, a long arm on a big sector-gear pivot
 * at the front carrying the shooter rollers at its upper end, green LED strips, climber hooks.
 */
const LEN = inches(26.5);
const WID = inches(26.5);
const PIVOT = { x: inches(6), y: inches(9) };
const ARM = inches(20);
const DARK = 0x2a2d32;
const GREEN = 0x37c84a;
const COLORS = { primary: 0x1d6fe0, accent: GREEN, frame: 0x1b1d21 };
const drivetrain = swerveConfig(LEN, WID, { driveRatio: 6.12, maxOmega: 2.5 * Math.PI });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: LEN, width: WID, color: COLORS.frame, cross: [inches(3), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: LEN, width: WID, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1690', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: 0x1d6fe0, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(9), inches(6), 0], pdh: [-inches(3), -inches(8)], rio: [-inches(9), -inches(8)], radio: [inches(1), inches(8)], wire: GREEN });
  groundIntake(m, { x: LEN / 2, deck, width: WID - inches(1), style: 'under', plateColor: DARK, rollerColors: [GREEN, GREEN, 0x1e1e1e] });
  // Arm towers with the pivot axle near the front
  for (const z of [inches(7.6), -inches(7.6)]) {
    strut(m.root, [PIVOT.x + inches(4), deck], [PIVOT.x, PIVOT.y], z, DARK, inches(1), inches(1));
    strut(m.root, [PIVOT.x - inches(5), deck], [PIVOT.x, PIVOT.y], z, DARK, inches(1), inches(1));
  }
  heldNote(m, inches(1), deck + inches(3), 0);
  const { pitchGroup } = shooter(m, {
    pivotX: PIVOT.x,
    pivotH: PIVOT.y,
    length: ARM,
    width: inches(13),
    yaw: Math.PI,
    plateColor: DARK,
    wheelColors: [0x16181b, 0x2a2d32],
    hood: false,
    wheelR: inches(1.6),
    wheelsPerRow: 3,
    rollers: [
      [ARM - inches(1.6), inches(2.2)],
      [ARM - inches(1.6), -inches(1.2)],
      [ARM - inches(5.2), inches(0.6)],
    ],
    outline: [
      [-inches(2), -inches(2)],
      [-inches(2), inches(2)],
      [ARM - inches(6), inches(3.4)],
      [ARM + inches(0.6), inches(4)],
      [ARM + inches(0.6), -inches(3)],
      [ARM - inches(6), -inches(3)],
    ],
    holes: [circle(inches(4), 0, inches(1.1)), circle(inches(8), inches(0.2), inches(1.2)), circle(inches(12), inches(0.2), inches(1.2)), circle(0, 0, inches(0.45), 10)],
  });
  // Large pocketed sector gear on the arm pivot
  for (const z of [inches(7.2), -inches(7.2)]) {
    const g = sectorGear(inches(6.5), Math.PI * 0.55, Math.PI * 1.45, 0x5b6068);
    g.position.z = z;
    pitchGroup.add(g);
  }
  climberTubes(m, { x: -inches(6), deck, zs: [WID / 2 - inches(2), -WID / 2 + inches(2)], height: inches(17), travel: inches(18), color: COLORS.frame });
  for (const z of [WID / 2 - inches(0.5), -WID / 2 + inches(0.5)])
    ledBar(m.root, new THREE.Vector3(LEN / 2 - inches(1), deck, z), new THREE.Vector3(LEN / 2 - inches(1), deck + inches(11), z), GREEN);
  // Amber status light at the front-left corner
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(inches(0.7), 12, 8), M.glow(0xff8a1a, 1.6));
  lamp.position.set(LEN / 2 - inches(1.5), deck + inches(1.5), -WID / 2 + inches(1.5));
  m.root.add(lamp);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const orbit1690 = def2024({
  id: 'orbit-1690',
  teamNumber: '1690',
  teamName: 'Orbit',
  robotName: '2024 robot',
  location: 'Binyamina, Israel',
  archetype: 'Arm shooter',
  summary: 'A long arm on a big sector-gear pivot lifts the shooter rollers high; a green-wheeled under-bumper intake feeds it. Built to win the Championship.',
  inspiredBy: modeledOn('1690'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Green compliant wheels' },
    { name: 'Arm shooter', description: 'Sector-gear arm puts the rollers high for SPEAKER and AMP' },
    { name: 'Climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: LEN,
  frameWidth: WID,
  height: inches(26),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(LEN, WID),
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: PIVOT.x, pivotH: PIVOT.y, length: ARM, minAngle: 0.25, maxAngle: 1.3, exitSpeed: 15.5, pivotRate: 5, spinUpTime: 0.4, range: 8 },
    amp: true,
    trap: false,
    pass: true,
    climber: { extendTime: 0.9, liftTime: 1.3, liftHeight: 0.4 },
  },
});
