import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, motor, zCylinder } from '../../../robot/parts';
import { bumpers, electronics, elevator, frame, groundIntake, led, swerveConfig, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { ReefMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, cageHook, coralEffector, heldAlgae } from './common';

/*
 * Inspired by Team 4414 HighTide's 2025 Championship finalist run. Our interpretation: an
 * ALGAE specialist with a wide ground ALGAE intake and a flywheel launcher for NET shots,
 * scoring CORAL on L2–L4 from the station. Fan-made, not a replica.
 */
const FRAME = inches(27);
const COLORS = { primary: 0x0a8fb3, accent: 0xf4f6f8, frame: 0x1e2228 };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [inches(3), -inches(8)] });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4414', numbers: ['left', 'right', 'back', 'front'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: COLORS.accent, housing: 0x1e2228 });
  electronics(m, { deck, battery: [-inches(9.5), -inches(6)], pdh: [inches(9), inches(7)], rio: [inches(9), -inches(7)], radio: [-inches(9), inches(7)], wire: COLORS.primary });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(0.5), style: 'over', plateColor: COLORS.primary, rollerColors: [0x2a2a2a, COLORS.primary, 0x2a2a2a], reach: inches(14) });
  heldAlgae(m, m.root, inches(9), deck + inches(9));
  const carriage = elevator(m, { x: -inches(4), deck, height: 0.8, width: inches(15), stages: 2, travel: 1.12, color: COLORS.frame, stageColor: COLORS.primary });
  coralEffector(m, carriage, { x: inches(2), y: inches(6), width: inches(12), plate: COLORS.accent, roller: COLORS.primary, tilt: -0.3 });
  // ALGAE launcher: two big flywheels on the carriage
  const launcher = new THREE.Group();
  launcher.position.set(inches(3), -inches(2), 0);
  carriage.add(launcher);
  for (const y of [0, inches(5)]) {
    const fw = new THREE.Group();
    fw.add(zCylinder(inches(0.5), inches(13), M.alu(), 10));
    for (const z of [-inches(4.5), inches(4.5)]) {
      const w = zCylinder(inches(2.5), inches(1.5), M.plastic(COLORS.primary, 0.6), 24);
      w.position.z = z;
      fw.add(w);
    }
    fw.position.set(inches(3), y, 0);
    launcher.add(fw);
    m.addRoller('effector', fw);
  }
  const lm = motor(inches(1.2), inches(2.2));
  lm.rotation.x = Math.PI / 2;
  lm.position.set(inches(3), 0, inches(7.5));
  launcher.add(lm);
  cageHook(m, { x: -FRAME / 2 + inches(3.5), deck, height: 0.52, travel: 0.26, color: COLORS.primary });
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(6), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const hightide4414: RobotDefinition<ReefMech> = {
  id: 'hightide-4414',
  season: 'reefscape-2025',
  teamNumber: '4414',
  teamName: 'HighTide',
  robotName: 'ALGAE Launcher',
  location: 'Ventura, CA',
  archetype: 'ALGAE specialist',
  summary: 'Vacuums ALGAE off the carpet and the REEF and launches it into the NET from the BARGE line. Scores CORAL on L2–L4 and climbs deep.',
  inspiredBy: "Inspired by Team 4414 HighTide's 2025 Championship finalist run. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'Round-housing modules' },
    { name: 'Wide ALGAE intake', description: 'Over-bumper, big compliant wheels' },
    { name: 'Flywheel launcher', description: 'NET shots from your BARGE line' },
    { name: 'Elevator', description: 'CORAL L2–L4 from the station' },
    { name: 'Deep climber', description: 'Hook winch' },
  ],
  ratings: { speed: 8, scoring: 8, auto: 8, endgame: 9, defense: 6 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(38),
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.06, xMax: FRAME / 2 + BUMPER_T + 0.3, halfWidth: FRAME / 2 },
    coralGround: false,
    algaeGround: true,
    algaeReef: true,
    levels: [2, 3, 4],
    processor: true,
    net: true,
    elevator: { stow: 0.6, max: 2.1, speed: 2.8 },
    climb: 'deep',
    climbTime: 2.0,
    placeTime: 0.15,
  },
};
