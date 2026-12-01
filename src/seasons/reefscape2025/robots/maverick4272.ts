import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, elevator, frame, led, panel, swerveConfig, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { ReefMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, algaeWheels, coralEffector, funnel } from './common';

/*
 * Inspired by Team 4272 Maverick Robotics' role on the 2025 Championship-winning alliance.
 * Our interpretation: a station-fed CORAL specialist built for consistency: a funnel feeds a
 * fast, precise end effector, and it never misses a placement. Fan-made, not a replica.
 */
const FRAME = inches(26);
const COLORS = { primary: 0x1f4e8c, accent: 0xf2b134, frame: 0x22262c };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [0], crossLight: [inches(7), -inches(7)] });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4272', numberColor: '#ffd36b' });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: COLORS.accent, housing: 0x1b1d21 });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [-inches(2), -inches(8)], wire: COLORS.accent });
  funnel(m, { x: inches(6), y: deck + inches(18), width: FRAME - inches(4), color: COLORS.accent });
  const carriage = elevator(m, { x: inches(1), deck, height: 0.76, width: inches(14), stages: 2, travel: 1.08, color: COLORS.frame, stageColor: COLORS.primary });
  coralEffector(m, carriage, { x: inches(2.5), y: inches(5), width: inches(12), plate: COLORS.accent, roller: COLORS.primary, tilt: -0.25 });
  algaeWheels(m, carriage, { x: inches(3), y: -inches(1.5), width: inches(9), color: COLORS.primary, ballX: inches(9), ballY: -inches(4) });
  climberTubes(m, { x: -inches(8), deck, zs: [FRAME / 2 - inches(2.5), -FRAME / 2 + inches(2.5)], height: inches(16), travel: inches(14), color: COLORS.accent });
  panel(m, m.root, inches(9), inches(5), -inches(5), deck + inches(3.5), FRAME / 2 - inches(1), 0, COLORS.primary);
  panel(m, m.root, inches(9), inches(5), -inches(5), deck + inches(3.5), -FRAME / 2 + inches(1), 0, COLORS.primary);
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(6), COLORS.accent);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const maverick4272: RobotDefinition<ReefMech> = {
  id: 'maverick-4272',
  season: 'reefscape-2025',
  teamNumber: '4272',
  teamName: 'Maverick Robotics',
  robotName: 'Station Specialist',
  location: 'Lafayette, IN',
  archetype: 'Extremely consistent scorer',
  summary: 'A funnel-fed CORAL machine. No ground intake, but the fastest, most precise placements on every level, plus a shallow climb.',
  inspiredBy: "Inspired by Team 4272 Maverick Robotics' 2025 Championship-winning alliance. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'Flat inverted modules' },
    { name: 'Station funnel', description: 'Catches CORAL straight from the chute' },
    { name: 'Two-stage elevator', description: 'Quick, precise L1–L4 placement' },
    { name: 'ALGAE kicker', description: 'De-reef and PROCESSOR' },
    { name: 'Shallow climber', description: 'Twin hooks' },
  ],
  ratings: { speed: 7, scoring: 9, auto: 8, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(36),
  mass: 118 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.06, xMax: FRAME / 2 + BUMPER_T + 0.3, halfWidth: FRAME / 2 },
    coralGround: false,
    algaeGround: false,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: false,
    elevator: { stow: 0.6, max: 1.92, speed: 2.4 },
    climb: 'shallow',
    climbTime: 1.6,
    placeTime: 0.08,
  },
};
