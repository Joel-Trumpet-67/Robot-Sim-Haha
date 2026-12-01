import { inches } from '../../../util/units';
import { MOTORS } from '../../../robot/drivetrain/MotorModel';
import type { TankConfig } from '../../../robot/drivetrain/TankDrivetrain';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, led, tankDrive } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { ReefMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_TOP, coralEffector, heldAlgae } from './common';

/*
 * Inspired by Team 5026 Iron Panthers, part of the 2025 Championship-winning alliance. Our
 * interpretation: simple but effective: a West Coast tank with a short elevator for L1/L2,
 * ground CORAL + ALGAE, PROCESSOR scoring, a shallow climb, and enough mass to play defense.
 * Fan-made, not a replica.
 */
const LEN = inches(28);
const WID = inches(26);
const BUMPER_T = inches(3.5);
const COLORS = { primary: 0xd4a017, accent: 0x111111, frame: 0x2b2b2b };
const drivetrain: TankConfig = {
  kind: 'tank',
  trackWidth: WID - inches(4.5),
  wheelbase: LEN - inches(5),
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
  const deck = frame(m, { length: LEN, width: WID, color: COLORS.frame, cross: [inches(5), -inches(5)], pan: 0x5a5f66 });
  bumpers(m, { length: LEN, width: WID, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '5026', numberColor: '#ffd36b', split: true, numbers: ['left', 'right', 'back', 'front'] });
  tankDrive(m, { trackWidth: drivetrain.trackWidth, wheelbase: drivetrain.wheelbase, wheelR: drivetrain.wheelRadius, dropCenter: drivetrain.dropCenter, hub: COLORS.primary });
  electronics(m, { deck, battery: [0, 0, Math.PI / 2], pdh: [-inches(9), inches(6)], rio: [-inches(9), -inches(6)], radio: [inches(8), -inches(7)], wire: COLORS.primary });
  groundIntake(m, { x: LEN / 2, deck, width: WID - inches(1), style: 'over', plateColor: COLORS.primary, rollerColors: [COLORS.primary, 0x1e1e1e, 0x1e1e1e], reach: inches(12) });
  heldAlgae(m, m.root, inches(10), deck + inches(8));
  const carriage = elevator(m, { x: -inches(4), deck, height: 0.5, width: inches(14), stages: 1, travel: 0.42, color: COLORS.frame, stageColor: COLORS.primary });
  coralEffector(m, carriage, { x: inches(3), y: inches(4), width: inches(12), plate: COLORS.primary, roller: 0x1e1e1e, tilt: -0.2 });
  climberTubes(m, { x: -inches(10), deck, zs: [WID / 2 - inches(2.6), -WID / 2 + inches(2.6)], height: inches(14), travel: inches(12), color: COLORS.primary });
  for (const z of [WID / 2 + inches(0.05), -WID / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, LEN - inches(8), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const panthers5026: RobotDefinition<ReefMech> = {
  id: 'panthers-5026',
  season: 'reefscape-2025',
  teamNumber: '5026',
  teamName: 'Iron Panthers',
  robotName: 'Trough Tank',
  location: 'Burlingame, CA',
  archetype: 'Simple but effective',
  summary: 'A rugged West Coast tank that feeds the trough and L2, works the PROCESSOR, and pushes hard on defense.',
  inspiredBy: "Inspired by Team 5026 Iron Panthers on the 2025 Championship-winning alliance. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: '6-wheel tank drive', description: '4 Krakens, defense-ready' },
    { name: 'Ground intake', description: 'CORAL and ALGAE off the carpet' },
    { name: 'Single-stage elevator', description: 'L1 trough and L2' },
    { name: 'Shallow climber', description: 'Twin hooks' },
  ],
  ratings: { speed: 6, scoring: 6, auto: 6, endgame: 6, defense: 8 },
  drivetrain,
  frameLength: LEN,
  frameWidth: WID,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(30),
  mass: 64,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: LEN / 2 + BUMPER_T - 0.06, xMax: LEN / 2 + BUMPER_T + 0.26, halfWidth: WID / 2 - inches(1.5) },
    coralGround: true,
    algaeGround: true,
    algaeReef: false,
    levels: [1, 2],
    processor: true,
    net: false,
    elevator: { stow: 0.45, max: 1.0, speed: 1.6 },
    climb: 'shallow',
    climbTime: 1.8,
    placeTime: 0.2,
  },
};
