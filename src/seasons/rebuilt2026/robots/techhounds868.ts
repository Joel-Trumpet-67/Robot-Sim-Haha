import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, TRENCH_FIT } from './common';

/*
 * Team 868 TechHOUNDS, 2026 (Einstein finalist, Newton). From the match photo: clear
 * polycarbonate hopper walls with blue TechHOUNDS lettering, a yellow inner panel, silver corner
 * posts and a black top panel over the shooter at the back.
 */
const L = inches(27);
const W = inches(27);
const COLORS = { primary: 0x2f6bff, accent: 0xf2c418, frame: 0xc4c9cf };
const drivetrain = swerveConfig(L, W);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0xc4c9cf, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '868', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: 0x2f6bff, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(8), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(2), inches(8)], wire: 0x2f6bff });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0xc4c9cf, rollerColors: [0x2f6bff, 0x1e1e1e, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(2), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(14), backH: inches(14.5), sides: M.polycarb(), frame: 0xc4c9cf });
  sidePanels(m.root, [[-inches(10), floor + inches(2)], [inches(10), floor + inches(2)], [inches(10), floor + inches(4)], [-inches(10), floor + inches(4)]], W / 2 - inches(1.4), M.plastic(0xf2c418, 0.5));
  sidePanels(m.root, [[-inches(11), floor + inches(5)], [inches(11), floor + inches(5)], [inches(11), floor + inches(10)], [-inches(11), floor + inches(10)]], W / 2 - inches(1.1), M.polycarb(), { text: 'TECHHOUNDS', textColor: '#2f6bff', textBox: [0, floor + inches(7.5), inches(18), inches(3.4)] });
  const lid = plate([[-L / 2 + inches(2), -W / 2 + inches(2)], [-inches(3), -W / 2 + inches(2)], [-inches(3), W / 2 - inches(2)], [-L / 2 + inches(2), W / 2 - inches(2)]], [], inches(0.19), M.plastic(0x16181b, 0.5));
  lid.rotation.x = Math.PI / 2;
  lid.position.y = floor + inches(14.8);
  m.root.add(lid);
  hoodShooter(m, { x: -L / 2 + inches(6), h: floor + inches(8.5), yaw: Math.PI, width: inches(12), plate: 0xc4c9cf, hood: 0x16181b, wheel: 0x2f6bff });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const techhounds868 = def2026({
  id: 'techhounds-868',
  teamNumber: '868',
  teamName: 'TechHOUNDS',
  robotName: '2026 robot',
  location: 'Carmel, IN',
  archetype: 'Back-shooter hopper bot',
  summary: 'Clear walls lettered in blue over a yellow inner panel, with a black-lidded shooter firing out the back. Newton Division finalist.',
  inspiredBy: modeledOn('868'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Clear hopper', description: 'Lettered walls' },
    { name: 'Back shooter', description: 'Fixed hood' },
    { name: 'TOWER climber', description: 'Hooks' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 6, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 121 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.28),
    capacity: 40,
    intakeRate: 12,
    shooter: { mount: 'fixed', yaw: Math.PI, x: 0.28, h: 0.48, maxSpeed: 11, rate: 10, range: 5 },
    climb: 2,
    climbTime: 1.4,
  },
});
