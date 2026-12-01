import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { smoked } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  beltFloor,
  boxEdges,
  def2026,
  drumShooterModel,
  IN,
  intakeModel,
  linear,
  modeledOn,
  netTop,
  netWall,
  rail,
  textOn,
  tint,
  TRENCH_FIT,
  trussPlate,
  wallXY,
  wallZY,
} from './common';

/*
 * Team 254 The Cheesy Poofs, 2026 "Overload" (Curie champion). Sources: team254.com/frc/2026
 * spec list, reveal thread (CD #516252), Behind the Bumpers transcript (via the REBUILT dashboard).
 *   MK5n swerve · full-width LINEAR (rack-and-pinion) intake, bottom roller set + kicker plates ·
 *   "bumper hopper": smoked 8" polycarbonate walls standing on the bumpers + carbon hoop + net (70+) ·
 *   belt floor that PIVOTS: it is linked to the intake, so stowing the intake (as it does while
 *   shooting) lifts the floor and rolls the last FUEL into the shooter ("trash compacting") ·
 *   4-wide drum with an articulating hood ("triangle of compression": drum, bottom feeder roller,
 *   top hood roller). NO turret: the robot turns and dumps. ~25-28 FUEL/s. No climber modeled.
 */
const L = IN(28);
const W = IN(26.5);
const HL = L / 2;
const HW = W / 2;
const BLUE = 0x1f5fd6;
const COLORS = { primary: BLUE, accent: 0x15171a, frame: 0x15171a };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });

const DRUM: [number, number] = [-HL + IN(3.6), IN(12.6)];
const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: DRUM,
  drumR: IN(2.25),
  feedIn: [
    [-HL + IN(8.2), IN(7.6)],
    [-HL + IN(7.6), IN(8.6)],
  ],
  hood: { min: 0.85, max: 1.38, rate: 3.5, stow: 1.38 },
  maxSpeed: 11.5,
  spinUp: 0.5,
  range: 6.2,
};

const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      motion: linear([HL - IN(3), IN(10.4)], [HL + BUMPER_T + IN(2.2), IN(3.2)]),
      width: W - IN(1),
      rollerR: IN(1),
      deployTime: 0.35,
      speed: 4.4,
      entry: [
        [-IN(1.5), IN(7)],
        [-IN(7.5), IN(8)],
      ],
      holdTime: 0.5,
    },
  ],
  hopper: {
    bins: [
      {
        kind: 'box',
        x0: -HL + IN(8.2),
        x1: HL + IN(1.4),
        z0: -HW - IN(1.5),
        z1: HW + IN(1.5),
        floor0: IN(4.6),
        floor1: IN(4.6),
        top: IN(26),
        // The floor's front lifts as the intake stows (lift = 1 − intake deploy).
        lift: { key: 'lift', at0: 0, at1: IN(5.5) },
      },
    ],
    feed: [-HL + IN(8.4), IN(4.6), 0],
    capacity: 72,
    flow: 2.2,
    pack: 0.93,
  },
  feeder: { lanes: 4, laneSpacing: IN(6.1), bps: 26 },
  shooter: SHOOTER,
  retractToShoot: true,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0x2b2e33, cross: [IN(4), -IN(5)], pan: 0x15171a });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '254', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x15171a });
  electronics(m, { deck, battery: [IN(1), IN(7), 0], pdh: [-IN(3), -IN(6)], rio: [IN(5), -IN(6)], radio: [-IN(1), IN(1)], wire: 0xf2c230 });
  const black = M.anodized(0x17191c);

  // Shooter: black lattice side plates, 4.5" drum, articulating hood with rollers, big drive pulley.
  drumShooterModel(m, SHOOTER, {
    width: W - IN(2.2),
    plate: black,
    outline: [
      [HL - IN(0.5) - IN(8.5), IN(2.8)],
      [HL - IN(0.3), IN(2.8)],
      [HL - IN(0.3), IN(20.8)],
      [HL - IN(9.5), IN(21.2)],
      [HL - IN(11.5), IN(9)],
    ],
    drum: 0x2a2c30,
    drumWheels: 8,
    hood: M.plastic(0x1b1d21, 0.4),
    hoodSpan: 1.2,
    hoodRollers: 2,
    hoodRollerColor: 0x111214,
    flywheel: { r: IN(3.6), color: 0xc3c8ce, side: 1 },
    feeders: [{ at: [-IN(4.6), -IN(4.4)], r: IN(1), color: 0x2a2c30, wheels: 7, wheelColor: 0x2b2e33 }],
  });
  // Blue top rails over the shooter (as on the robot).
  for (const z of [HW - IN(0.6), -HW + IN(0.6)]) rail(R, new THREE.Vector3(-HL + IN(0.5), IN(21.1), z), new THREE.Vector3(-HL + IN(10), IN(21.1), z), BLUE, IN(0.9), IN(0.9));
  rail(R, new THREE.Vector3(-HL + IN(0.5), IN(21.1), -HW + IN(0.6)), new THREE.Vector3(-HL + IN(0.5), IN(21.1), HW - IN(0.6)), BLUE, IN(0.9), IN(0.9));

  // Belt floor that pivots at the back and lifts at the front ('lift' driver).
  const floorG = new THREE.Group();
  floorG.position.set(-HL + IN(8.4), IN(4.6), 0);
  R.add(floorG);
  beltFloor(m, floorG, [0, 0], [L - IN(8.4), 0], W - IN(2.5), 5);
  m.addDriver('lift', (v) => (floorG.rotation.z = Math.atan2(IN(5.5) * v, L - IN(8.4))));

  // "Bumper hopper": smoked walls standing on the bumpers, carbon hoop, net above.
  const wallMat = smoked();
  const hz = HW + IN(1.6);
  const x0 = -HL + IN(9.2);
  const x1 = HL + IN(1.6);
  for (const z of [hz, -hz]) wallXY(R, x0, x1, BUMPER_TOP, IN(16.5), z, wallMat);
  wallZY(R, -hz, hz, IN(9), IN(16.5), x1, wallMat);
  boxEdges(R, x0, x1, BUMPER_TOP, IN(16.5), -hz, hz, 0x101114, IN(0.6), true);
  for (const z of [hz, -hz]) netWall(R, x0, x1, IN(16.5), IN(21.3), z, 0.04);
  const front = netWall(R, -hz, hz, IN(16.5), IN(21.3), 0, 0.04);
  front.rotation.y = Math.PI / 2;
  front.position.set(x1, IN(18.9), 0);
  netTop(R, x0, x1, -hz, hz, IN(21.3), IN(0.4), 0.04, m);
  boxEdges(R, x0, x1, IN(16.5), IN(21.3), -hz, hz, 0x101114, IN(0.45), true);
  // Blue truss along the lower front of each wall, and the robot name.
  for (const z of [hz + IN(0.1), -hz - IN(0.1)]) {
    const t = trussPlate(HL - IN(8), x1, BUMPER_TOP + IN(0.1), BUMPER_TOP + IN(2.4), M.anodized(BLUE), 4);
    t.position.z = z;
    R.add(t);
    textOn(R, 'OVERLOAD', IN(14), IN(3.2), -IN(1), IN(12.5), z + Math.sign(z) * IN(0.1), z > 0 ? 0 : Math.PI);
  }

  // Full-width linear intake on black racks angled down over the bumper.
  intakeModel(m, mech.intakes[0], 0, {
    plate: tint(0x23262c, 0.7),
    roller: 0x2a2c30,
    extra: [
      { at: [-IN(2.2), IN(0.9)], r: IN(0.75), color: 0x2a2c30 },
      { at: [-IN(4.2), IN(1.7)], r: IN(0.75), color: 0x2a2c30 },
    ],
    slide: { back: IN(13), h: IN(2.6), racks: true, rackMat: M.plastic(0x15171a, 0.5), guide: HL - IN(1) },
    motorAt: [-IN(7), IN(1.6)],
  });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const overload254 = def2026({
  id: 'overload-254',
  teamNumber: '254',
  teamName: 'The Cheesy Poofs',
  robotName: 'Overload',
  location: 'San Jose, CA',
  archetype: '4-wide dumper with articulating hood',
  summary:
    'Full-width linear intake into a netted "bumper hopper" (70+ FUEL). The belt floor is linked to the intake: stowing it lifts the floor and compacts the last FUEL into a 4-wide drum that dumps ~25 a second. Curie champion.',
  inspiredBy: modeledOn('254', 'Overload'),
  mechanisms: [
    { name: 'MK5n swerve', description: 'Fast alignment, no shooting on the move' },
    { name: 'Linear intake', description: 'Full width, rack-and-pinion' },
    { name: 'Bumper hopper', description: 'Smoked walls on the bumpers + net · 70+' },
    { name: 'Pivoting belt floor', description: 'Linked to the intake ("trash compactor")' },
    { name: '4-wide drum shooter', description: 'Articulating hood · no turret' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 10, endgame: 1, defense: 7 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
