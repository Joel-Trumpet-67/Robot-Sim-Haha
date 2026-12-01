import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, circle, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, panel, shooter, swerveModules, towers } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { CrescendoMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, heldNote, swerveConfig } from './common';

/*
 * Inspired by Team 1690 Orbit's 2024 Championship-winning run. Our interpretation: a fast,
 * long-range scorer whose high pivot shooter fires forward over an under-bumper intake.
 * Fan-made, not a replica.
 */
const LEN = inches(28);
const WID = inches(24);
const PIVOT = { x: -inches(8), y: inches(14) };
const COLORS = { primary: 0x14b8d4, accent: 0xf4f6f8, frame: 0x1b1d21 };
const drivetrain = swerveConfig(LEN, WID, { driveRatio: 6.12, maxOmega: 2.5 * Math.PI });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: LEN, width: WID, color: COLORS.frame, cross: [-inches(2)], crossLight: [inches(7)] });
  bumpers(m, { length: LEN, width: WID, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1690', split: true });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: 0xe8e8e8, housing: 0x1b1d21, motorBody: 0x101114 });
  electronics(m, { deck, battery: [inches(1), inches(5.5)], pdh: [-inches(4), -inches(6)], rio: [inches(9), -inches(6)], radio: [inches(9), inches(6)], wire: 0x14b8d4 });
  groundIntake(m, { x: LEN / 2, deck, width: WID - inches(1), style: 'under', plateColor: COLORS.primary, rollerColors: [0x14b8d4, 0x1e1e1e, 0x1e1e1e] });
  // Feed ramp from intake up to the shooter (pocketed side plates)
  for (const z of [inches(6.4), -inches(6.4)]) {
    const ramp = plate(
      [
        [inches(10), deck],
        [inches(10), deck + inches(3)],
        [PIVOT.x + inches(2), PIVOT.y - inches(1)],
        [PIVOT.x - inches(1), PIVOT.y - inches(3)],
        [PIVOT.x, deck],
      ],
      [circle(inches(1), deck + inches(3.5), inches(1.4)), circle(-inches(4), deck + inches(6), inches(1))],
      inches(0.19),
      M.anodized(COLORS.frame),
    );
    ramp.position.z = z;
    m.root.add(ramp);
  }
  heldNote(m, inches(1), deck + inches(5.5), 0.45);
  towers(m, PIVOT.x, PIVOT.y, deck, inches(15), COLORS.primary);
  shooter(m, { pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(13), width: inches(12.5), yaw: 0, plateColor: COLORS.accent, wheelColors: [0x14b8d4, 0x1e1e1e], rows: 2 });
  climberTubes(m, { x: inches(5), deck, zs: [WID / 2 - inches(2), -WID / 2 + inches(2)], height: inches(16), travel: inches(17), color: COLORS.frame });
  panel(m, m.root, inches(10), inches(4), -inches(9), deck + inches(4), WID / 2 - inches(0.8), 0, COLORS.primary);
  panel(m, m.root, inches(10), inches(4), -inches(9), deck + inches(4), -WID / 2 + inches(0.8), 0, COLORS.primary);
  for (const z of [WID / 2 + inches(0.05), -WID / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, LEN - inches(10), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const orbit1690: RobotDefinition<CrescendoMech> = {
  id: 'orbit-1690',
  season: 'crescendo-2024',
  teamNumber: '1690',
  teamName: 'Orbit',
  robotName: 'Long-Range Scorer',
  location: 'Binyamina, Israel',
  archetype: 'High-speed scoring specialist',
  summary: 'The fastest robot in the roster with the longest shot. Its front-firing shooter scores from the wing line and feeds across the field.',
  inspiredBy: "Inspired by Team 1690 Orbit's 2024 Championship-winning run. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'L3 gearing, 28" × 24" frame' },
    { name: 'Under-bumper intake', description: 'Feeds a ramp straight into the shooter' },
    { name: 'High pivot shooter', description: 'Fires forward, 8 m range, fast pivot' },
    { name: 'Climber', description: 'Twin telescoping hooks' },
  ],
  ratings: { speed: 10, scoring: 9, auto: 8, endgame: 6, defense: 6 },
  drivetrain,
  frameLength: LEN,
  frameWidth: WID,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(27),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: LEN / 2 + BUMPER_T - 0.07, xMax: LEN / 2 + BUMPER_T + 0.24, halfWidth: WID / 2 - inches(1.5), maxHeight: 0.12 },
    shooter: { mount: 'pivot', yaw: 0, pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(13), minAngle: 0.15, maxAngle: 1.25, exitSpeed: 16, pivotRate: 5, spinUpTime: 0.4, range: 8 },
    amp: true,
    trap: false,
    pass: true,
    climber: { extendTime: 0.9, liftTime: 1.3, liftHeight: 0.4 },
  },
};
