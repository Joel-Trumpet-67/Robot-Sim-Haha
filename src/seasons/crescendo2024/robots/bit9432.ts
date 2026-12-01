import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, shooter, swerveModules } from '../../../robot/kit';
import { ledBar, smoked, strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 9432 Team 8-Bit, 2024 (Championship winner, Daly alliance). From match photos: a low
 * robot with drilled silver A-frame side towers outlined in cyan LEDs, smoked polycarbonate side
 * windows, and a black-wheeled shooter at the apex; cyan LEDs along the bumpers.
 */
const FRAME = inches(26);
const APEX = { x: -inches(1), y: inches(19) };
const SILVER = 0xc4c9cf;
const CYAN = 0x3ff2f2;
const COLORS = { primary: CYAN, accent: SILVER, frame: 0x1c1e22 };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: SILVER, cross: [inches(4), -inches(6)], pan: 0x16181b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '9432' });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: 0x2b2e33, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(8), 0, Math.PI / 2], pdh: [inches(6), inches(7)], rio: [inches(6), -inches(7)], radio: [-inches(2), inches(8)], wire: CYAN });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: 0x2b2e33, rollerColors: [0x1e1e1e, 0x1e1e1e, 0x3a3d42] });
  // A-frame side towers (drilled tube), smoked windows inside them, cyan LED outlines
  const front: [number, number] = [FRAME / 2 - inches(3), deck];
  const back: [number, number] = [-FRAME / 2 + inches(3), deck];
  const apex: [number, number] = [APEX.x, APEX.y];
  for (const z of [inches(8.5), -inches(8.5)]) {
    strut(m.root, front, apex, z, SILVER);
    strut(m.root, back, apex, z, SILVER);
    strut(m.root, [front[0] - inches(4), deck + inches(5)], [back[0] + inches(4), deck + inches(5)], z, SILVER, inches(1), inches(1));
    const win = plate([front, apex, back], [], inches(0.12), smoked(), 0);
    win.position.z = z * 1.02;
    m.root.add(win);
    const side = Math.sign(z) * (inches(8.5) + inches(1.2));
    ledBar(m.root, new THREE.Vector3(front[0], front[1], side), new THREE.Vector3(apex[0], apex[1], side), CYAN);
    ledBar(m.root, new THREE.Vector3(back[0], back[1], side), new THREE.Vector3(apex[0], apex[1], side), CYAN);
  }
  heldNote(m, inches(1), deck + inches(4), 0);
  const L = inches(10);
  shooter(m, {
    pivotX: APEX.x,
    pivotH: APEX.y,
    length: L,
    width: inches(14),
    yaw: Math.PI,
    plateColor: SILVER,
    wheelColors: [0x16181b, 0x16181b],
    wheelR: inches(2),
    wheelsPerRow: 3,
    hood: false,
    rollers: [
      [L - inches(2.2), inches(2.2)],
      [inches(2.6), inches(2.6)],
    ],
    holes: [circle(inches(5), inches(0.5), inches(1.1)), circle(0, 0, inches(0.4), 10)],
  });
  climberTubes(m, { x: inches(3), deck, zs: [FRAME / 2 - inches(2.2), -FRAME / 2 + inches(2.2)], height: inches(15), travel: inches(18), color: SILVER });
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(4), CYAN);
  for (const x of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, x, BUMPER_TOP + inches(0.4), 0, FRAME - inches(4), CYAN, true);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const bit9432 = def2024({
  id: 'bit-9432',
  teamNumber: '9432',
  teamName: 'Team 8-Bit',
  robotName: '2024 robot',
  location: 'Las Vegas, NV',
  archetype: 'Low A-frame shooter',
  summary: 'Low and quick: a silver A-frame outlined in cyan LEDs carries the shooter at its apex, with smoked windows down each side.',
  inspiredBy: modeledOn('9432'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Fast gearing' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Apex shooter', description: 'Pivoting shooter on top of the A-frame' },
    { name: 'Climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 9, scoring: 8, auto: 7, endgame: 6, defense: 7 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(22),
  mass: 118 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: APEX.x, pivotH: APEX.y, length: inches(10), minAngle: 0.3, maxAngle: 1.25, exitSpeed: 14, pivotRate: 4.5, spinUpTime: 0.45, range: 6.5 },
    amp: true,
    trap: false,
    pass: true,
    climber: { extendTime: 1.0, liftTime: 1.5, liftHeight: 0.4 },
  },
});
