import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { smoked } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  def2026,
  dyeRotorModel,
  IN,
  intakeModel,
  modeledOn,
  netTop,
  netWall,
  textOn,
  TRENCH_FIT,
  turretShooterModel,
  wallXY,
  wallZY,
} from './common';

/*
 * Team 1323 MadTown Robotics, 2026 (World Champion, Daly). LOW-CONFIDENCE subsystems: the team
 * published no CAD/binder; the shooter/intake types come from a secondary video summary (FRC
 * StratAnalyst, via the REBUILT dashboard) and the team's TBA studio photos:
 *   smoked-black hopper walls with team graphics ("MADTOWN ROBOTICS" end panel) · blue lattice
 *   TURRET ring and top plates with a camera on the turret · drum/dye-rotor indexing under the
 *   turret · FOUR-BAR ground intake with black link plates and carbon rollers at one end, netted
 *   hopper behind it. Swerve assumed. Dimensions, turret range (±180°) and capacity are estimates;
 *   no climber modeled (none documented, ~0 TOWER EPA). Kept conservative on purpose.
 */
const L = IN(28);
const W = IN(27);
const HL = L / 2;
const HW = W / 2;
const BLUE = 0x1f63d8;
const COLORS = { primary: BLUE, accent: 0x111214, frame: 0x111214 };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });
const ROTOR = { x: -IN(4), z: 0 };

const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: ROTOR.x, z: ROTOR.z, home: 0, min: -Math.PI, max: Math.PI, rate: 6 },
  wheel: [IN(2.2), IN(18.4)],
  wheelR: IN(2),
  feedIn: [[ROTOR.x, IN(6.8), ROTOR.z]],
  columnTop: IN(15.8),
  hood: { min: 0.84, max: 1.36, rate: 3.5, stow: 1.36 },
  maxSpeed: 12,
  spinUp: 0.5,
  range: 7,
};

const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      // Parallel four-bar: links swing from upright (stowed against the end wall) down over the bumper.
      motion: { kind: 'fourbar', a: [HL - IN(2), IN(11)], b: [HL - IN(2), IN(6.5)], link: IN(10), stow: (80 * Math.PI) / 180, deploy: (-35 * Math.PI) / 180, roller: [0, -IN(2.2)] },
      width: W - IN(1.5),
      rollerR: IN(1.25),
      deployTime: 0.4,
      speed: 4,
      entry: [
        [-IN(2.5), IN(6.4)],
        [-IN(8.5), IN(7.6)],
      ],
      holdTime: 0.5,
    },
  ],
  hopper: {
    bins: [
      { kind: 'ring', x: ROTOR.x, z: ROTOR.z, r0: IN(3.2), r1: IN(12.2), floor: IN(4.4), top: IN(4.4) + 2 * IN(2.955) + IN(0.4) },
      { kind: 'box', x0: ROTOR.x + IN(12.2), x1: HL - IN(0.9), z0: -HW + IN(0.4), z1: HW - IN(0.4), floor0: IN(4.4), floor1: IN(4.4), top: IN(10.4) },
      { kind: 'box', x0: -HL + IN(0.6), x1: HL - IN(0.9), z0: -HW + IN(0.4), z1: HW - IN(0.4), floor0: IN(10.1), floor1: IN(10.1), top: IN(25) },
    ],
    feed: [ROTOR.x, IN(4.4), ROTOR.z],
    // Capacity not published (estimate).
    capacity: 58,
    flow: 2.0,
    pack: 0.93,
  },
  feeder: { lanes: 1, laneSpacing: 0, bps: 12 },
  shooter: SHOOTER,
  rotor: { idle: 0.8, feed: 6 },
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: BLUE, cross: [IN(8)], pan: 0x111214 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1323', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x15171a });
  electronics(m, { deck, battery: [IN(9), -IN(8), 0], pdh: [-IN(10), IN(7)], rio: [-IN(10), -IN(7)], radio: [IN(10), IN(8)], wire: BLUE });
  dyeRotorModel(m, { x: ROTOR.x, z: ROTOR.z, r: IN(11.6), y: IN(4.1), color: 0x15171a, rim: 0x23262b });

  // Glossy smoked-black hopper walls with white team graphics.
  const wallMat = smoked();
  const hz = HW + IN(0.3);
  const x0 = -HL + IN(0.3);
  const x1 = HL - IN(0.6);
  const top = IN(20.4);
  for (const z of [hz, -hz]) {
    wallXY(R, x0, x1, BUMPER_TOP, top, z, wallMat);
    textOn(R, 'MADTOWN', IN(11), IN(2.6), -IN(5), IN(13), z + Math.sign(z) * IN(0.12), z > 0 ? 0 : Math.PI);
    textOn(R, '1323', IN(5), IN(2.2), -IN(5), IN(9.6), z + Math.sign(z) * IN(0.12), z > 0 ? 0 : Math.PI);
  }
  wallZY(R, -hz, hz, BUMPER_TOP, top, x0, wallMat);
  wallZY(R, -hz, hz, IN(10), top, x1, wallMat);
  textOn(R, 'MADTOWN ROBOTICS', W * 0.72, IN(3.6), x1 + IN(0.12), IN(15.5), 0, Math.PI / 2);
  // Black top edge with round lightening holes (as in the photos) and the net over the front half.
  for (const z of [hz, -hz]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, IN(1.2), IN(0.3)), M.plastic(0x111214, 0.5));
    edge.position.set((x0 + x1) / 2, top, z);
    R.add(edge);
  }
  netTop(R, -HL + IN(0.3), x1, -hz, hz, top + IN(0.6), IN(0.7), 0.05, m);
  for (const z of [hz, -hz]) netWall(R, -HL + IN(0.3), x1, top, top + IN(0.6), z, 0.05);

  // Blue lattice turret: big ring, spoked top plate, blue shooter plates, camera on top.
  turretShooterModel(m, SHOOTER, {
    ringR: IN(8),
    ring: M.anodized(BLUE),
    gear: M.anodized(0x1a4fb0),
    plate: M.anodized(BLUE),
    wheel: 0x15171a,
    hood: M.plastic(0x15171a, 0.4),
    width: IN(6.5),
    camera: true,
    deckY: IN(16.4),
    spokes: M.anodized(BLUE),
  });
  // Blue lattice plate the turret ring sits in.
  for (const dz of [-IN(9.5), IN(9.5)]) {
    const tp = new THREE.Mesh(new THREE.BoxGeometry(IN(16), IN(0.25), IN(4)), M.anodized(BLUE));
    tp.position.set(ROTOR.x, IN(16.2), dz);
    R.add(tp);
  }

  // Four-bar intake: black link plates and carbon rollers.
  intakeModel(m, mech.intakes[0], 0, {
    plate: M.plastic(0x141516, 0.45),
    roller: 0x1b1c1f,
    extra: [{ at: [-IN(1.6), -IN(1.9)], r: IN(0.8), color: 0x1b1c1f }],
    arm: [
      [-IN(1.4), -IN(1.6)],
      [IN(10) + IN(1.4), -IN(1.6)],
      [IN(10) + IN(1.4), IN(1.6)],
      [-IN(1.4), IN(1.6)],
    ],
  });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const madtown1323 = def2026({
  id: 'madtown-1323-26',
  teamNumber: '1323',
  teamName: 'MadTown Robotics',
  robotName: '2026 robot',
  location: 'Madera, CA',
  archetype: 'Turret shooter with four-bar intake',
  summary:
    'A four-bar ground intake swings out over the bumper into a smoked-black netted hopper; a dye rotor feeds a blue lattice turret on top. World Champion with 4414. (Subsystem details are from secondary sources; kept conservative.)',
  inspiredBy: modeledOn('1323'),
  mechanisms: [
    { name: 'Swerve', description: 'Assumed' },
    { name: 'Four-bar intake', description: 'Black link plates, carbon rollers' },
    { name: 'Dye rotor indexer', description: 'Under the turret' },
    { name: 'Turret shooter', description: 'Blue lattice ring, camera on top' },
    { name: 'Netted hopper', description: 'Smoked walls with team graphics' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 9, endgame: 1, defense: 7 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
