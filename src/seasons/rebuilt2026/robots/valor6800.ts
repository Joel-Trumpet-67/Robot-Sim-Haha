import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels, smoked } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, TRENCH_FIT, trussPlate } from './common';

/*
 * Team 6800 Valor, 2026 "DOWNPOUR" (Einstein, Curie captain). From the match photo: black and
 * gold, a wedge profile (low front, tall back), black pocketed truss side plates with a gold V
 * emblem, DOWNPOUR in gold across the front and black netting over the hopper.
 */
const L = inches(27);
const W = inches(27);
const GOLD = 0xd9a420;
const COLORS = { primary: GOLD, accent: 0x101114, frame: 0x101114 };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x101114, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '6800', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4n', wheelR: drivetrain.wheelRadius, hub: GOLD, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(6), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(9), inches(8)], wire: GOLD });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0x101114, rollerColors: [0x1e1e1e, GOLD, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(1.5), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(8), backH: inches(15.5), sides: smoked(), frame: 0x101114, net: true });
  for (const z of [W / 2 - inches(1.1), -W / 2 + inches(1.1)]) {
    const t = trussPlate(-L / 2 + inches(2), L / 2 - inches(3), floor, floor + inches(7.5), M.anodized(0x101114), 6);
    t.position.z = z;
    m.root.add(t);
    const v = plate([[-inches(9), floor + inches(14)], [-inches(4), floor + inches(14)], [-inches(6.5), floor + inches(8.5)]], [[[-inches(8), floor + inches(13.3)], [-inches(6.5), floor + inches(10.3)], [-inches(5), floor + inches(13.3)]]], inches(0.12), M.anodized(GOLD), 0);
    v.position.z = z * 1.02;
    m.root.add(v);
  }
  sidePanels(m.root, [[-inches(10), 0], [inches(10), 0], [inches(10), inches(2.4)], [-inches(10), inches(2.4)]], 0, M.plastic(0x101114, 0.4), { mirror: false, text: 'DOWNPOUR', textColor: '#e2b22a', textBox: [0, inches(1.2), inches(16), inches(2.2)] }).forEach((p) => {
    p.rotation.y = Math.PI / 2;
    p.position.set(L / 2 - inches(1.4), floor + inches(8), 0);
  });
  hoodShooter(m, { x: -L / 2 + inches(5), h: floor + inches(9.5), yaw: Math.PI, width: inches(12), plate: 0x101114, hood: 0x101114, wheel: GOLD });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const valor6800 = def2026({
  id: 'valor-6800',
  teamNumber: '6800',
  teamName: 'Valor',
  robotName: 'Downpour',
  location: 'Houston, TX',
  archetype: 'Wedge hopper bot',
  summary: 'Black-and-gold wedge: low in front to swallow FUEL, tall at the back where the shooter empties the netted hopper. Curie Division captain.',
  inspiredBy: modeledOn('6800', 'Downpour'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Netted wedge hopper', description: 'Low front, tall back' },
    { name: 'Back shooter', description: 'Fixed hood' },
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
    intake: frontIntake(L, W, 0.3),
    capacity: 44,
    intakeRate: 13,
    shooter: { mount: 'fixed', yaw: Math.PI, x: 0.28, h: 0.5, maxSpeed: 11.5, rate: 11, range: 5.4 },
    climb: 2,
    climbTime: 1.3,
  },
});
