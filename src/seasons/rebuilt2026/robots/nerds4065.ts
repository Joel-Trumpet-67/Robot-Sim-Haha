import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, panel, shooter, swerveConfig, swerveModules, towers } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { RebuiltMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, hopper } from './common';

/*
 * Inspired by Team 4065 Nerds of Prey on the 2026 Championship-winning alliance. Our interpretation: an ultra-low trench runner under 22" that slips under the TRENCH and fires from a fixed shooter. Fan-made, not a replica.
 */
const L = inches(28);
const W = inches(24);
const COLORS = { primary: 0x7a2fd6, accent: 0xf2b134, frame: 0x1d1f24 };
const drivetrain = swerveConfig(L, W, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: COLORS.frame, cross: [-inches(4), inches(5)] });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4065', split: true });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: COLORS.accent, housing: 0x1d1f24 });
  electronics(m, { deck, battery: [inches(1), -W / 2 + inches(4.5), Math.PI / 2], pdh: [-L / 2 + inches(5), W / 2 - inches(4)], rio: [L / 2 - inches(6), -W / 2 + inches(5)], radio: [-L / 2 + inches(5), -W / 2 + inches(5)], wire: COLORS.primary });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: COLORS.primary, rollerColors: [COLORS.accent, 0x1e1e1e, 0x1e1e1e] });
  hopper(m, { x0: inches(8), x1: -inches(12), width: W - inches(4), floor: deck + inches(1), height: inches(9), color: COLORS.primary });
  towers(m, -inches(10), inches(14), deck, inches(14), COLORS.frame);
  shooter(m, { pivotX: -inches(10), pivotH: inches(14), length: inches(10), width: inches(12), yaw: 0, plateColor: COLORS.accent, wheelColors: [COLORS.primary, 0x1e1e1e], rows: 2 });
  climberTubes(m, { x: inches(4), deck, zs: [W / 2 - inches(2), -W / 2 + inches(2)], height: inches(12), travel: inches(8), color: COLORS.accent });
  panel(m, m.root, inches(8), inches(4), L / 2 - inches(6), deck + inches(3), W / 2 - inches(0.8), 0, COLORS.frame);
  for (const z of [W / 2 + inches(0.05), -W / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, L - inches(8), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const nerds4065: RobotDefinition<RebuiltMech> = {
  id: 'nerds-4065-26',
  season: 'rebuilt-2026',
  teamNumber: '4065',
  teamName: 'Nerds of Prey',
  robotName: 'Trench Runner',
  location: 'Minneola, FL',
  archetype: 'Trench runner',
  summary: 'Just 21" tall, so it takes the TRENCH shortcut while others climb the BUMPS. The fastest robot in the roster, with a front-facing fixed shooter.',
  inspiredBy: "Inspired by Team 4065 Nerds of Prey on the 2026 Championship-winning alliance. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'Flat inverted modules, very high gearing' },
    { name: 'Under-bumper intake', description: 'Low-profile FUEL intake' },
    { name: 'Fixed shooter', description: 'Fires forward over the intake' },
    { name: '30-FUEL hopper', description: 'Low and wide' },
    { name: 'LEVEL 1 climber', description: 'Short hooks' },
  ],
  ratings: { speed: 10, scoring: 8, auto: 8, endgame: 5, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(21),
  mass: 115 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: L / 2 + BUMPER_T - 0.07, xMax: L / 2 + BUMPER_T + 0.24, halfWidth: W / 2 - inches(1) },
    capacity: 30,
    intakeRate: 13,
    shooter: { mount: 'fixed', yaw: 0, x: 0.1, h: 0.45, maxSpeed: 10.5, rate: 8, range: 4.8 },
    climb: 1,
    climbTime: 1.2,
  },
};
