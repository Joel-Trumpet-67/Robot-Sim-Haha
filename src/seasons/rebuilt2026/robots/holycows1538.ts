import { inches } from '../../../util/units';
import { MOTORS } from '../../../robot/drivetrain/MotorModel';
import type { TankConfig } from '../../../robot/drivetrain/TankDrivetrain';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, shooter, tankDrive, towers } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { RebuiltMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_TOP, hopper } from './common';

/*
 * Inspired by Team 1538 The Holy Cows on the 2026 Championship-winning alliance. Our
 * interpretation: simple and effective: a low West Coast tank that fits under the TRENCH,
 * a fixed rear shooter, and the muscle to play defense. Fan-made, not a replica.
 */
const L = inches(28);
const W = inches(26);
const BUMPER_T = inches(3.5);
const COLORS = { primary: 0x111111, accent: 0xf2f2f2, frame: 0x3a3f46 };
const drivetrain: TankConfig = {
  kind: 'tank',
  trackWidth: W - inches(4.5),
  wheelbase: L - inches(5),
  dropCenter: 0.004,
  driveMotor: MOTORS.krakenX60,
  motorsPerSide: 2,
  driveRatio: 6.5,
  wheelRadius: inches(2),
  driveCurrentLimit: 80,
  wheelMu: 1.2,
  maxOmega: 1.7 * Math.PI,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: COLORS.frame, cross: [inches(5), -inches(5)], pan: 0x5a5f66 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1538', split: true, numbers: ['left', 'right', 'back', 'front'] });
  tankDrive(m, { trackWidth: drivetrain.trackWidth, wheelbase: drivetrain.wheelbase, wheelR: drivetrain.wheelRadius, dropCenter: drivetrain.dropCenter, hub: 0xffffff });
  electronics(m, { deck, battery: [0, 0, Math.PI / 2], pdh: [-inches(9), inches(6)], rio: [-inches(9), -inches(6)], radio: [inches(8), -inches(7)], wire: 0xffffff });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'over', plateColor: COLORS.accent, rollerColors: [0x111111, 0xf2f2f2, 0x111111], reach: inches(11) });
  hopper(m, { x0: inches(8), x1: -inches(8), width: W - inches(5), floor: deck + inches(1), height: inches(9), color: COLORS.accent });
  towers(m, -inches(9), inches(13), deck, inches(14), COLORS.frame);
  shooter(m, { pivotX: -inches(9), pivotH: inches(13), length: inches(8), width: inches(12), yaw: Math.PI, plateColor: COLORS.accent, wheelColors: [0x111111, 0xf2f2f2], rows: 2 });
  climberTubes(m, { x: inches(3), deck, zs: [W / 2 - inches(2.6), -W / 2 + inches(2.6)], height: inches(12), travel: inches(8), color: COLORS.accent });
  for (const z of [W / 2 + inches(0.05), -W / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, L - inches(8), 0xffffff);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const holycows1538: RobotDefinition<RebuiltMech> = {
  id: 'holycows-1538-26',
  season: 'rebuilt-2026',
  teamNumber: '1538',
  teamName: 'The Holy Cows',
  robotName: 'Trench Tank',
  location: 'San Diego, CA',
  archetype: 'Simple but effective',
  summary: 'A low West Coast tank that slips under the TRENCH, empties a 24-FUEL hopper out the back, and shoves opponents off their lines.',
  inspiredBy: "Inspired by Team 1538 The Holy Cows on the 2026 Championship-winning alliance. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: '6-wheel tank drive', description: '4 Krakens, defense-ready' },
    { name: 'Over-bumper intake', description: 'Wide FUEL roller' },
    { name: 'Fixed rear shooter', description: 'Turn your back to the HUB and fire' },
    { name: '24-FUEL hopper', description: 'Low bin, fits under the TRENCH' },
    { name: 'LEVEL 1 climber', description: 'Short hooks' },
  ],
  ratings: { speed: 6, scoring: 7, auto: 6, endgame: 6, defense: 9 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(21.5),
  mass: 63,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: L / 2 + BUMPER_T - 0.06, xMax: L / 2 + BUMPER_T + 0.3, halfWidth: W / 2 - inches(1) },
    capacity: 24,
    intakeRate: 10,
    shooter: { mount: 'fixed', yaw: Math.PI, x: 0.3, h: 0.46, maxSpeed: 10, rate: 7, range: 4.5 },
    climb: 1,
    climbTime: 1.4,
  },
};
