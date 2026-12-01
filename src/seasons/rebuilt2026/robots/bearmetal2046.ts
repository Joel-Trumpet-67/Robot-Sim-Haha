import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, frontIntake, hoodShooter, modeledOn, TRENCH_FIT } from './common';

/*
 * Team 2046 Bear Metal, 2026 (Einstein finalist, Newton). From the match photo: a low robot
 * with a clear hopper full of FUEL and a big black hooded flywheel shooter on top.
 */
const L = inches(27);
const W = inches(27);
const COLORS = { primary: 0xf2b500, accent: 0x16181b, frame: 0x2a2d32 };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x2a2d32, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2046', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: 0xf2b500, housing: 0x15171b });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [inches(1), inches(8)], wire: 0xf2b500 });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0x2a2d32, rollerColors: [0x1e1e1e, 0xf2b500, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(2), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(12.5), backH: inches(12.5), sides: M.polycarb(), frame: 0x2a2d32 });
  // Big black hooded shooter across the top
  const s = hoodShooter(m, { x: inches(2), h: floor + inches(9.5), yaw: 0, width: inches(18), plate: 0x16181b, hood: 0x101114, wheel: 0x1e1e1e });
  s.scale.setScalar(1.12);
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const bearmetal2046 = def2026({
  id: 'bearmetal-2046',
  teamNumber: '2046',
  teamName: 'Bear Metal',
  robotName: '2026 robot',
  location: 'Maple Valley, WA',
  archetype: 'Wide-hood shooter',
  summary: 'A clear hopper under a wide black hooded shooter that fires the whole load fast. Newton Division finalist.',
  inspiredBy: modeledOn('2046'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Clear hopper', description: '40 FUEL' },
    { name: 'Wide hood shooter', description: 'Fixed, speed-controlled' },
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
    shooter: { mount: 'fixed', yaw: 0, x: 0.12, h: 0.5, maxSpeed: 11, rate: 11, range: 5 },
    climb: 1,
    climbTime: 1.4,
  },
});
