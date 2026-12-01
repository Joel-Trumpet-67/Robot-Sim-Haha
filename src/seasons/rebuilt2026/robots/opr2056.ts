import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar, sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, trussPlate } from './common';

/*
 * Team 2056 OP Robotics, 2026 (Einstein, Hopper captain). From the match photo: a low robot with
 * silver triangulated side plates, netting over a full hopper, blue LEDs and a sticker panel. (The
 * blue structure behind it in the photo is the field TOWER.)
 */
const L = inches(27);
const W = inches(27);
const SILVER = 0xc4c9cf;
const BLUE_LED = 0x3a6bff;
const COLORS = { primary: 0x8a3ce0, accent: SILVER, frame: 0x16181b };
const drivetrain = swerveConfig(L, W, { driveRatio: 5.9 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x16181b, cross: [inches(5), -inches(5)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2056' });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: SILVER, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(6), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(1), inches(8)], wire: BLUE_LED });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0x16181b, rollerColors: [0x1e1e1e, SILVER, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(2), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(12), backH: inches(12.5), sides: M.polycarb(), frame: 0x16181b, net: true });
  for (const z of [W / 2 - inches(1.1), -W / 2 + inches(1.1)]) {
    const t = trussPlate(-L / 2 + inches(2), L / 2 - inches(3), floor, floor + inches(10), M.anodized(SILVER), 6);
    t.position.z = z;
    m.root.add(t);
    ledBar(m.root, new THREE.Vector3(-L / 2 + inches(2), floor + inches(10.5), z * 1.04), new THREE.Vector3(L / 2 - inches(3), floor + inches(10.5), z * 1.04), BLUE_LED);
  }
  sidePanels(m.root, [[-inches(5), 0], [inches(5), 0], [inches(5), inches(4)], [-inches(5), inches(4)]], 0, M.plastic(0xf2f2f2, 0.5), { mirror: false }).forEach((p) => {
    p.rotation.y = Math.PI / 2;
    p.position.set(-L / 2 + inches(1.4), floor + inches(5), 0);
  });
  hoodShooter(m, { x: -L / 2 + inches(5.5), h: floor + inches(8), yaw: Math.PI, width: inches(12), plate: SILVER, hood: 0x16181b, wheel: 0x1e1e1e });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const opr2056 = def2026({
  id: 'opr-2056-26',
  teamNumber: '2056',
  teamName: 'OP Robotics',
  robotName: '2026 robot',
  location: 'Stoney Creek, ON',
  archetype: 'Low netted hopper',
  summary: 'Low and fast with silver lattice sides, a netted hopper and blue LEDs; empties out the back. Hopper Division captain.',
  inspiredBy: modeledOn('2056'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Low, fast modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Netted hopper', description: 'Silver lattice sides' },
    { name: 'Back shooter', description: 'Fixed hood' },
    { name: 'TOWER climber', description: 'Hooks' },
  ],
  ratings: { speed: 10, scoring: 9, auto: 9, endgame: 6, defense: 7 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: inches(20),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.28),
    capacity: 40,
    intakeRate: 13,
    shooter: { mount: 'fixed', yaw: Math.PI, x: 0.28, h: 0.45, maxSpeed: 11, rate: 10, range: 5 },
    climb: 1,
    climbTime: 1.3,
  },
});
