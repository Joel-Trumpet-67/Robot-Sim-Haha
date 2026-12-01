import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, circle, plate, roundedRect } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, led, swerveConfig, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { ReefMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, algaeWheels, coralEffector } from './common';

/*
 * Inspired by Team 2910 Jack in the Bot's 2025 Championship-winning robot (alliance captain).
 * Our interpretation: the most versatile design: elevator with a swinging arm end effector,
 * under-bumper ground intake for CORAL and ALGAE, NET + PROCESSOR, deep climb.
 * Fan-made, not a replica.
 */
const FRAME = inches(28);
const COLORS = { primary: 0x2e9e47, accent: 0xf2f2f2, frame: 0x26292e };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [inches(6), -inches(7)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2910', split: true });
  swerveModules(m, drivetrain.modules, { style: 'x2', wheelR: drivetrain.wheelRadius, hub: COLORS.primary, housing: 0x26292e });
  electronics(m, { deck, battery: [inches(9), -inches(7), Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [inches(9), inches(7)], radio: [-inches(9), -inches(7)], wire: COLORS.primary });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: COLORS.primary, rollerColors: [COLORS.primary, 0x1e1e1e, 0x1e1e1e] });
  const carriage = elevator(m, { x: -inches(3), deck, height: 0.78, width: inches(16), stages: 2, travel: 1.02, color: COLORS.frame, stageColor: COLORS.primary });
  // Swinging arm on the carriage: stowed pointing down-back, swings up/forward to score.
  const arm = new THREE.Group();
  arm.position.set(inches(2), inches(4), 0);
  arm.rotation.z = -0.9;
  carriage.add(arm);
  for (const z of [inches(3.5), -inches(3.5)]) {
    const bar = plate(roundedRect(inches(7), 0, inches(16), inches(2.4), inches(1)), [circle(inches(3), 0, inches(0.7), 10), circle(inches(8), 0, inches(0.7), 10), circle(inches(13), 0, inches(0.7), 10)], inches(0.25), M.anodized(COLORS.primary));
    bar.position.z = z;
    arm.add(bar);
  }
  coralEffector(m, arm, { x: inches(15), y: 0, width: inches(11), plate: COLORS.accent, roller: COLORS.primary, tilt: 0.4 });
  algaeWheels(m, arm, { x: inches(13), y: -inches(3), width: inches(10), color: COLORS.frame, ballX: inches(9), ballY: -inches(4) });
  m.addPivot('arm', arm, 'z', 1.4);
  climberTubes(m, { x: -inches(9), deck, zs: [FRAME / 2 - inches(2.5), -FRAME / 2 + inches(2.5)], height: inches(20), travel: inches(10), color: COLORS.primary });
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(8), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const jack2910: RobotDefinition<ReefMech> = {
  id: 'jitb-2910',
  season: 'reefscape-2025',
  teamNumber: '2910',
  teamName: 'Jack in the Bot',
  robotName: 'Arm-on-Elevator',
  location: 'Mill Creek, WA',
  archetype: 'Versatile all-rounder',
  summary: 'Does everything: ground CORAL and ALGAE, all four levels, NET and PROCESSOR, and a deep climb.',
  inspiredBy: "Inspired by Team 2910 Jack in the Bot's 2025 Championship-winning robot. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'Compact X-style modules, L3 gearing' },
    { name: 'Under-bumper intake', description: 'Ground CORAL and ALGAE' },
    { name: 'Elevator + arm', description: 'Swinging end effector, L1–L4' },
    { name: 'ALGAE wheels', description: 'NET lob and PROCESSOR' },
    { name: 'Deep climber', description: 'Twin telescoping hooks' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 9, defense: 6 },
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
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.07, xMax: FRAME / 2 + BUMPER_T + 0.24, halfWidth: FRAME / 2 - inches(1.5) },
    coralGround: true,
    algaeGround: true,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: true,
    elevator: { stow: 0.55, max: 2.05, speed: 2.6 },
    climb: 'deep',
    climbTime: 2.2,
    placeTime: 0.18,
  },
};
