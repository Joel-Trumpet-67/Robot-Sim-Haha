import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, modeledOn, topRollers, TRENCH_FIT } from './common';

/*
 * Team 1678 Citrus Circuits, 2026 "LIMESTONE" (Einstein, Milstein captain; TBA caption "1678
 * 2026 Robot: Limestone"). From the team photo: a clear box hopper with black side panels (team
 * name LIMESTONE), two long black flywheel rollers across the top and bungee cords over it.
 */
const L = inches(27);
const W = inches(27);
const COLORS = { primary: 0x7dc242, accent: 0x101114, frame: 0xc4c9cf };
const drivetrain = swerveConfig(L, W);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0xc4c9cf, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1678', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: 0x7dc242, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(7), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(2), inches(8)], wire: 0x7dc242 });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0xc4c9cf, rollerColors: [0x1e1e1e, 0x7dc242, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(1.5), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(14), backH: inches(14), sides: M.polycarb(), frame: 0xc4c9cf });
  sidePanels(m.root, [[-inches(9), floor + inches(1)], [inches(11), floor + inches(1)], [inches(11), floor + inches(12)], [-inches(9), floor + inches(12)]], W / 2 - inches(1.1), M.plastic(0x101114, 0.4), { text: 'LIMESTONE', textBox: [inches(1), floor + inches(5), inches(12), inches(2.4)] });
  topRollers(m, -inches(4), floor + inches(15.4), W - inches(4), 0x16181b, inches(5.5));
  // Bungee cords over the top
  for (const x of [inches(8), inches(3), -inches(10)]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.12), inches(0.12), W - inches(3), 6), M.plastic(0x111111, 0.8));
    c.rotation.x = Math.PI / 2;
    c.position.set(x, floor + inches(14.4), 0);
    m.root.add(c);
  }
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const limestone1678 = def2026({
  id: 'limestone-1678',
  teamNumber: '1678',
  teamName: 'Citrus Circuits',
  robotName: 'Limestone',
  location: 'Davis, CA',
  archetype: 'Top-roller shooter',
  summary: 'A clear box with black side panels and twin black rollers across the top that fire FUEL up and back. Milstein Division captain.',
  inspiredBy: modeledOn('1678', 'Limestone'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Clear hopper', description: 'Black side panels' },
    { name: 'Twin top rollers', description: 'Fixed shooter' },
    { name: 'TOWER climber', description: 'Hooks' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 123 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.28),
    capacity: 44,
    intakeRate: 13,
    shooter: { mount: 'fixed', yaw: Math.PI, x: 0.1, h: 0.5, maxSpeed: 11.5, rate: 12, range: 5.3 },
    climb: 2,
    climbTime: 1.3,
  },
});
