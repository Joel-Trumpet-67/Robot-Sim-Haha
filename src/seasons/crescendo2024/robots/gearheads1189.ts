import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, shooter, swerveModules } from '../../../robot/kit';
import { strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig } from './common';

/*
 * Team 1189 Gearheads, 2024 (Einstein finalist, Newton). From match photos: a low robot whose
 * long black arm (yellow gussets and brackets, orange and blue rollers) lies flat over the
 * chassis from a back pivot to an over-the-bumper intake; yellow-and-black throughout.
 */
const FRAME = inches(27);
const PIVOT = { x: -inches(10), y: inches(9) };
const ARM = inches(22);
const YELLOW = 0xf5c400;
const COLORS = { primary: YELLOW, accent: 0x16181b, frame: 0x1b1d21 };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function gusset(parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = plate(
    [
      [x - inches(1.8), y - inches(1.6)],
      [x + inches(1.8), y - inches(1.6)],
      [x + inches(1.8), y + inches(0.6)],
      [x, y + inches(2)],
      [x - inches(1.8), y + inches(0.6)],
    ],
    [circle(x, y, inches(0.45), 10)],
    inches(0.19),
    M.anodized(YELLOW),
  );
  g.position.z = z;
  parent.add(g);
}

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [inches(4), -inches(4)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1189', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: YELLOW, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(4), 0, Math.PI / 2], pdh: [-inches(4), inches(8)], rio: [-inches(4), -inches(8)], radio: [inches(9), inches(8)], wire: YELLOW });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'over', plateColor: YELLOW, rollerColors: [0xff8a1a, 0x1f5fd6, 0xff8a1a], reach: inches(10) });
  // Pivot uprights with yellow gussets
  for (const z of [inches(8.4), -inches(8.4)]) {
    strut(m.root, [PIVOT.x - inches(2), deck], [PIVOT.x, PIVOT.y], z, 0x1b1d21, inches(1), inches(1));
    strut(m.root, [PIVOT.x + inches(5), deck], [PIVOT.x, PIVOT.y], z, 0x1b1d21, inches(1), inches(1));
    gusset(m.root, PIVOT.x, PIVOT.y, z * 1.06);
  }
  heldNote(m, inches(1), deck + inches(4), 0);
  const { pitchGroup } = shooter(m, {
    pivotX: PIVOT.x,
    pivotH: PIVOT.y,
    length: ARM,
    width: inches(14),
    yaw: 0,
    plateColor: 0x16181b,
    wheelColors: [0xff8a1a, 0x1f5fd6],
    hood: false,
    wheelR: inches(1.4),
    wheelsPerRow: 5,
    rollers: [
      [ARM - inches(1.6), inches(1.4)],
      [ARM - inches(5), inches(1.8)],
      [inches(8), inches(1.6)],
    ],
    outline: [
      [-inches(1.6), -inches(1.2)],
      [-inches(1.6), inches(1.2)],
      [ARM + inches(0.6), inches(2)],
      [ARM + inches(0.6), -inches(1.2)],
    ],
    holes: [circle(0, 0, inches(0.4), 10)],
  });
  for (const z of [inches(7.3), -inches(7.3)]) {
    gusset(pitchGroup, ARM - inches(3), 0, z * 1.05);
    gusset(pitchGroup, inches(9), 0, z * 1.05);
  }
  climberTubes(m, { x: inches(2), deck, zs: [FRAME / 2 - inches(2.2), -FRAME / 2 + inches(2.2)], height: inches(15), travel: inches(20), color: YELLOW });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const gearheads1189 = def2024({
  id: 'gearheads-1189',
  teamNumber: '1189',
  teamName: 'Gearheads',
  robotName: '2024 robot',
  location: 'Grosse Pointe, MI',
  archetype: 'Low-arm shooter',
  summary: 'A long yellow-and-black arm lies flat across the chassis, scoops over the bumper and swings up to shoot: low, fast and under the STAGE.',
  inspiredBy: modeledOn('1189'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Over-the-bumper intake', description: 'On the end of the arm' },
    { name: 'Arm shooter', description: 'Back-pivot arm, orange and blue rollers' },
    { name: 'Climber', description: 'Yellow telescoping hooks' },
  ],
  ratings: { speed: 9, scoring: 8, auto: 7, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(18),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.06, xMax: FRAME / 2 + BUMPER_T + 0.2, halfWidth: FRAME / 2 - inches(2), maxHeight: 0.12 },
    shooter: { mount: 'pivot', yaw: 0, pivotX: PIVOT.x, pivotH: PIVOT.y, length: ARM, minAngle: 0.25, maxAngle: 1.25, exitSpeed: 14, pivotRate: 4, spinUpTime: 0.5, range: 6.5 },
    amp: true,
    trap: false,
    pass: true,
    climber: { extendTime: 1.0, liftTime: 1.5, liftHeight: 0.4 },
  },
});
