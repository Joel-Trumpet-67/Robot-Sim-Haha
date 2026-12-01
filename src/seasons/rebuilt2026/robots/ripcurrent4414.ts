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
  linear,
  modeledOn,
  netTop,
  textOn,
  TRENCH_FIT,
  trussPlate,
  turretShooterModel,
  wallXY,
  wallZY,
} from './common';

/*
 * Team 4414 HighTide, 2026 "RIPCURRENT" (Championship winner, Daly captain). Source: the team's
 * interactive technical binder (2026.team4414.com: CAD renders + notes), reveal and BtB.
 *   25" x 32" swerve on custom WCP X2-based modules, chamfered rear corners · structural bumpers
 *   that double as hopper walls · front intake on an EXTENDING HOPPER that slides out on racks
 *   through gaps in the bumper at the start of the match and stays out (steel latches) · large
 *   "dye rotor" bowl that agitates slowly and single-files FUEL up the center column · a compact
 *   TURRET on a teal lattice beam: 3" copper flywheel, belt-driven hood with roller, Limelight on
 *   the turret. Extending hopper holds 85+ under the trench. Turret travel limits not published
 *   (±200° assumed). No climber modeled (none documented; ~0 TOWER EPA).
 */
const L = IN(32);
const W = IN(25);
const HL = L / 2;
const HW = W / 2;
const TEAL = 0x17a9b8;
const COLORS = { primary: TEAL, accent: 0x111214, frame: 0x111214 };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.67 });
const ROTOR = { x: -IN(3.5), z: 0 };

const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: ROTOR.x, z: ROTOR.z, home: Math.PI, min: -(200 * Math.PI) / 180, max: (200 * Math.PI) / 180, rate: 7 },
  wheel: [IN(2.6), IN(18.2)],
  wheelR: IN(1.5),
  feedIn: [[ROTOR.x, IN(6.5), ROTOR.z]],
  columnTop: IN(15.2),
  hood: { min: 0.84, max: 1.36, rate: 4, stow: 1.36 },
  maxSpeed: 12.5,
  spinUp: 0.45,
  range: 7.2,
};

const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      motion: linear([HL - IN(3), IN(9.6)], [HL + IN(12.25), IN(3.2)]),
      width: W - IN(1.5),
      rollerR: IN(1),
      deployTime: 0.6,
      speed: 4.2,
      entry: [
        [-IN(2), IN(6.5)],
        [-IN(7), IN(7.2)],
      ],
      latch: true,
    },
  ],
  hopper: {
    bins: [
      // Balls riding the dye rotor, the pile above it, and the extended front section.
      { kind: 'ring', x: ROTOR.x, z: ROTOR.z, r0: IN(3.2), r1: IN(12.2), floor: IN(4.2), top: IN(4.2) + 2 * IN(2.955) + IN(0.4) },
      { kind: 'box', x0: ROTOR.x + IN(12.2), x1: HL - IN(0.9), z0: -HW - IN(1.4), z1: HW + IN(1.4), floor0: IN(4.4), floor1: IN(4.4), top: IN(10.4) },
      { kind: 'box', x0: -HL - IN(0.6), x1: ROTOR.x - IN(12.2), z0: -HW - IN(1.4), z1: HW + IN(1.4), floor0: IN(6.2), floor1: IN(6.2), top: IN(10.4) },
      { kind: 'box', x0: -HL - IN(0.6), x1: HL - IN(0.9), z0: -HW - IN(1.4), z1: HW + IN(1.4), floor0: IN(9.9), floor1: IN(9.9), top: IN(26.5) },
      // Extension section: rides on the intake (defined stowed; deployed = + (15.25", -6.4")).
      { kind: 'box', x0: HL - IN(16.15), x1: HL - IN(5.45), z0: -IN(11.7), z1: IN(11.7), floor0: IN(12), floor1: IN(12), top: IN(27.4), ride: { key: 'intake0', dx: IN(15.25), dy: -IN(6.4) } },
    ],
    feed: [ROTOR.x, IN(4.2), ROTOR.z],
    capacity: 85,
    flow: 2.0,
    pack: 0.93,
  },
  feeder: { lanes: 1, laneSpacing: 0, bps: 14 },
  shooter: SHOOTER,
  rotor: { idle: -1.1, feed: 7 },
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0x1a1c20, cross: [IN(9)], pan: 0x111214 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4414', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'x2', wheelR: drivetrain.wheelRadius, hub: TEAL, housing: 0x1e2228 });
  electronics(m, { deck, battery: [IN(6), HW - IN(4), Math.PI / 2], pdh: [IN(9), -IN(5)], rio: [-IN(12), -IN(6)], radio: [-IN(12), IN(6)], wire: TEAL });

  // Dye rotor bowl (black spoked disk with fins), spinning slowly to agitate.
  dyeRotorModel(m, { x: ROTOR.x, z: ROTOR.z, r: IN(11.9), y: IN(3.9), color: 0x15171a, rim: 0x1d1f23 });

  // Structural-bumper hopper: smoked walls with white graphics, teal lattice top rails + corner posts.
  const wallMat = smoked();
  const hz = HW + IN(1.5);
  const x0 = -HL - IN(0.2);
  const x1 = HL - IN(0.8);
  const top = IN(20.6);
  for (const z of [hz, -hz]) {
    wallXY(R, x0 + IN(3), x1, BUMPER_TOP, top, z, wallMat);
    const rail = trussPlate(x0, x1, top - IN(1.5), top, M.anodized(TEAL), 9);
    rail.position.z = z;
    R.add(rail);
    for (const x of [x0 + IN(3), x1]) {
      const post = trussPlate(BUMPER_TOP, top - IN(1.5), -IN(0.9), IN(0.9), M.anodized(TEAL), 4, IN(0.35));
      post.rotation.z = Math.PI / 2;
      post.position.set(x, 0, z);
      R.add(post);
    }
    textOn(R, 'RIPCURRENT', IN(10), IN(2), x0 + IN(9), IN(9), z + Math.sign(z) * IN(0.15), z > 0 ? 0 : Math.PI, '#ffffff');
  }
  // Chamfered back corners.
  for (const z of [1, -1]) {
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(IN(4.25), top - BUMPER_TOP), wallMat);
    ch.position.set(x0 + IN(1.5), (top + BUMPER_TOP) / 2, z * (hz - IN(1.5)));
    ch.rotation.y = z * (Math.PI / 4);
    R.add(ch);
  }
  wallZY(R, -hz + IN(3), hz - IN(3), BUMPER_TOP, top, x0, wallMat);
  // Teal lattice beams across the top carrying the turret bearing (flat, either side of the ring).
  const flat = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0));
  for (const dx of [-IN(8.2), IN(8.2)]) {
    const beam = trussPlate(-hz, hz, -IN(1.5), IN(1.5), M.anodized(TEAL), 7, IN(0.45));
    beam.quaternion.setFromRotationMatrix(flat);
    beam.position.set(ROTOR.x + dx, IN(15.6), 0);
    R.add(beam);
  }

  turretShooterModel(m, SHOOTER, {
    ringR: IN(7),
    ring: M.plastic(0x111214, 0.45),
    gear: M.plastic(0x1d1f23, 0.4),
    plate: M.plastic(0x15171a, 0.45),
    wheel: 0xc8753a,
    hood: M.plastic(0x15171a, 0.4),
    width: IN(6.5),
    camera: true,
    chain: true,
    hoodRoller: 0x15171a,
    deckY: IN(15.6),
  });

  // Extending hopper: dark front wall + side walls on racks, rollers at the bottom (latched out).
  intakeModel(m, mech.intakes[0], 0, {
    plate: M.plastic(0x15171a, 0.5),
    roller: 0xe9e9e9,
    extra: [{ at: [-IN(2.1), IN(1.4)], r: IN(0.75), color: 0x15171a }],
    slide: { back: IN(17), h: IN(3), racks: true, rackMat: M.anodized(0x9aa1a9), guide: HL - IN(1.5) },
    wall: { h: IN(16.5), y0: IN(3.5), mat: wallMat, sides: IN(11.5), edge: 0x15171a },
    motorAt: [-IN(6.5), IN(2)],
  });
  netTop(R, x0 + IN(2), x1, -hz, hz, top + IN(0.4), IN(0.6), 0.045, m);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const ripcurrent4414 = def2026({
  id: 'ripcurrent-4414',
  teamNumber: '4414',
  teamName: 'HighTide',
  robotName: 'RIPCURRENT',
  location: 'Ventura, CA',
  archetype: 'Single-turret shooter with dye rotor',
  summary:
    'The extending hopper slides out at the start and stays out; a slowly spinning dye rotor single-files FUEL up the center into a compact turret with a 3" copper flywheel that shoots on the move. Championship winner.',
  inspiredBy: modeledOn('4414', 'RIPCURRENT'),
  mechanisms: [
    { name: 'Swerve (WCP X2-based)', description: '25" x 32", chamfered rear corners' },
    { name: 'Extending hopper intake', description: 'Racks out through bumper gaps, latched' },
    { name: 'Dye rotor', description: 'Agitates, single-files FUEL · 85+ capacity' },
    { name: 'Turret shooter', description: '3" copper flywheel, belt-driven hood' },
    { name: 'Limelight on turret', description: 'Always on the HUB' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 10, endgame: 1, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
