import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { smoked } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, TRENCH_FIT } from './common';

/*
 * Team 1538 The Holy Cows, 2026 (Championship winner, Daly). From the match photo: a box hopper
 * with dark tinted polycarbonate walls holding a large FUEL load and a gray triangulated bracket
 * on the side. Drivetrain is not visible in the reference; modeled as swerve.
 */
const L = inches(28);
const W = inches(26);
const GRAY = 0x9aa1a9;
const COLORS = { primary: 0xe8e8e8, accent: GRAY, frame: 0x1b1d21 };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.75 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x1b1d21, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1538', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: GRAY, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(8), 0, Math.PI / 2], pdh: [-inches(9), inches(7)], rio: [-inches(9), -inches(7)], radio: [inches(2), inches(8)], wire: 0xd8432b });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: GRAY, rollerColors: [0x1e1e1e, GRAY, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(2), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(14.5), backH: inches(14.5), sides: smoked(), frame: 0x1b1d21 });
  // Gray triangulated side bracket
  for (const z of [W / 2 - inches(0.9), -W / 2 + inches(0.9)]) {
    const t = plate([[-inches(9), floor], [inches(7), floor], [-inches(1), floor + inches(11)]], [[[-inches(6), floor + inches(1)], [-inches(1), floor + inches(8.5)], [inches(4), floor + inches(1)]]], inches(0.19), M.anodized(GRAY));
    t.position.z = z;
    m.root.add(t);
  }
  hoodShooter(m, { x: -L / 2 + inches(5), h: floor + inches(9.5), yaw: Math.PI, width: inches(11), plate: GRAY, hood: 0x2a2d32, wheel: 0x1e1e1e });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const holycows1538 = def2026({
  id: 'holycows-1538',
  teamNumber: '1538',
  teamName: 'The Holy Cows',
  robotName: '2026 robot',
  location: 'San Diego, CA',
  archetype: 'Big-hopper bot',
  summary: 'A dark-walled box that carries a huge FUEL load and empties it out the back; low enough for the TRENCH. Championship winner.',
  inspiredBy: modeledOn('1538'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Modeled as swerve (not visible in reference)' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Tinted hopper', description: 'Large FUEL load' },
    { name: 'Back shooter', description: 'Fixed hood' },
    { name: 'TOWER climber', description: 'LEVEL 1 hooks' },
  ],
  ratings: { speed: 8, scoring: 8, auto: 7, endgame: 5, defense: 8 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.3),
    capacity: 40,
    intakeRate: 11,
    shooter: { mount: 'fixed', yaw: Math.PI, x: 0.3, h: 0.46, maxSpeed: 10.5, rate: 8, range: 4.6 },
    climb: 1,
    climbTime: 1.4,
  },
});
