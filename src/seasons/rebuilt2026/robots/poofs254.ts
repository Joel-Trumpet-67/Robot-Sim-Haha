import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, TRENCH_FIT } from './common';

/*
 * Team 254 The Cheesy Poofs, 2026 (Einstein, Curie). From the team's robot photo: a tall box of
 * glossy tinted-black polycarbonate with blue trim along the top and bottom edges and black netting
 * over the hopper. The shooter is not visible in the reference; modeled as a back hood shooter.
 */
const L = inches(27);
const W = inches(27);
const BLUE = 0x1d6fe0;
const COLORS = { primary: BLUE, accent: 0x101114, frame: BLUE };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x16181b, cross: [inches(4), -inches(8)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '254', numbers: ['left', 'right', 'back', 'front'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(8.5), -inches(6), Math.PI / 2], pdh: [inches(2), inches(8)], rio: [-inches(10), inches(8)], radio: [-inches(10), -inches(8)], wire: 0x2f74ff });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0x16181b, rollerColors: [0x1e1e1e, BLUE, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  const glossy = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0f, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88, clearcoat: 1, side: THREE.DoubleSide });
  boxHopper(m, { x0: L / 2 - inches(1.5), x1: -L / 2 + inches(1.5), width: W - inches(2), floor, frontH: inches(15.5), backH: inches(15.5), sides: glossy, frame: BLUE, net: true });
  hoodShooter(m, { x: -L / 2 + inches(5), h: floor + inches(9), yaw: Math.PI, width: inches(12), plate: 0x16181b, hood: 0x101114, wheel: BLUE });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const poofs254 = def2026({
  id: 'poofs-254-26',
  teamNumber: '254',
  teamName: 'The Cheesy Poofs',
  robotName: '2026 robot',
  location: 'San Jose, CA',
  archetype: 'Tinted box hopper',
  summary: 'A sleek tinted-black box trimmed in blue with a netted hopper; reached Einstein from Curie.',
  inspiredBy: modeledOn('254'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Netted hopper', description: 'Tinted polycarbonate box' },
    { name: 'Back shooter', description: 'Modeled; not visible in reference' },
    { name: 'TOWER climber', description: 'Hooks' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 10, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.28),
    capacity: 44,
    intakeRate: 13,
    shooter: { mount: 'fixed', yaw: Math.PI, x: 0.28, h: 0.48, maxSpeed: 11.5, rate: 11, range: 5.4 },
    climb: 2,
    climbTime: 1.3,
  },
});
