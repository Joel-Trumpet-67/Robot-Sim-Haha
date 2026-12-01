import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, circle, plate, tube } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, shooter, swerveModules, towers } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { CrescendoMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, heldNote, swerveConfig } from './common';

/*
 * KESTREL — original design, fictional Team 24601 "Ironbark Robotics". Over-bumper intake
 * feeding a pivoting dual-flywheel shooter that fires out the back; telescoping climber.
 */
const FRAME = inches(27);
const PIVOT = { x: -inches(1), y: inches(10.5) };
const COLORS = { primary: 0x17b3a3, accent: 0xf2b134, frame: 0x2a2d31 };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [-inches(4)], crossLight: [inches(6)] });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '24601' });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: COLORS.accent });
  electronics(m, { deck, battery: [-inches(9.2), inches(6.5)], pdh: [inches(8), -inches(7.5)], rio: [inches(8.5), inches(7)], radio: [-inches(9), -inches(6.5)] });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'over', plateColor: COLORS.primary, rollerColors: [0x37b24d, 0xe8641c, 0xe8641c] });
  // Indexer tunnel (polycarb side plates)
  for (const z of [inches(7.6), -inches(7.6)]) {
    const side = plate(
      [
        [inches(11), deck],
        [inches(11), deck + inches(5)],
        [-inches(2), PIVOT.y + inches(1)],
        [-inches(4), PIVOT.y - inches(2)],
        [-inches(2), deck],
      ],
      [circle(inches(4), deck + inches(3), inches(1.1))],
      inches(0.19),
      M.polycarb(),
      0,
    );
    side.position.z = z;
    m.root.add(side);
  }
  heldNote(m, inches(3), deck + inches(3.6));
  towers(m, PIVOT.x, PIVOT.y, deck, inches(18), COLORS.frame);
  shooter(m, { pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(14), width: inches(15.5), yaw: Math.PI, plateColor: COLORS.primary, wheelColors: [0xe8641c, 0x1e1e1e], rows: 3 });
  climberTubes(m, { x: -inches(6), deck, zs: [FRAME / 2 - inches(2.5), -FRAME / 2 + inches(2.5)], height: inches(18), travel: inches(20), color: COLORS.accent });
  const crossbar = tube(FRAME - inches(5), inches(1), inches(1), COLORS.frame);
  crossbar.rotation.y = Math.PI / 2;
  crossbar.position.set(-inches(6), deck + inches(17.5), 0);
  m.root.add(crossbar);
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(8), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const kestrel: RobotDefinition<CrescendoMech> = {
  id: 'kestrel-24601',
  season: 'crescendo-2024',
  teamNumber: '24601',
  teamName: 'Ironbark Robotics',
  robotName: 'Kestrel',
  location: 'Original design',
  archetype: 'All-rounder',
  summary: 'Compact, low-slung swerve bot. Fits under the STAGE, shoots out the back from anywhere in the wing, scores the AMP and TRAP, and climbs.',
  mechanisms: [
    { name: 'Swerve drive', description: 'L2 Kraken X60 modules, 6.75:1, 4" wheels' },
    { name: 'Over-bumper intake', description: 'Full-width compliant roller intake' },
    { name: 'Pivoting shooter', description: 'Three-row flywheel shooter, auto-aim, AMP + passes' },
    { name: 'Telescoping climber', description: 'Twin hooks for the STAGE chain, TRAP capable' },
  ],
  ratings: { speed: 7, scoring: 7, auto: 7, endgame: 8, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(26),
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.06, xMax: FRAME / 2 + BUMPER_T + 0.24, halfWidth: FRAME / 2 - inches(2), maxHeight: 0.12 },
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(14), minAngle: 0.25, maxAngle: 1.3, exitSpeed: 13.5, pivotRate: 3.5, spinUpTime: 0.5, range: 6.5 },
    amp: true,
    trap: true,
    pass: true,
    climber: { extendTime: 1.1, liftTime: 1.6, liftHeight: 0.42 },
  },
};

