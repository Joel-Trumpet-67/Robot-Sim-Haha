import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate, triPocket } from '../../../robot/parts';
import { bumpers, electronics, frame, groundIntake, shooter, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 2056 OP Robotics, 2024 "Low Key" (Einstein, Galileo captain). From the team's reveal
 * media: a very low robot with tall black triangular side plates (silver truss pocketing), red
 * LED strips on their leading edges and a black-wheeled shooter at the back. No climber is
 * visible in the reference media.
 */
const FRAME = inches(27);
const PIVOT = { x: -inches(5), y: inches(13.5) };
const RED_LED = 0xff2a4a;
const COLORS = { primary: 0x8a3ce0, accent: 0xc4c9cf, frame: 0x16181b };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [inches(5), -inches(5)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2056' });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: 0xc4c9cf, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(6), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(1), inches(8)], wire: RED_LED });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: 0x16181b, rollerColors: [0x1e1e1e, 0x8a3ce0, 0x1e1e1e] });
  // Tall triangular black side plates with truss pocketing
  const a: [number, number] = [FRAME / 2 - inches(4), deck];
  const b: [number, number] = [-FRAME / 2 + inches(2), deck];
  const c: [number, number] = [PIVOT.x - inches(1), PIVOT.y + inches(3)];
  for (const z of [inches(8.6), -inches(8.6)]) {
    const p = plate([a, c, b], [triPocket([inches(4), deck + inches(1)], [-inches(1), deck + inches(8)], [-inches(4), deck + inches(1)]), circle(PIVOT.x, PIVOT.y, inches(0.45), 10)], inches(0.19), M.anodized(0x121316));
    p.position.z = z;
    m.root.add(p);
    const inner = plate([[inches(3.4), deck + inches(1.4)], [-inches(0.9), deck + inches(7.2)], [-inches(3.6), deck + inches(1.4)]], [], inches(0.08), M.anodized(0xc4c9cf), 0);
    inner.position.z = z * 0.97;
    m.root.add(inner);
    const side = Math.sign(z) * (inches(8.6) + inches(0.25));
    ledBar(m.root, new THREE.Vector3(a[0] - inches(0.5), a[1], side), new THREE.Vector3(c[0] + inches(1), c[1] - inches(1), side), RED_LED);
  }
  heldNote(m, inches(1), deck + inches(3), 0);
  shooter(m, {
    pivotX: PIVOT.x,
    pivotH: PIVOT.y,
    length: inches(10),
    width: inches(16),
    yaw: Math.PI,
    plateColor: 0x16181b,
    wheelColors: [0x16181b, 0x2a2d32],
    hood: false,
    wheelR: inches(2),
    wheelsPerRow: 3,
  });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const opr2056 = def2024({
  id: 'lowkey-2056',
  teamNumber: '2056',
  teamName: 'OP Robotics',
  robotName: 'Low Key',
  location: 'Stoney Creek, ON',
  archetype: 'Low profile',
  summary: 'Built low enough to run under the STAGE: tall triangular side plates guard a back shooter, with red LEDs on the leading edges.',
  inspiredBy: modeledOn('2056', 'Low Key'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Low, fast modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Back shooter', description: 'Pivoting, black wheels' },
  ],
  ratings: { speed: 10, scoring: 8, auto: 9, endgame: 2, defense: 7 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(18.5),
  mass: 118 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(10), minAngle: 0.3, maxAngle: 1.25, exitSpeed: 14.5, pivotRate: 5, spinUpTime: 0.4, range: 7 },
    amp: true,
    trap: false,
    pass: true,
    climber: null,
  },
});
