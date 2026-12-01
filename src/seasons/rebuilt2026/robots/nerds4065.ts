import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn } from './common';

/*
 * Team 4065 Nerds of Prey, 2026 (Championship winner, Daly). From the match photo: a low base
 * with a clear polycarbonate hopper full of FUEL, green LEDs inside and a dark frame. (The tall
 * blue uprights behind it in the photo are the field TOWER, not part of the robot.)
 */
const L = inches(28);
const W = inches(24);
const GREEN = 0x39ff6a;
const COLORS = { primary: GREEN, accent: 0xc4c9cf, frame: 0x1b1d21 };
const drivetrain = swerveConfig(L, W, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x1b1d21, cross: [inches(5), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4065' });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: 0xc4c9cf, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [inches(1), inches(8)], wire: GREEN });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0x1b1d21, rollerColors: [GREEN, 0x1e1e1e, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(6), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(12), backH: inches(13), sides: M.polycarb(), frame: 0x1b1d21 });
  for (const z of [W / 2 - inches(2), -W / 2 + inches(2)]) ledBar(m.root, new THREE.Vector3(-L / 2 + inches(3), floor + inches(1), z), new THREE.Vector3(L / 2 - inches(7), floor + inches(1), z), GREEN);
  hoodShooter(m, { x: L / 2 - inches(5), h: floor + inches(9.5), yaw: 0, width: inches(10), plate: 0x1b1d21, hood: 0x2a2d32, wheel: 0x1e1e1e });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const nerds4065 = def2026({
  id: 'nerds-4065',
  teamNumber: '4065',
  teamName: 'Nerds of Prey',
  robotName: '2026 robot',
  location: 'Orlando, FL',
  archetype: 'Fast trench runner',
  summary: 'Low and quick with a clear, green-lit hopper and a front shooter; lives under the TRENCH. Championship winner.',
  inspiredBy: modeledOn('4065'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Fast gearing' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Clear hopper', description: 'Green-lit' },
    { name: 'Fixed front shooter', description: 'Speed-controlled' },
    { name: 'TOWER climber', description: 'LEVEL 1 hooks' },
  ],
  ratings: { speed: 10, scoring: 8, auto: 8, endgame: 5, defense: 7 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: inches(21),
  mass: 118 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.24),
    capacity: 30,
    intakeRate: 13,
    shooter: { mount: 'fixed', yaw: 0, x: 0.1, h: 0.45, maxSpeed: 10.5, rate: 8, range: 4.8 },
    climb: 1,
    climbTime: 1.2,
  },
});
