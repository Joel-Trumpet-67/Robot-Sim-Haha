import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate, roundedRect } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, shooter, swerveModules, towers } from '../../../robot/kit';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 6328 Mechanical Advantage, 2024 (Einstein, Hopper captain). From match photos: blue
 * anodized drilled tube, black pocketed shooter plates with white roller wheels and a tan feed
 * plate, bright white LED strips along the sides, under-bumper intake.
 */
const FRAME = inches(26);
const PIVOT = { x: -inches(4), y: inches(12) };
const BLUE = 0x1f5fd6;
const COLORS = { primary: BLUE, accent: 0xf2f2f2, frame: BLUE };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLUE, cross: [inches(5), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '6328' });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(3), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(9), inches(8)], wire: 0x2f74ff });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: BLUE, rollerColors: [0xf2f2f2, 0x1e1e1e, 0xf2f2f2] });
  towers(m, PIVOT.x, PIVOT.y, deck, inches(14.5), BLUE);
  heldNote(m, inches(1), deck + inches(3.5), -0.2);
  const L = inches(14);
  const { pitchGroup } = shooter(m, {
    pivotX: PIVOT.x,
    pivotH: PIVOT.y,
    length: L,
    width: inches(13),
    yaw: Math.PI,
    plateColor: 0x16181b,
    wheelColors: [0xf4f4f4, 0xdedede],
    hood: false,
    wheelR: inches(1.25),
    wheelWidth: inches(1.2),
    wheelsPerRow: 5,
    rollers: [
      [L - inches(1.4), inches(3)],
      [L - inches(1.4), -inches(0.6)],
      [inches(4), inches(2)],
    ],
    holes: [circle(L * 0.45, inches(0.6), inches(1.2)), roundedRect(L * 0.75, inches(0.8), inches(2.2), inches(1.6), inches(0.4), true), circle(0, 0, inches(0.4), 10)],
  });
  // Tan feed plate between the rollers
  const feed = plate(roundedRect(0, 0, L * 0.7, inches(12), inches(0.5)), [], inches(0.15), M.plastic(0xc8a06a, 0.7), 0);
  feed.rotation.x = -Math.PI / 2;
  feed.position.set(L * 0.5, inches(1.2), 0);
  pitchGroup.add(feed);
  climberTubes(m, { x: inches(6), deck, zs: [FRAME / 2 - inches(2.2), -FRAME / 2 + inches(2.2)], height: inches(16), travel: inches(18), color: BLUE });
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.5), z, FRAME - inches(5), 0xffffff);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const mechadv6328 = def2024({
  id: 'ma-6328',
  teamNumber: '6328',
  teamName: 'Mechanical Advantage',
  robotName: '2024 robot',
  location: 'Littleton, MA',
  archetype: 'Pivot shooter',
  summary: 'A clean blue drilled-tube robot with a white-roller pivot shooter that does SPEAKER, AMP and long passes; Hopper Division captain.',
  inspiredBy: modeledOn('6328'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Fast inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Pivot shooter', description: 'White roller wheels, wide angle range' },
    { name: 'Climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 7, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(24),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(14), minAngle: 0.2, maxAngle: 1.3, exitSpeed: 15, pivotRate: 5, spinUpTime: 0.4, range: 7.5 },
    amp: true,
    trap: false,
    pass: true,
    climber: { extendTime: 0.9, liftTime: 1.4, liftHeight: 0.4 },
  },
});
