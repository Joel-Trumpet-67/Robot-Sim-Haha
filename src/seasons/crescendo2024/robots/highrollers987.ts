import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate, roundedRect } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, shooter, swerveModules, towers } from '../../../robot/kit';
import type { Alliance } from '../../types';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2024, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 987 HIGHROLLERS, 2024 (Einstein, Galileo). From the (small) TBA match photo: silver
 * aluminum frame and side plates, a dark shooter on top running large green compliant wheels.
 * Details beyond that are not visible in the reference and are kept generic.
 */
const FRAME = inches(27);
const PIVOT = { x: -inches(2), y: inches(15) };
const GREEN = 0x3fd24a;
const SILVER = 0xc4c9cf;
const COLORS = { primary: GREEN, accent: SILVER, frame: SILVER };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: SILVER, cross: [inches(4), -inches(6)], pan: 0x8d939a });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '987', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: SILVER, housing: 0x2b2e33 });
  electronics(m, { deck, battery: [inches(5), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(9), -inches(8)], wire: 0xd8432b });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: SILVER, rollerColors: [GREEN, 0x1e1e1e, GREEN] });
  // Silver side plates around the shooter towers
  for (const z of [FRAME / 2 - inches(1.5), -FRAME / 2 + inches(1.5)]) {
    const p = plate(
      [
        [FRAME / 2 - inches(2), deck],
        [FRAME / 2 - inches(2), deck + inches(5)],
        [-FRAME / 2 + inches(2), deck + inches(9)],
        [-FRAME / 2 + inches(2), deck],
      ],
      [roundedRect(inches(4), deck + inches(2.6), inches(6), inches(2.6), inches(0.6), true), roundedRect(-inches(5), deck + inches(3.6), inches(6), inches(3.6), inches(0.6), true)],
      inches(0.1),
      M.anodized(SILVER),
    );
    p.position.z = z;
    m.root.add(p);
  }
  towers(m, PIVOT.x, PIVOT.y, deck, inches(15), 0x2b2e33);
  heldNote(m, inches(2), deck + inches(3.6), -0.2);
  shooter(m, {
    pivotX: PIVOT.x,
    pivotH: PIVOT.y,
    length: inches(12),
    width: inches(14),
    yaw: Math.PI,
    plateColor: 0x24272c,
    wheelColors: [GREEN, GREEN],
    hood: true,
    wheelR: inches(2.2),
    wheelWidth: inches(2),
    wheelsPerRow: 2,
    holes: [circle(inches(4), 0, inches(1.2)), circle(inches(8), inches(0.6), inches(1.1)), circle(0, 0, inches(0.4), 10)],
  });
  climberTubes(m, { x: inches(7), deck, zs: [FRAME / 2 - inches(2.6), -FRAME / 2 + inches(2.6)], height: inches(16), travel: inches(18), color: SILVER });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const highrollers987 = def2024({
  id: 'highrollers-987',
  teamNumber: '987',
  teamName: 'HIGHROLLERS',
  robotName: '2024 robot',
  location: 'Las Vegas, NV',
  archetype: 'Pivot shooter',
  summary: 'A silver workhorse with a green-wheeled pivot shooter on top; consistent SPEAKER cycles and a reliable climb.',
  inspiredBy: modeledOn('987'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Green compliant rollers' },
    { name: 'Pivot shooter', description: 'Large green compliant wheels' },
    { name: 'Climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 8, scoring: 8, auto: 7, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(24),
  mass: 123 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(12), minAngle: 0.3, maxAngle: 1.3, exitSpeed: 14, pivotRate: 4, spinUpTime: 0.5, range: 6.5 },
    amp: true,
    trap: false,
    pass: true,
    climber: { extendTime: 1.0, liftTime: 1.5, liftHeight: 0.4 },
  },
});
