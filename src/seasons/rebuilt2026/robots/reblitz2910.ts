import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { boxHopper, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, def2026, dumperGate, frontIntake, modeledOn } from './common';

/*
 * Team 2910 Jack in the Bot, 2026 "Re-Blitz" (Einstein finalist, Newton captain). The team's
 * blog describes rebuilding the robot mid-season "from the wheels up"; the match photo shows a low,
 * compact robot with a hopper/dumper. The cited match photo shows no turret; the team source only
 * documents the rebuild, so the exact dump-gate motion remains an approximation.
 */
const L = inches(26);
const W = inches(26);
const GREEN = 0x39ff6a;
const COLORS = { primary: 0x2060e0, accent: GREEN, frame: 0xc4c9cf };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0xc4c9cf, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2910', split: true });
  swerveModules(m, drivetrain.modules, { style: 'x2', wheelR: drivetrain.wheelRadius, hub: 0xc4c9cf, housing: 0x26292e });
  electronics(m, { deck, battery: [-inches(8), 0, Math.PI / 2], pdh: [inches(7), inches(7)], rio: [inches(7), -inches(7)], radio: [inches(1), inches(8)], wire: GREEN });
  groundIntake(m, { x: L / 2, deck, width: W - inches(1), style: 'under', plateColor: 0xc4c9cf, rollerColors: [GREEN, 0x1e1e1e, 0x1e1e1e] });
  const floor = deck + inches(1.5);
  boxHopper(m, { x0: L / 2 - inches(2), x1: -L / 2 + inches(1.5), width: W - inches(2.5), floor, frontH: inches(12), backH: inches(12.5), sides: M.polycarb(), frame: 0xc4c9cf, openEnd: 'back' });
  for (const z of [W / 2 - inches(1.4), -W / 2 + inches(1.4)]) ledBar(m.root, new THREE.Vector3(-L / 2 + inches(2), floor + inches(12.5), z), new THREE.Vector3(L / 2 - inches(2), floor + inches(12), z), GREEN);
  dumperGate(m, { x: -L / 2 + inches(1.5), h: floor, width: W - inches(5), height: inches(12.5), color: 0x2060e0 });
  climberTubes(m, { x: -inches(2), deck, zs: [W / 2 - inches(3.4), -W / 2 + inches(3.4)], height: inches(13), travel: inches(20), color: COLORS.frame });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const reblitz2910 = def2026({
  id: 'reblitz-2910',
  teamNumber: '2910',
  teamName: 'Jack in the Bot',
  robotName: 'Re-Blitz',
  location: 'Mill Creek, WA',
  archetype: 'Hopper dumper',
  summary: 'A compact, low hopper bot with a hinged dumping gate: defends hard and climbs. #1 seed on Newton and Einstein finalist.',
  inspiredBy: modeledOn('2910', 'Re-Blitz'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Compact modules' },
    { name: 'Under-bumper intake', description: 'Full width' },
    { name: 'Hopper dumper', description: 'Hinged gate at the rear outlet' },
    { name: 'Clear hopper', description: '40 FUEL' },
    { name: 'TOWER climber', description: 'Hooks' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 8, defense: 9 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: inches(20),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(L, W, 0.32),
    capacity: 40,
    intakeRate: 12,
    shooter: { kind: 'dumper', mount: 'fixed', yaw: Math.PI, x: 0.25, h: 0.425, maxSpeed: 8, rate: 6, range: 2.8, dumpAngle: 1.05, dumpRate: 2.5 },
    climb: 3,
    climbTime: 1.3,
  },
});
