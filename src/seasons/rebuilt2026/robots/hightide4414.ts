import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, TRENCH_FIT, trussPlate } from './common';

/*
 * Team 4414 HighTide, 2026 (Championship winner, Daly captain). From the match photo: a low
 * box with chamfered corners, teal truss-pattern panels over clear polycarbonate showing the FUEL,
 * black graphic panels on the ends and a black turret ring on top.
 */
const L = inches(27);
const W = inches(27);
const TEAL = 0x13a3b8;
const COLORS = { primary: TEAL, accent: 0x16181b, frame: 0x16181b };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x16181b, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4414', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: TEAL, housing: 0x1e2228 });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(8)], rio: [inches(8), -inches(8)], radio: [-inches(2), inches(9)], wire: TEAL });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0x16181b, rollerColors: [TEAL, 0x1e1e1e, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(2), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(14.5), backH: inches(14.5), sides: M.polycarb(), ends: M.plastic(0x101114, 0.45), frame: 0x16181b, chamfer: inches(3) });
  for (const z of [W / 2 - inches(1.1), -W / 2 + inches(1.1)]) {
    const t = trussPlate(-L / 2 + inches(4.5), L / 2 - inches(5), floor, floor + inches(14), M.anodized(TEAL), 5);
    t.position.z = z;
    m.root.add(t);
  }
  sidePanels(m.root, [[-inches(6), 0], [inches(6), 0], [inches(6), inches(5)], [-inches(6), inches(5)]], 0, M.plastic(0x101114, 0.45), { mirror: false, text: 'HIGHTIDE', textColor: '#2ad0e6', textBox: [0, inches(2.5), inches(10), inches(2.4)] }).forEach((p) => {
    p.rotation.y = Math.PI / 2;
    p.position.set(L / 2 - inches(1.9), floor + inches(4), 0);
  });
  hoodShooter(m, { x: -inches(1), h: floor + inches(9.5), yaw: Math.PI, width: inches(9), plate: 0x16181b, hood: 0x16181b, wheel: TEAL, turret: { r: inches(6), color: 0x101114 } });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const hightide4414 = def2026({
  id: 'hightide-4414-26',
  teamNumber: '4414',
  teamName: 'HighTide',
  robotName: '2026 robot',
  location: 'Ventura, CA',
  archetype: 'Turret trench bot',
  summary: 'A low chamfered box wrapped in teal truss panels: big hopper, turret shooter on top and a TOWER climb. Championship winner.',
  inspiredBy: modeledOn('4414'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Round-housing modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: '48-FUEL hopper', description: 'Clear walls behind teal truss panels' },
    { name: 'Turret shooter', description: 'Fires while driving' },
    { name: 'TOWER climber', description: 'Telescoping hooks' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 9, endgame: 8, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.32),
    capacity: 48,
    intakeRate: 12,
    shooter: { mount: 'turret', yaw: Math.PI, x: 0.05, h: 0.5, maxSpeed: 11, rate: 9, range: 5.5, turretRate: 9 },
    climb: 3,
    climbTime: 1.5,
  },
});
