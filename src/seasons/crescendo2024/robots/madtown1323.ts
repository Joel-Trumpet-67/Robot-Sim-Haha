import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, triPocket } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, shooter, swerveModules } from '../../../robot/kit';
import { sidePanels, strut } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 1323 MadTown Robotics, 2024 (Einstein finalist, Newton). From pit photos: blue anodized
 * tube everywhere, a long blue truss arm pivoting at the back-top that lies diagonally across the
 * robot and carries large black rollers at its front end, black arm/side panels with team
 * graphics, blue triangulated side towers and an under-bumper intake.
 */
const FRAME = inches(27);
const PIVOT = { x: -inches(10), y: inches(18) };
const ARM = inches(23);
const BLUE = 0x1f5fd6;
const COLORS = { primary: BLUE, accent: 0x16181b, frame: BLUE };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLUE, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1323', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(2), 0, Math.PI / 2], pdh: [-inches(4), inches(8)], rio: [-inches(4), -inches(8)], radio: [inches(8), inches(8)], wire: 0x2f74ff });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: 0x16181b, rollerColors: [0x1e1e1e, BLUE, 0x1e1e1e] });
  // Blue triangulated towers carrying the arm pivot at the back
  for (const z of [inches(9.5), -inches(9.5)]) {
    strut(m.root, [-FRAME / 2 + inches(2), deck], [PIVOT.x, PIVOT.y], z, BLUE);
    strut(m.root, [inches(2), deck], [PIVOT.x, PIVOT.y], z, BLUE);
    strut(m.root, [-FRAME / 2 + inches(4), deck + inches(7)], [-inches(1), deck + inches(5)], z, BLUE, inches(1), inches(1));
  }
  heldNote(m, -inches(2), deck + inches(4), 0);
  const { pitchGroup } = shooter(m, {
    pivotX: PIVOT.x,
    pivotH: PIVOT.y,
    length: ARM,
    width: inches(16),
    yaw: 0,
    plateColor: BLUE,
    wheelColors: [0x16181b, 0x16181b],
    hood: false,
    wheelR: inches(2.2),
    wheelWidth: inches(3),
    wheelsPerRow: 3,
    rollers: [
      [ARM - inches(2), inches(2.8)],
      [ARM - inches(2), -inches(2)],
    ],
    outline: [
      [-inches(2), -inches(1.6)],
      [-inches(2), inches(1.6)],
      [ARM - inches(7), inches(2.2)],
      [ARM + inches(0.8), inches(5.4)],
      [ARM + inches(0.8), -inches(4.6)],
      [ARM - inches(7), -inches(2.2)],
    ],
    holes: [0, 1, 2, 3].map((k) => triPocket([inches(1 + k * 3.8), -inches(1)], [inches(2.9 + k * 3.8), inches(1)], [inches(4.8 + k * 3.8), -inches(1)])),
  });
  // Black arm panels with team graphics
  sidePanels(
    pitchGroup,
    [
      [inches(1), -inches(1.4)],
      [ARM - inches(7), -inches(1.9)],
      [ARM - inches(7), inches(1.9)],
      [inches(1), inches(1.4)],
    ],
    inches(8.3),
    M.plastic(0x101114, 0.45),
    { text: 'MADTOWN ROBOTICS', textBox: [ARM / 2 - inches(2.5), 0, inches(12), inches(1.6)] },
  );
  climberTubes(m, { x: inches(6), deck, zs: [FRAME / 2 - inches(2.4), -FRAME / 2 + inches(2.4)], height: inches(17), travel: inches(18), color: BLUE });
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.6), inches(0.6), inches(20), 16), M.anodized(BLUE));
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(PIVOT.x, PIVOT.y, 0);
  m.root.add(crossbar);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const madtown1323 = def2024({
  id: 'madtown-1323',
  teamNumber: '1323',
  teamName: 'MadTown Robotics',
  robotName: '2024 robot',
  location: 'Madera, CA',
  archetype: 'Long-arm shooter',
  summary: 'A long blue truss arm pivots from the back and swings its big black rollers high to shoot over defenders, then reaches for the AMP.',
  inspiredBy: modeledOn('1323'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Truss arm shooter', description: 'Back-pivot arm with large black rollers' },
    { name: 'Climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(25),
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'pivot', yaw: 0, pivotX: PIVOT.x, pivotH: PIVOT.y, length: ARM, minAngle: 0.2, maxAngle: 1.3, exitSpeed: 15, pivotRate: 4, spinUpTime: 0.45, range: 7.5 },
    amp: true,
    trap: false,
    pass: true,
    climber: { extendTime: 1.0, liftTime: 1.4, liftHeight: 0.4 },
  },
});
