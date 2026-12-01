import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, panel, shooter, swerveConfig, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { RebuiltMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, hopper } from './common';

/*
 * Inspired by Team 4414 HighTide, captain of the 2026 Championship-winning alliance. Our interpretation: a high-capacity turret shooter with a huge hopper and a LEVEL 3 climb. Fan-made, not a replica.
 */
const L = inches(27);
const W = inches(27);
const COLORS = { primary: 0x0a8fb3, accent: 0xf4f6f8, frame: 0x1e2228 };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: COLORS.frame, cross: [-inches(4), inches(5)] });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4414', split: false });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: COLORS.accent, housing: 0x1e2228 });
  electronics(m, { deck, battery: [inches(1), -W / 2 + inches(4.5), Math.PI / 2], pdh: [-L / 2 + inches(5), W / 2 - inches(4)], rio: [L / 2 - inches(6), -W / 2 + inches(5)], radio: [-L / 2 + inches(5), -W / 2 + inches(5)], wire: COLORS.primary });
  groundIntake(m, { x: L / 2, deck, width: W - inches(0.5), style: 'over', plateColor: COLORS.primary, rollerColors: [COLORS.primary, 0x2a2a2a, 0x2a2a2a], reach: inches(11) });
  hopper(m, { x0: inches(8), x1: -inches(10), width: W - inches(4), floor: deck + inches(2), height: inches(13), color: COLORS.primary });
  shooter(m, { pivotX: -inches(5), pivotH: inches(25), length: inches(9), width: inches(10), yaw: Math.PI, plateColor: COLORS.primary, wheelColors: [COLORS.primary, 0x1e1e1e], rows: 2, turret: true });
  climberTubes(m, { x: -inches(11), deck, zs: [W / 2 - inches(2.2), -W / 2 + inches(2.2)], height: inches(22), travel: inches(26), color: COLORS.accent });
  panel(m, m.root, inches(8), inches(4), L / 2 - inches(6), deck + inches(3), W / 2 - inches(0.8), 0, COLORS.frame);
  for (const z of [W / 2 + inches(0.05), -W / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, L - inches(8), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const hightide4414: RobotDefinition<RebuiltMech> = {
  id: 'hightide-4414-26',
  season: 'rebuilt-2026',
  teamNumber: '4414',
  teamName: 'HighTide',
  robotName: 'Tidal Turret',
  location: 'Ventura, CA',
  archetype: 'High-capacity turret shooter',
  summary: 'Swallows a hopper-full of FUEL and empties it from anywhere in the alliance zone with a full-coverage turret, then climbs to LEVEL 3.',
  inspiredBy: "Inspired by Team 4414 HighTide, captain of the 2026 Championship-winning alliance. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'Round-housing modules, L3 gearing' },
    { name: 'Wide over-bumper intake', description: 'Full-width FUEL intake' },
    { name: '48-FUEL hopper', description: 'Largest in the roster' },
    { name: 'Turret shooter', description: '9 FUEL/s, aims independently' },
    { name: 'LEVEL 3 climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 8, scoring: 10, auto: 9, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(28),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: L / 2 + BUMPER_T - 0.06, xMax: L / 2 + BUMPER_T + 0.32, halfWidth: W / 2 },
    capacity: 48,
    intakeRate: 12,
    shooter: { mount: 'turret', yaw: Math.PI, x: 0.05, h: 0.72, maxSpeed: 11, rate: 9, range: 5.5, turretRate: 9 },
    climb: 3,
    climbTime: 1.5,
  },
};
