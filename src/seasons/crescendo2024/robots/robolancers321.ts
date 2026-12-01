import * as THREE from 'three';
import { inches } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate, roundedRect, tube } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, rollerSet, shooter, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig } from './common';

/*
 * Team 321 RoboLancers, 2024 (Championship winner, Daly alliance). From match photos: dark
 * frame and black pocketed side plates, an over-the-bumper intake and short fixed shooter run on
 * multicolored compliant wheels (green / yellow / orange) with clear tubes, silver climber
 * columns at the front and vertical green LED strips.
 */
const LEN = inches(27);
const WID = inches(25);
const PIVOT = { x: -inches(4), y: inches(15) };
const GREEN = 0x2ee86a;
const COLORS = { primary: GREEN, accent: 0xf2c418, frame: 0x1b1d21 };
const drivetrain = swerveConfig(LEN, WID, { driveRatio: 6.75 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: LEN, width: WID, color: COLORS.frame, cross: [inches(2), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: LEN, width: WID, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '321' });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: 0x3a3d42, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(3), -inches(7)], rio: [inches(3), inches(7)], radio: [-inches(3), inches(8)], wire: 0xd8432b });
  groundIntake(m, { x: LEN / 2, deck, width: WID - inches(1), style: 'over', plateColor: 0x24272c, rollerColors: [GREEN, 0xf2c418, 0xff8a1a], reach: inches(11) });
  // Black pocketed side plates holding the indexer and shooter
  for (const z of [WID / 2 - inches(3), -(WID / 2 - inches(3))]) {
    const p = plate(
      [
        [LEN / 2 - inches(5), deck],
        [LEN / 2 - inches(3), deck + inches(9)],
        [PIVOT.x + inches(3), PIVOT.y + inches(3)],
        [PIVOT.x - inches(5), PIVOT.y + inches(1)],
        [-LEN / 2 + inches(4), deck + inches(4)],
        [-LEN / 2 + inches(4), deck],
      ],
      [circle(inches(4), deck + inches(5), inches(2)), circle(-inches(4), deck + inches(6), inches(2.2)), roundedRect(inches(8), deck + inches(4), inches(4), inches(3), inches(0.5), true)],
      inches(0.19),
      M.anodized(0x15171b),
    );
    p.position.z = z;
    m.root.add(p);
  }
  // Indexer: multicolored compliant rollers with clear polycarbonate tubes between the plates
  rollerSet(m, m.root, 'intake', [[inches(6), deck + inches(7)], [inches(1), deck + inches(9)], [-inches(4), deck + inches(11)]], WID - inches(6.5), [GREEN, 0xf2c418, 0xff8a1a], [true, true, true]);
  for (const [x, y] of [
    [inches(3.5), deck + inches(10.5)],
    [-inches(1.5), deck + inches(12.5)],
  ]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.8), inches(0.8), WID - inches(6.5), 16, 1, true), M.polycarb());
    t.rotation.x = Math.PI / 2;
    t.position.set(x, y, 0);
    m.root.add(t);
  }
  heldNote(m, inches(1), deck + inches(8), -0.4);
  shooter(m, { pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(9), width: WID - inches(6.5), yaw: Math.PI, plateColor: 0x15171b, wheelColors: [0xff8a1a, GREEN], rows: 2, hood: false, wheelR: inches(1.6) });
  // Silver climber columns at the front and the vertical green LED strips
  climberTubes(m, { x: inches(8), deck, zs: [WID / 2 - inches(1.6), -WID / 2 + inches(1.6)], height: inches(18), travel: inches(18), color: 0xc9ced4 });
  for (const z of [WID / 2 - inches(0.4), -WID / 2 + inches(0.4)]) ledBar(m.root, new THREE.Vector3(LEN / 2 - inches(1), deck, z), new THREE.Vector3(LEN / 2 - inches(1), deck + inches(16), z), GREEN);
  const bar = tube(WID - inches(2), inches(1), inches(1), 0x1b1d21);
  bar.rotation.y = Math.PI / 2;
  bar.position.set(-LEN / 2 + inches(2), deck + inches(12), 0);
  m.root.add(bar);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const robolancers321 = def2024({
  id: 'lancer-321',
  teamNumber: '321',
  teamName: 'RoboLancers',
  robotName: '2024 robot',
  location: 'Philadelphia, PA',
  archetype: 'Defense and close shots',
  summary: 'A tough, compact bot: over-the-bumper intake and a short fixed shooter on bright compliant wheels. Scores from the SUBWOOFER and plays strong defense.',
  inspiredBy: modeledOn('321'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Defense-ready' },
    { name: 'Over-the-bumper intake', description: 'Multicolored compliant wheels' },
    { name: 'Fixed shooter', description: 'SUBWOOFER shots and passes' },
    { name: 'Climber', description: 'Front climber columns' },
  ],
  ratings: { speed: 8, scoring: 6, auto: 6, endgame: 6, defense: 10 },
  drivetrain,
  frameLength: LEN,
  frameWidth: WID,
  height: inches(24),
  mass: 67,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: LEN / 2 + BUMPER_T - 0.06, xMax: LEN / 2 + BUMPER_T + 0.18, halfWidth: WID / 2 - inches(2), maxHeight: 0.12 },
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(9), minAngle: 1.12, maxAngle: 1.12, exitSpeed: 11, pivotRate: 3, spinUpTime: 0.6, range: 1.8, fixedAngle: 1.12 },
    amp: false,
    trap: false,
    pass: true,
    climber: { extendTime: 1.2, liftTime: 1.8, liftHeight: 0.4 },
  },
});
