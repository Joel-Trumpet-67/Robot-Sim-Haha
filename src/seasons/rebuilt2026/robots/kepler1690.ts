import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn } from './common';

/*
 * Team 1690 Orbit, 2026 "KEPLER" (Einstein, Galileo). From the match photo: a low wedge with
 * clear polycarbonate walls on a silver frame, blue LEDs and a shooter at the back ringed by a blue
 * LED arc.
 */
const L = inches(27);
const W = inches(27);
const BLUE_LED = 0x2f9bff;
const COLORS = { primary: 0x1d6fe0, accent: BLUE_LED, frame: 0xc4c9cf };
const drivetrain = swerveConfig(L, W, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0xc4c9cf, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1690', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: 0x1d6fe0, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(7), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(2), inches(8)], wire: BLUE_LED });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0xc4c9cf, rollerColors: [0x1e1e1e, 0x1d6fe0, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(1.5), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(7), backH: inches(13), sides: M.polycarb(), frame: 0xc4c9cf });
  const yaw = hoodShooter(m, { x: -L / 2 + inches(6), h: floor + inches(9), yaw: Math.PI, width: inches(11), plate: 0x8f969e, hood: 0x2a2d32, wheel: 0x1e1e1e, turret: { r: inches(5.5), color: 0x2a2d32 } });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(inches(5.8), inches(0.25), 6, 40, Math.PI * 1.3), M.glow(BLUE_LED, 2.2));
  arc.rotation.x = Math.PI / 2;
  yaw.add(arc);
  for (const z of [W / 2 - inches(1.3), -W / 2 + inches(1.3)]) ledBar(m.root, new THREE.Vector3(L / 2 - inches(2), floor + inches(7), z), new THREE.Vector3(-L / 2 + inches(2), floor + inches(13), z), BLUE_LED);
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const kepler1690 = def2026({
  id: 'kepler-1690',
  teamNumber: '1690',
  teamName: 'Orbit',
  robotName: 'Kepler',
  location: 'Binyamina, Israel',
  archetype: 'Low wedge turret',
  summary: 'A low clear wedge on a silver frame with a blue-ringed turret at the back; very fast cycles. Einstein from Galileo.',
  inspiredBy: modeledOn('1690', 'Kepler'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Fast inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Clear wedge hopper', description: 'Low front' },
    { name: 'Turret shooter', description: 'Blue LED ring' },
    { name: 'TOWER climber', description: 'Hooks' },
  ],
  ratings: { speed: 10, scoring: 9, auto: 9, endgame: 7, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: inches(20),
  mass: 121 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.3),
    capacity: 40,
    intakeRate: 13,
    shooter: { mount: 'turret', yaw: Math.PI, x: 0.05, h: 0.48, maxSpeed: 11, rate: 10, range: 5.2, turretRate: 9 },
    climb: 2,
    climbTime: 1.3,
  },
});
