import * as THREE from 'three';
import { inches } from '../../../util/units';
import { MOTORS } from '../../../robot/drivetrain/MotorModel';
import type { TankConfig } from '../../../robot/drivetrain/TankDrivetrain';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate, roundedRect } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, led, shooter, tankDrive, towers } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { CrescendoMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_TOP, heldNote } from './common';

/*
 * Inspired by Team 321 RoboLancers, part of the 2024 Championship-winning alliance and
 * reported to have won "thanks to strong defense". Our interpretation: a heavy, high-traction
 * 6-wheel tank built to push, with a simple fixed-angle subwoofer shooter. Fan-made, not a replica.
 */
const LEN = inches(28);
const WID = inches(26);
const BUMPER_T = inches(3.5);
const PIVOT = { x: -inches(6), y: inches(9.5) };
const COLORS = { primary: 0x9b1b30, accent: 0xd4a017, frame: 0x30181d };
const drivetrain: TankConfig = {
  kind: 'tank',
  trackWidth: WID - inches(4.5),
  wheelbase: LEN - inches(5),
  dropCenter: 0.004,
  driveMotor: MOTORS.krakenX60,
  motorsPerSide: 2,
  driveRatio: 7.0,
  wheelRadius: inches(2),
  driveCurrentLimit: 80,
  wheelMu: 1.25,
  maxOmega: 1.6 * Math.PI,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: LEN, width: WID, color: COLORS.frame, cross: [inches(4), -inches(4)], pan: 0x5a5f66 });
  bumpers(m, { length: LEN, width: WID, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '321', numberColor: '#ffd36b', split: true, numbers: ['left', 'right', 'back', 'front'] });
  tankDrive(m, { trackWidth: drivetrain.trackWidth, wheelbase: drivetrain.wheelbase, wheelR: drivetrain.wheelRadius, dropCenter: drivetrain.dropCenter, hub: COLORS.accent, gearbox: 0x3a3f46 });
  electronics(m, { deck, battery: [0, 0, Math.PI / 2], pdh: [inches(8), inches(6)], rio: [-inches(9), inches(6)], radio: [-inches(9), -inches(6)], wire: 0xd4a017 });
  groundIntake(m, { x: LEN / 2, deck, width: WID - inches(1), style: 'over', plateColor: COLORS.accent, rollerColors: [0xd4a017, 0x1e1e1e, 0x1e1e1e], reach: inches(11) });
  // Defensive armor: steel-look skid plates on both sides above the bumpers
  for (const z of [WID / 2 - inches(0.4), -WID / 2 + inches(0.4)]) {
    const armor = plate(roundedRect(0, 0, LEN - inches(4), inches(3.2), inches(0.6)), [], inches(0.25), M.anodized(0x6b7077));
    armor.position.set(0, BUMPER_TOP + inches(1.8), z);
    m.root.add(armor);
  }
  heldNote(m, inches(2), deck + inches(3.4), -0.25);
  towers(m, PIVOT.x, PIVOT.y, deck, inches(16), COLORS.frame);
  shooter(m, { pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(11), width: inches(13.5), yaw: Math.PI, plateColor: COLORS.primary, wheelColors: [0xd4a017, 0x1e1e1e], rows: 2 });
  climberTubes(m, { x: inches(6), deck, zs: [WID / 2 - inches(2.6), -WID / 2 + inches(2.6)], height: inches(16), travel: inches(18), color: COLORS.accent });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.8), inches(0.8), inches(1.6), 16), M.glow(COLORS.accent, 2.4));
  beacon.position.set(inches(6), deck + inches(17.5), 0);
  m.root.add(beacon);
  for (const z of [WID / 2 + inches(0.05), -WID / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, LEN - inches(8), COLORS.accent);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const robolancers321: RobotDefinition<CrescendoMech> = {
  id: 'lancer-321',
  season: 'crescendo-2024',
  teamNumber: '321',
  teamName: 'RoboLancers',
  robotName: 'Defensive Tank',
  location: 'Philadelphia, PA',
  archetype: 'Defensive specialist',
  summary: 'Heavy, high-traction West Coast tank drive that wins pushing matches. A simple fixed-angle shooter scores from the SUBWOOFER, and lob passes feed partners.',
  inspiredBy: "Inspired by Team 321 RoboLancers' defense-first role on the 2024 Championship-winning alliance. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: '6-wheel tank drive', description: '4 Krakens, high-traction tread, built to push' },
    { name: 'Over-bumper intake', description: 'Wide roller intake' },
    { name: 'Fixed-angle shooter', description: 'Short range, SUBWOOFER and close shots; lob passes' },
    { name: 'Climber', description: 'Twin hooks' },
  ],
  ratings: { speed: 6, scoring: 5, auto: 5, endgame: 6, defense: 10 },
  drivetrain,
  frameLength: LEN,
  frameWidth: WID,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(24),
  mass: 67,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: LEN / 2 + BUMPER_T - 0.06, xMax: LEN / 2 + BUMPER_T + 0.18, halfWidth: WID / 2 - inches(2), maxHeight: 0.12 },
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: PIVOT.x, pivotH: PIVOT.y, length: inches(11), minAngle: 1.12, maxAngle: 1.12, exitSpeed: 11, pivotRate: 3, spinUpTime: 0.6, range: 1.8, fixedAngle: 1.12 },
    amp: false,
    trap: false,
    pass: true,
    climber: { extendTime: 1.2, liftTime: 1.8, liftHeight: 0.4 },
  },
};

