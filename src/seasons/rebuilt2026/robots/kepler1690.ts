import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  boxEdges,
  def2026,
  IN,
  intakeModel,
  linear,
  modeledOn,
  netTop,
  roller,
  rollerFloor,
  textOn,
  tint,
  turretShooterModel,
  wallXY,
  wallZY,
} from './common';

/*
 * Team 1690 Orbit, 2026 "KEPLER" (Einstein, Galileo champion). Sources: reveal thread (CD #515277),
 * full public CAD (CD #520673), Behind the Bumpers transcript (via the REBUILT dashboard), photos.
 *   Low trench-runner, 29.5" x 24.5" (the WIDE side is the intake) on SDS MK5 swerve · wide
 *   rack-and-pinion intake (deliberately not a slapdown): two silicone-coated rollers + a static
 *   bottom kicker roller on a U-frame with a 25x50 mm front extrusion · clear polycarbonate hopper
 *   with aluminum edges and a net (~60 FUEL) · roller floor of 11 carbon/silicone rollers → two
 *   vertical belts + kicker roller → active "C" ramp into a compact TURRET tucked into the back
 *   corner: 640° of travel with a printed energy chain, custom shooter wheel and hood, LED ring.
 *   Climbing was not a focus: no climber modeled.
 */
const L = IN(24.5);
const W = IN(29.5);
const HL = L / 2;
const HW = W / 2;
const BLUE = 0x2f8bff;
const COLORS = { primary: BLUE, accent: 0xc9ced4, frame: 0xc9ced4 };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.75 });
const TURRET = { x: -HL + IN(6.2), z: HW - IN(6.8) };
const H = IN(20.5);

const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  // 640° total: 320° either side of home.
  turret: { x: TURRET.x, z: TURRET.z, home: Math.PI, min: -(320 * Math.PI) / 180, max: (320 * Math.PI) / 180, rate: 8 },
  wheel: [IN(2.4), IN(17.4)],
  wheelR: IN(2.25),
  feedIn: [
    [-HL + IN(3.2), IN(6), TURRET.z],
    [TURRET.x - IN(1.5), IN(10), TURRET.z],
  ],
  columnTop: IN(14.2),
  hood: { min: 0.8, max: 1.32, rate: 4, stow: 1.32 },
  maxSpeed: 12,
  spinUp: 0.4,
  range: 7,
};

const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      motion: linear([HL - IN(5), IN(6.5)], [HL + BUMPER_T + IN(2.2), IN(3.1)]),
      width: W - IN(1.5),
      rollerR: IN(1),
      deployTime: 0.3,
      speed: 4.2,
      entry: [
        [-IN(2.2), IN(6.5)],
        [-IN(8), IN(7.2)],
      ],
      holdTime: 0.5,
    },
  ],
  hopper: {
    bins: [
      { kind: 'box', x0: -HL + IN(0.6), x1: HL - IN(0.6), z0: -HW + IN(0.6), z1: HW - IN(12.6), floor0: IN(4.3), floor1: IN(4.3), top: IN(24.5) },
      { kind: 'box', x0: -HL + IN(12.3), x1: HL - IN(0.6), z0: HW - IN(12.6), z1: HW - IN(0.6), floor0: IN(4.3), floor1: IN(4.3), top: IN(24.5) },
    ],
    feed: [-HL + IN(3.2), IN(4.3), TURRET.z],
    // Team: ~60 with the net; the modeled low hopper + net heap holds 48.
    capacity: 48,
    flow: 2.0,
    pack: 0.9,
  },
  feeder: { lanes: 1, laneSpacing: 0, bps: 13 },
  shooter: SHOOTER,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0xc9ced4, cross: [-IN(2)], pan: 0x1c1f24 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1690', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x2a2d31, housing: 0x202327 });
  electronics(m, { deck, battery: [IN(3), -IN(9), 0], pdh: [-IN(5), -IN(3)], rio: [IN(5), IN(2)], radio: [-IN(2), IN(5)], wire: BLUE });

  // Clear hopper walls on aluminum profiles, net on top, blue LEDs on the edges.
  const clear = tint(0xdfe9f2, 0.2);
  const x0 = -HL + IN(0.3);
  const x1 = HL - IN(0.5);
  const hz = HW - IN(0.3);
  for (const z of [hz, -hz]) wallXY(R, x0, x1, BUMPER_TOP, H - IN(2), z, clear);
  wallZY(R, -hz, hz, BUMPER_TOP, H - IN(2), x0, clear);
  wallZY(R, -hz, hz, IN(9.5), H - IN(2), x1, clear);
  boxEdges(R, x0, x1, BUMPER_TOP, H - IN(2), -hz, hz, 0xc9ced4, IN(0.8), true);
  netTop(R, x0, x1, -hz, hz, H, IN(0.4), 0.05, m);
  for (const z of [hz + IN(0.45), -hz - IN(0.45)]) ledBar(R, new THREE.Vector3(x0 + IN(1), H - IN(2.6), z), new THREE.Vector3(x1 - IN(1), H - IN(2.6), z), BLUE, IN(0.3));
  textOn(R, 'KEPLER', IN(9), IN(2.2), -IN(1), IN(10.5), -hz - IN(0.05), Math.PI, '#ffffff');

  // Roller floor of 11 carbon/silicone rollers sloping to the back corner, belts up to the turret.
  rollerFloor(m, R, [HL - IN(1.5), IN(4.3)], [-HL + IN(2.5), IN(4.3)], W - IN(2.5), 11, 0x2a2c30, IN(0.65));
  for (const dz of [-IN(1.8), IN(1.8)]) {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(IN(1.2), IN(8.5), IN(1.2)), M.plastic(0x1b1c1f, 0.8));
    belt.position.set(-HL + IN(2.4), IN(9.5), TURRET.z + dz);
    R.add(belt);
  }
  const kick = roller(IN(1.1), IN(5), 0x2a2c30, 3, 0x36b37e);
  kick.position.set(-HL + IN(4.2), IN(12.4), TURRET.z);
  R.add(kick);
  m.addRoller('feeder', kick);

  turretShooterModel(m, SHOOTER, {
    ringR: IN(5.6),
    ring: M.anodized(0x2a2d31),
    gear: M.plastic(0x3a3d42, 0.4),
    plate: M.plastic(0x16181b, 0.45),
    wheel: 0x16181b,
    hood: M.plastic(0x16181b, 0.4),
    width: IN(6.2),
    camera: true,
    chain: true,
    led: BLUE,
    deckY: IN(14.6),
  });

  // Wide rack-and-pinion intake: two silicone rollers + static kicker, 25x50 front extrusion.
  intakeModel(m, mech.intakes[0], 0, {
    plate: M.anodized(0xc9ced4),
    roller: 0x8d949c,
    extra: [
      { at: [-IN(2.3), IN(0.9)], r: IN(1), color: 0x8d949c },
      { at: [-IN(0.8), -IN(1.5)], r: IN(0.55), color: 0x2a2c30 },
    ],
    bash: 0xc9ced4,
    slide: { back: IN(11), h: IN(2.8), racks: true, rackMat: tint(0xdfe9f2, 0.55), guide: HL - IN(1.2) },
    motorAt: [-IN(6), IN(1.4)],
  });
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
  archetype: '640° turret trench-runner',
  summary:
    'A low trench-runner: a wide rack-and-pinion intake feeds a clear netted hopper; a roller floor and vertical belts lift FUEL into a corner turret that turns 640° and shoots on the move. Galileo champion.',
  inspiredBy: modeledOn('1690', 'Kepler'),
  mechanisms: [
    { name: 'MK5 swerve', description: '29.5" x 24.5", wide side intakes' },
    { name: 'Rack-and-pinion intake', description: 'Two silicone rollers + static kicker' },
    { name: 'Roller-floor hopper', description: 'Clear walls, net · ~60 FUEL' },
    { name: 'Belt indexer', description: 'Vertical belts + kicker roller' },
    { name: '640° turret', description: 'Corner-mounted, energy chain, LED ring' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 10, endgame: 1, defense: 7 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: H,
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
