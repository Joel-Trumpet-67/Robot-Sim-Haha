import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  boxEdges,
  def2026,
  IN,
  rideWall,
  modeledOn,
  netTop,
  netWall,
  rollerFloor,
  roller,
  tint,
  TRENCH_FIT,
  turretShooterModel,
  voronoiPlate,
  wallXY,
  wallZY,
} from './common';
import { FRONT_X, hightideIntake, insideRacks, MM, rideBin, ROLLER_TOP, standardFit } from './hightideIntake';

/*
 * Team 2056 OP Robotics, 2026 "Desperate Measures" — the competition robot, not the V1
 * "Desperate Times". Source: OPR26 technical binder + drawing package (CD #525183), BtB, photos.
 *   SDS MK5n (R1) on a 25.5" x 29.5" chassis · LINEAR-extending two-roller intake (2" silicone
 *   rollers, polycarbonate side arms, 2x1 bash bar) carrying the hopper's front wall · active roller
 *   floor (1.5" rollers) and a 2025 barge net over the hopper (~62 FUEL) · dual-belt singulator ·
 *   TURRET on an 8" ID bearing, ±185° with an energy chain, 4" Fairlane flywheel (2 x X60), dual 2"
 *   stealth-wheel backspin kicker, continuously variable HOOD 73.5°→39.5° (separate axis).
 *   The intake retracts while shooting to empty the hopper. Silver Voronoi side plates, LED ring.
 *   Climber plates are mentioned in the binder but ~0 TOWER EPA: no climber modeled.
 */
const L = IN(25.5);
const W = IN(29.5);
const HL = L / 2;
const HW = W / 2;
const SILVER = 0xc9ced4;
const COLORS = { primary: 0x1d4fbf, accent: 0xe03030, frame: SILVER };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });
const TURRET = { x: -HL + IN(6.5), z: -IN(4) };

const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: TURRET.x, z: TURRET.z, home: Math.PI, min: -(185 * Math.PI) / 180, max: (185 * Math.PI) / 180, rate: 6.5 },
  wheel: [IN(2.6), IN(18.4)],
  wheelR: IN(2),
  feedIn: [
    [-HL + IN(8), IN(6), TURRET.z],
    [TURRET.x, IN(7.5), TURRET.z],
  ],
  columnTop: IN(15),
  // Release angle 73.5° (hood down) to 39.5° (hood up), continuously variable.
  hood: { min: (39.5 * Math.PI) / 180, max: (73.5 * Math.PI) / 180, rate: 3, stow: (73.5 * Math.PI) / 180 },
  maxSpeed: 13,
  spinUp: 0.5,
  range: 7.6,
};

// HighTide (4414) intake, fitted to this robot (owner's choice of intake for the roster; see
// hightideIntake.ts and docs/ROBOT_REFERENCES.md). Assumed fit: the racks 38.6 mm inside the
// frame side so the roller belts clear the Voronoi side plates. Gearbox plates in silver.
const INTAKE = hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { rackZ: HW * 1000 - 38.6, look: { gearbox: SILVER } }));

const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: {
    bins: insideRacks(
      [
        { kind: 'box', x0: -HL + IN(7.2), x1: HL - IN(0.6), z0: -HW + IN(0.6), z1: HW - IN(0.6), floor0: IN(4.6), floor1: IN(4.6), top: IN(26) },
        // Front section rides out with the intake (its front wall is on the intake), above the roller.
        rideBin(INTAKE, 0, FRONT_X - IN(10) * 1000, ROLLER_TOP, IN(21.2) * 1000, HW - IN(1.2)),
      ],
      [INTAKE],
    ),
    feed: [-HL + IN(7.5), IN(4.6), TURRET.z],
    // Modeled volume: 61 beside the HighTide racks (was 62).
    capacity: 61,
    flow: 2.0,
    pack: 0.93,
  },
  feeder: { lanes: 1, laneSpacing: 0, bps: 12 },
  shooter: SHOOTER,
  retractToShoot: true,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: SILVER, cross: [IN(3)], pan: 0xb9bec4 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2056', numbers: ['front', 'left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x2a2d31, housing: 0x1c1f23 });
  electronics(m, { deck, battery: [-IN(2), HW - IN(5), Math.PI / 2], pdh: [IN(4), -IN(8)], rio: [IN(4), IN(2)], radio: [-IN(6), IN(9)], wire: 0xe03030 });
  const alu = M.anodized(SILVER);

  // Silver Voronoi side plates rising toward the back (turret end).
  for (const z of [HW - IN(0.5), -HW + IN(0.5)]) {
    const p = voronoiPlate(
      [
        [-HL + IN(0.5), BUMPER_TOP - IN(1)],
        [HL - IN(0.5), BUMPER_TOP - IN(1)],
        [HL - IN(0.5), IN(9)],
        [IN(1), IN(10.5)],
        [-HL + IN(6), IN(16.5)],
        [-HL + IN(0.5), IN(16.5)],
      ],
      alu,
      56,
      IN(0.19),
      16,
    );
    p.position.z = z;
    R.add(p);
  }
  // Clear side windows above the plates and the net over the hopper.
  const clear = tint(0xdfe9f2, 0.22);
  for (const z of [HW - IN(0.2), -HW + IN(0.2)]) wallXY(R, -HL + IN(7), HL - IN(1), IN(9), IN(18), z, clear);
  wallZY(R, -HW + IN(0.5), HW - IN(0.5), BUMPER_TOP, IN(16), -HL + IN(0.4), clear);
  netTop(R, -HL + IN(7), HL + IN(0.5), -HW + IN(0.3), HW - IN(0.3), IN(21.3), IN(1.6), 0.04, m);
  for (const z of [HW - IN(0.2), -HW + IN(0.2)]) netWall(R, -HL + IN(7), HL - IN(1), IN(18), IN(21.3), z, 0.04);
  boxEdges(R, -HL + IN(0.3), HL - IN(0.6), IN(9), IN(18), -HW + IN(0.2), HW - IN(0.2), SILVER, IN(0.5), true);
  // Active roller floor (1.5" silicone rollers) and the dual-belt singulator at the back.
  rollerFloor(m, R, [HL - IN(2), IN(4.6)], [-HL + IN(8), IN(4.6)], W - IN(3), 8, 0x9aa1a9, IN(0.75));
  for (const dz of [-IN(2.4), IN(2.4)]) {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(IN(1), IN(10), IN(1.2)), M.plastic(0x1b1c1f, 0.8));
    belt.position.set(-HL + IN(8.2), IN(10), TURRET.z + dz);
    R.add(belt);
  }
  const kick = roller(IN(1), IN(4), 0x1b1c1f, 2, 0x1b1c1f);
  kick.position.set(TURRET.x + IN(1.5), IN(13.5), TURRET.z);
  R.add(kick);
  m.addRoller('feeder', kick);

  turretShooterModel(m, SHOOTER, {
    ringR: IN(5.7),
    ring: M.anodized(0x2a2d31),
    gear: alu,
    plate: alu,
    wheel: 0x1b1c1f,
    hood: M.plastic(0x15171a, 0.45),
    width: IN(6.6),
    camera: true,
    chain: true,
    led: 0xff3030,
    kicker: 0x1b1c1f,
    deckY: IN(15.4),
  });

  // HighTide intake, with the hopper’s white front wall riding on it: in front of the head (as 4414's
  // shell front panel), from the top of the roller up; its side walls run outside the Voronoi plates.
  const { slide } = INTAKE.build(m, 0);
  const op = { h: 0, mat: M.plastic(0xf2f2f2, 0.5), sides: IN(10), sideMat: tint(0xdfe9f2, 0.22), text: ['OP ROBOTICS', '#1d4fbf'] as [string, string] };
  rideWall(slide, 2 * (HW - IN(0.5) + 0.0015), MM(FRONT_X), MM(ROLLER_TOP), IN(17.1), op);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const measures2056 = def2026({
  id: 'measures-2056',
  teamNumber: '2056',
  teamName: 'OP Robotics',
  robotName: 'Desperate Measures',
  location: 'Stoney Creek, ON',
  archetype: 'Turret shooter with variable hood',
  summary:
    'HighTide’s rack-and-pinion compression intake carries the hopper’s white front wall out and back; a roller floor and belt singulator feed a ±185° turret with a separately driven, continuously variable hood. Hopper division champion.',
  inspiredBy: modeledOn('2056', 'Desperate Measures'),
  mechanisms: [
    { name: 'MK5n swerve', description: '25.5" x 29.5", R1' },
    { name: 'HighTide intake', description: '4414’s rack-and-pinion compression intake · scoop on the bumper' },
    { name: 'Roller-floor hopper', description: 'Net top · ~61 FUEL' },
    { name: 'Turret ±185°', description: '4" flywheel + backspin kicker' },
    { name: 'Variable hood', description: '73.5° → 39.5°, separate axis' },
  ],
  ratings: { speed: 8, scoring: 10, auto: 10, endgame: 1, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
