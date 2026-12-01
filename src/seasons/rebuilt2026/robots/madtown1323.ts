import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, panel, shooter, swerveConfig, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { RebuiltMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, hopper } from './common';

/*
 * Inspired by Team 1323 MadTown Robotics on the 2026 Championship-winning alliance. Our interpretation: the fastest-firing turret in the roster, built to shoot while driving. Fan-made, not a replica.
 */
const L = inches(26);
const W = inches(26);
const COLORS = { primary: 0xe23b2e, accent: 0xf4f4f4, frame: 0x1b1b1b };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: COLORS.frame, cross: [-inches(4), inches(5)] });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1323', split: false });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: COLORS.primary, housing: 0x1b1b1b });
  electronics(m, { deck, battery: [inches(1), -W / 2 + inches(4.5), Math.PI / 2], pdh: [-L / 2 + inches(5), W / 2 - inches(4)], rio: [L / 2 - inches(6), -W / 2 + inches(5)], radio: [-L / 2 + inches(5), -W / 2 + inches(5)], wire: COLORS.primary });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: COLORS.primary, rollerColors: [COLORS.primary, 0x1e1e1e, 0x1e1e1e] });
  hopper(m, { x0: inches(9), x1: -inches(7), width: W - inches(5), floor: deck + inches(1.5), height: inches(11), color: COLORS.frame });
  shooter(m, { pivotX: inches(2), pivotH: inches(24), length: inches(9), width: inches(11), yaw: 0, plateColor: COLORS.accent, wheelColors: [COLORS.primary, 0x1e1e1e], rows: 3, turret: true });
  climberTubes(m, { x: -inches(10), deck, zs: [W / 2 - inches(2.2), -W / 2 + inches(2.2)], height: inches(20), travel: inches(16), color: COLORS.primary });
  panel(m, m.root, inches(8), inches(4), L / 2 - inches(6), deck + inches(3), W / 2 - inches(0.8), 0, COLORS.frame);
  for (const z of [W / 2 + inches(0.05), -W / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, L - inches(8), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const madtown1323: RobotDefinition<RebuiltMech> = {
  id: 'madtown-1323-26',
  season: 'rebuilt-2026',
  teamNumber: '1323',
  teamName: 'MadTown Robotics',
  robotName: 'Rapid Fire',
  location: 'Madera, CA',
  archetype: 'Shoot-on-the-move specialist',
  summary: 'A 12 FUEL/s turret that keeps firing while the robot weaves through traffic. Fast intake, LEVEL 2 climb.',
  inspiredBy: "Inspired by Team 1323 MadTown Robotics on the 2026 Championship-winning alliance. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'L3 gearing' },
    { name: 'Under-bumper intake', description: 'Touch-it-own-it FUEL intake' },
    { name: 'Turret shooter', description: '12 FUEL/s, three flywheel rows' },
    { name: '36-FUEL hopper', description: 'Compact bin' },
    { name: 'LEVEL 2 climber', description: 'Twin hooks' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 7, defense: 5 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(29),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: L / 2 + BUMPER_T - 0.07, xMax: L / 2 + BUMPER_T + 0.24, halfWidth: W / 2 - inches(1) },
    capacity: 36,
    intakeRate: 14,
    shooter: { mount: 'turret', yaw: 0, x: 0.08, h: 0.7, maxSpeed: 11, rate: 12, range: 5, turretRate: 10 },
    climb: 2,
    climbTime: 1.4,
  },
};
