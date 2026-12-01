import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, panel, shooter, swerveConfig, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { RebuiltMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, hopper } from './common';

/*
 * Inspired by Team 2910 Jack in the Bot's 2026 robot "Re•Blitz" (No. 1 qualification seed in Houston, Championship finalist), publicly described as rebuilt "from the wheels up" to handle aggressive defense. Our interpretation: an armored, robust turret all-rounder. Fan-made, not a replica.
 */
const L = inches(27);
const W = inches(27);
const COLORS = { primary: 0x2e9e47, accent: 0xf2f2f2, frame: 0x26292e };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: COLORS.frame, cross: [-inches(4), inches(5)] });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2910', split: true });
  swerveModules(m, drivetrain.modules, { style: 'x2', wheelR: drivetrain.wheelRadius, hub: COLORS.primary, housing: 0x26292e });
  electronics(m, { deck, battery: [inches(1), -W / 2 + inches(4.5), Math.PI / 2], pdh: [-L / 2 + inches(5), W / 2 - inches(4)], rio: [L / 2 - inches(6), -W / 2 + inches(5)], radio: [-L / 2 + inches(5), -W / 2 + inches(5)], wire: COLORS.primary });
  groundIntake(m, { x: L / 2, deck, width: W - inches(0.5), style: 'over', plateColor: COLORS.primary, rollerColors: [COLORS.primary, 0x2a2a2a, 0x2a2a2a], reach: inches(11) });
  hopper(m, { x0: inches(7), x1: -inches(9), width: W - inches(5), floor: deck + inches(2), height: inches(12), color: COLORS.frame });
  // Armor plates over the modules (built to take defense)
  for (const z of [W / 2 - inches(0.4), -W / 2 + inches(0.4)]) panel(m, m.root, L - inches(4), inches(3), 0, BUMPER_TOP + inches(1.8), z, 0, COLORS.primary);
  shooter(m, { pivotX: -inches(5), pivotH: inches(25), length: inches(9), width: inches(10), yaw: Math.PI, plateColor: COLORS.primary, wheelColors: [COLORS.primary, 0x1e1e1e], rows: 2, turret: true });
  climberTubes(m, { x: -inches(11), deck, zs: [W / 2 - inches(2.2), -W / 2 + inches(2.2)], height: inches(22), travel: inches(26), color: COLORS.accent });
  panel(m, m.root, inches(8), inches(4), L / 2 - inches(6), deck + inches(3), W / 2 - inches(0.8), 0, COLORS.frame);
  for (const z of [W / 2 + inches(0.05), -W / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, L - inches(8), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const reblitz2910: RobotDefinition<RebuiltMech> = {
  id: 'reblitz-2910-26',
  season: 'rebuilt-2026',
  teamNumber: '2910',
  teamName: 'Jack in the Bot',
  robotName: 'Re•Blitz',
  location: 'Mill Creek, WA',
  archetype: 'Robust all-rounder',
  summary: 'Armored and heavy, so it keeps scoring through heavy defense. Turret shooter, 40-FUEL hopper, LEVEL 3 climb.',
  inspiredBy: "Inspired by Team 2910 Jack in the Bot's 2026 robot Re•Blitz (Championship finalist). Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'X-style modules under armor plates' },
    { name: 'Wide over-bumper intake', description: 'Full-width FUEL intake' },
    { name: '40-FUEL hopper', description: 'Reinforced bin' },
    { name: 'Turret shooter', description: '9 FUEL/s, aims independently' },
    { name: 'LEVEL 3 climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 9, endgame: 10, defense: 8 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(28),
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: L / 2 + BUMPER_T - 0.06, xMax: L / 2 + BUMPER_T + 0.32, halfWidth: W / 2 },
    capacity: 40,
    intakeRate: 12,
    shooter: { mount: 'turret', yaw: Math.PI, x: 0.05, h: 0.72, maxSpeed: 11, rate: 9, range: 5.2, turretRate: 9 },
    climb: 3,
    climbTime: 1.3,
  },
};
