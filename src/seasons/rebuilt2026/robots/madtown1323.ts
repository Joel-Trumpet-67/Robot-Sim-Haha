import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, TRENCH_FIT } from './common';

/*
 * Team 1323 MadTown Robotics, 2026 (Championship winner, Daly). From the team photo: a box
 * with tall glossy black side panels carrying white team graphics and a blue tube-truss turret
 * frame set into the top.
 */
const L = inches(27);
const W = inches(27);
const BLUE = 0x1f5fd6;
const COLORS = { primary: BLUE, accent: 0x101114, frame: 0x101114 };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x101114, cross: [-inches(4), inches(5)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1323', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x1b1b1b });
  electronics(m, { deck, battery: [inches(1), -W / 2 + inches(4.5), Math.PI / 2], pdh: [-L / 2 + inches(5), W / 2 - inches(4)], rio: [L / 2 - inches(6), -W / 2 + inches(5)], radio: [-L / 2 + inches(5), -W / 2 + inches(5)], wire: BLUE });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0x101114, rollerColors: [BLUE, 0x1e1e1e, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(2), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(14), backH: inches(15), sides: M.plastic(0x0e0f12, 0.18), ends: M.plastic(0x0e0f12, 0.18), frame: 0x101114 });
  sidePanels(m.root, [[-L / 2 + inches(2), floor], [L / 2 - inches(2.5), floor], [L / 2 - inches(2.5), floor + inches(14)], [-L / 2 + inches(2), floor + inches(15)]], W / 2 - inches(1.1), M.plastic(0x0e0f12, 0.18), { text: 'MADTOWN ROBOTICS', textBox: [inches(2), floor + inches(5), inches(14), inches(2)] });
  // Blue truss turret frame set into the top
  const yaw = hoodShooter(m, { x: inches(1), h: floor + inches(10), yaw: 0, width: inches(9), plate: BLUE, hood: 0x16181b, wheel: 0x16181b, turret: { r: inches(7), color: BLUE } });
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3;
    const b = ((k + 1) * Math.PI * 2) / 3;
    const p0 = new THREE.Vector3(Math.cos(a) * inches(7.5), inches(0.5), Math.sin(a) * inches(7.5));
    const p1 = new THREE.Vector3(Math.cos(b) * inches(7.5), inches(0.5), Math.sin(b) * inches(7.5));
    const d = new THREE.Vector3().subVectors(p1, p0);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(inches(0.5), inches(0.5), d.length(), 8), M.anodized(BLUE));
    t.position.copy(p0).addScaledVector(d, 0.5);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    yaw.add(t);
  }
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const madtown1323 = def2026({
  id: 'madtown-1323-26',
  teamNumber: '1323',
  teamName: 'MadTown Robotics',
  robotName: '2026 robot',
  location: 'Madera, CA',
  archetype: 'Turret trench bot',
  summary: 'Glossy black side panels and a blue truss turret: shoots while weaving through traffic and slips under the TRENCH. Championship winner.',
  inspiredBy: modeledOn('1323'),
  mechanisms: [
    { name: 'Swerve drive', description: 'L3 gearing' },
    { name: 'Under-bumper intake', description: 'Touch-it-own-it' },
    { name: 'Turret shooter', description: 'Blue truss turret frame' },
    { name: '36-FUEL hopper', description: 'Black graphic walls' },
    { name: 'TOWER climber', description: 'Twin hooks' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 9, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.24),
    capacity: 36,
    intakeRate: 14,
    shooter: { mount: 'turret', yaw: 0, x: 0.08, h: 0.5, maxSpeed: 11, rate: 12, range: 5, turretRate: 10 },
    climb: 2,
    climbTime: 1.4,
  },
});
