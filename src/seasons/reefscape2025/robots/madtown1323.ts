import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, electronics, elevator, frame, groundIntake, led, panel, swerveConfig, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { ReefMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, algaeWheels, cageHook, coralEffector } from './common';

/*
 * Inspired by Team 1323 MadTown Robotics' 2025 Championship-winning run. Our interpretation:
 * a compact L4 cycler: fast two-stage elevator, over-bumper ground CORAL intake, ALGAE
 * de-reefing into the PROCESSOR, deep-cage climb. Fan-made, not a replica.
 */
const FRAME = inches(27);
const COLORS = { primary: 0xe23b2e, accent: 0xf4f4f4, frame: 0x1b1b1b };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [-inches(6), inches(5)] });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1323' });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: COLORS.primary, housing: 0x1b1b1b });
  electronics(m, { deck, battery: [-inches(9.5), inches(6)], pdh: [-inches(8), -inches(7)], rio: [inches(8), -inches(8)], radio: [inches(8), inches(8)], wire: COLORS.primary });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'over', plateColor: COLORS.primary, rollerColors: [COLORS.primary, 0x1e1e1e, 0x1e1e1e], reach: inches(12) });
  const carriage = elevator(m, { x: inches(1), deck, height: 0.72, width: inches(15), stages: 2, travel: 1.12, color: COLORS.frame, stageColor: COLORS.primary });
  coralEffector(m, carriage, { x: inches(2), y: inches(4), width: inches(12.5), plate: COLORS.accent, roller: COLORS.primary, tilt: -0.35 });
  algaeWheels(m, carriage, { x: inches(4), y: -inches(1), width: inches(10), color: COLORS.frame, ballX: inches(10), ballY: -inches(4) });
  cageHook(m, { x: -FRAME / 2 + inches(4), deck, height: 0.5, travel: 0.25, color: COLORS.primary });
  panel(m, m.root, inches(11), inches(6), -inches(4), deck + inches(4), FRAME / 2 - inches(1), 0, COLORS.frame);
  panel(m, m.root, inches(11), inches(6), -inches(4), deck + inches(4), -FRAME / 2 + inches(1), 0, COLORS.frame);
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(6), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const madtown1323: RobotDefinition<ReefMech> = {
  id: 'madtown-1323',
  season: 'reefscape-2025',
  teamNumber: '1323',
  teamName: 'MadTown Robotics',
  robotName: 'L4 Cycler',
  location: 'Madera, CA',
  archetype: 'High-speed L4 specialist',
  summary: 'The fastest CORAL cycler in the roster: ground intake, a quick two-stage elevator to L4, and a reliable deep climb.',
  inspiredBy: "Inspired by Team 1323 MadTown Robotics' 2025 Championship-winning run. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'L3 gearing, 27" square' },
    { name: 'Ground CORAL intake', description: 'Over-bumper slapdown' },
    { name: 'Two-stage elevator', description: 'L1–L4 with a roller end effector' },
    { name: 'ALGAE wheels', description: 'De-reef ALGAE, score the PROCESSOR' },
    { name: 'Deep climber', description: 'Hook winch for the DEEP CAGE' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 9, endgame: 8, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(37),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.06, xMax: FRAME / 2 + BUMPER_T + 0.24, halfWidth: FRAME / 2 - inches(1.5) },
    coralGround: true,
    algaeGround: false,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: false,
    elevator: { stow: 0.55, max: 1.95, speed: 3.0 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.12,
  },
};
