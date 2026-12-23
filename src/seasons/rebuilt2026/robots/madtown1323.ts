import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate, roundedRect, type P2 } from '../../../robot/parts';
import type { PileSpec } from '../../../robot/mech/pile';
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
  modeledOn,
  netTop,
  netWall,
  rideWall,
  textOn,
  TRENCH_FIT,
  turretHoodStow,
  turretHoodTop,
  turretShooterModel,
  turretSweep,
  wallXY,
  wallZY,
} from './common';
import { FRONT_X, hightideBlocks, hightideIntake, MM, ROLLER, ROLLER_R, ROLLER_TOP, standardFit } from './hightideIntake';

/*
 * Team 1323 MadTown Robotics, 2026 (World Champion, Daly). LOW-CONFIDENCE subsystems: the team
 * published no CAD/binder; the shooter/intake types come from a secondary video summary (FRC
 * StratAnalyst, via the REBUILT dashboard) and the team's TBA studio photos:
 *   smoked-black hopper walls with team graphics ("MADTOWN ROBOTICS" end panel) · blue lattice
 *   TURRET ring and top plates with a camera on the turret · drum/dye-rotor indexing under the
 *   turret · FOUR-BAR ground intake with black link plates and carbon rollers at one end, netted
 *   hopper behind it. Swerve assumed. Dimensions, turret range (±180°) and capacity are estimates;
 *   no climber modeled (none documented, ~0 TOWER EPA). Kept conservative on purpose.
 * Studio photos (rebuild): the turret sits on a blue lattice deck that covers the back of the robot at the
 * wall tops, the hopper under it and ahead of it is open under a rope net, and the front "MADTOWN ROBOTICS"
 * box (smoked walls, its side panels outboard of the main ones) slides out with the intake.
 */
const L = IN(28);
const W = IN(27);
const HL = L / 2;
const HW = W / 2;
const BLUE = 0x1f63d8;
const COLORS = { primary: BLUE, accent: 0x111214, frame: 0x111214 };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });
const ROTOR = { x: -IN(4), z: 0 };

// Flywheel axis (x, height); the stowed hood lies level with the net on top (WALL_TOP + 0.6").
const WHEEL: [number, number] = [IN(2.2), IN(18.4)];
const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: ROTOR.x, z: ROTOR.z, home: 0, min: -Math.PI, max: Math.PI, rate: 6 },
  wheel: WHEEL,
  wheelR: IN(2),
  feedIn: [[ROTOR.x, IN(6.8), ROTOR.z]],
  columnTop: IN(15.8),
  hood: { min: 0.84, max: 1.36, rate: 3.5, stow: turretHoodStow(WHEEL, IN(2), 0.84, 1.36, IN(21)) },
  // Hood top (shared with the model): a hood raised to shoot makes the robot taller than the TRENCH allows.
  hoodTop: (a) => turretHoodTop(WHEEL, IN(2), a),
  maxSpeed: 12,
  spinUp: 0.5,
  range: 7,
};

// HighTide (4414) intake, fitted to this robot (owner's choice of intake for the roster; see
// hightideIntake.ts and docs/ROBOT_REFERENCES.md). It replaces the four-bar
// of the secondary source (owner). Gearbox plates in MadTown blue.
const INTAKE = hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { look: { gearbox: BLUE } }));

const WALL_TOP = IN(20.4);
/** Hopper panel framing: black, like the top rail in the photos. */
const FRAME = { color: 0x111214 };
/** Blue lattice deck over the back of the robot (photos): from the back to just ahead of the turret ring. */
const DECK_Y = IN(16.2);
const DECK_FRONT = ROTOR.x + IN(9);
const FLOOR = IN(4.1);
const ROTOR_R = IN(9.6);
const LID_R = IN(3.2);

// Hopper (owner: physical FUEL, no set number): loose FUEL on the dye rotor (secondary source) in the middle
// of a floor sloping down to it, under the blue deck at the back and the rope net ahead of it; the rotor's
// fins draw it to the lid, where the feed lifts it into the turret. Assumed: rotor radius and position, the
// floor slope, the lid (solid), the deck as the ceiling over the back. The front box rides with the intake.
const PILE: PileSpec = {
  back: -HL + IN(0.6),
  front: MM(FRONT_X - 3 + INTAKE.dx + INTAKE.shift[0]),
  frontRide: { key: 'intake0', dx: -MM(INTAKE.shift[0]) },
  halfW: INTAKE.rackInner - 0.002,
  deck: FLOOR,
  top: WALL_TOP,
  roofs: [{ x0: -HL, x1: DECK_FRONT, y: DECK_Y }],
  disc: { x: ROTOR.x, z: ROTOR.z, r: ROTOR_R - 0.008, y: FLOOR + 0.006, pitch: 0.44 },
  ramps: [],
  floor: { x: ROTOR.x, z: ROTOR.z, r0: ROTOR_R - 0.008, slope: 0.2 },
  blocks: hightideBlocks(INTAKE),
  ledges: [
    { x0: HL, y: BUMPER_TOP - 0.014, run: 0.06 },
    {
      x0: MM(ROLLER[0] - ROLLER_R - 20 + INTAKE.dx + INTAKE.shift[0]),
      y: MM(ROLLER_TOP + INTAKE.shift[1]),
      run: 0.05,
      from: HL,
      ride: { key: 'intake0', dx: -MM(INTAKE.shift[0]), dy: -MM(INTAKE.shift[1]) },
    },
  ],
  columns: [{ x: ROTOR.x, z: ROTOR.z, r: LID_R, y0: FLOOR + 0.006, y1: DECK_Y + 0.1 }],
  inlet: { x: ROTOR.x, z: ROTOR.z, r: LID_R },
  spawn: [IN(4), FLOOR + IN(6), 0],
  pack: 0.93,
};

const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: { bins: [], feed: [ROTOR.x, FLOOR + 0.006, ROTOR.z], capacity: Infinity, flow: 2.0, pack: 0.93, pile: PILE },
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
  dyeRotorModel(m, { x: ROTOR.x, z: ROTOR.z, r: ROTOR_R, y: FLOOR, color: 0x15171a, rim: 0x23262b, pitch: PILE.disc!.pitch, floor: deck });

  // Glossy smoked-black hopper walls with white team graphics.
  // Near-black smoked polycarbonate (photos: the hopper reads almost black from outside).
  const wallMat = smoked();
  wallMat.color.set(0x101115);
  wallMat.opacity = 0.86;
  const hz = HW + IN(0.3);
  const x0 = -HL + IN(0.3);
  const x1 = HL - IN(0.6);
  const top = WALL_TOP;
  for (const z of [hz, -hz]) {
    wallXY(R, x0, x1, BUMPER_TOP, top, z, wallMat, undefined, FRAME);
    textOn(R, 'MADTOWN', IN(11), IN(2.6), -IN(5), IN(13), z + Math.sign(z) * IN(0.12), z > 0 ? 0 : Math.PI);
    textOn(R, '1323', IN(5), IN(2.2), -IN(5), IN(9.6), z + Math.sign(z) * IN(0.12), z > 0 ? 0 : Math.PI);
  }
  wallZY(R, -hz, hz, BUMPER_TOP, top, x0, wallMat, FRAME);
  // Blue turret: big ring, spoked top plate, compact blue shooter plates, Limelight at the front.
  const yawG = turretShooterModel(m, SHOOTER, {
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
  // The black top rail with round holes (photos) is the framing's top rail; the net is laced down onto it.
  // The turret rises through it: the net is cut around everything the turret sweeps above the sagged net
  // (any yaw, any hood angle), plus 3/4" running clearance.
  const netY = top + IN(0.6);
  const sweep = turretSweep(m, yawG, netY - IN(0.7)) + IN(0.75);
  netTop(R, -HL + IN(0.3), x1, -hz, hz, netY, IN(0.7), 0.05, m, undefined, { x: SHOOTER.turret.x, z: SHOOTER.turret.z, r: sweep });
  for (const z of [hz, -hz]) netWall(R, -HL + IN(0.3), x1, top, top + IN(0.6), z, 0.05);

  // Blue lattice deck over the back (photos): the turret ring sits in its round opening, ringed by a
  // triangulated lattice (triangle pockets on a polar grid about the turret, solid where they would reach
  // the deck edge).
  const holes = [circle(ROTOR.x, -ROTOR.z, IN(8.4), 40)];
  {
    const cx = ROTOR.x;
    const cy = -ROTOR.z;
    const dx0 = -HL + IN(0.4) + IN(0.5);
    const dx1 = DECK_FRONT - IN(0.5);
    const dy = hz - IN(0.5);
    const web = IN(0.28);
    const N = 18;
    const radii = [IN(9.1), IN(11.6), IN(14.1), IN(16.6)];
    const pt = (r: number, i: number, k: number): P2 => {
      const a = ((i + (k % 2) * 0.5) / N) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    const inset = (tri: P2[]): P2[] => {
      const [a, b, c] = tri;
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      const per = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(a[0] - c[0], a[1] - c[1]);
      const ir = (2 * area) / per;
      const ox = (a[0] + b[0] + c[0]) / 3;
      const oy = (a[1] + b[1] + c[1]) / 3;
      const f = Math.max(0, 1 - web / ir);
      return tri.map(([x, y]) => [ox + (x - ox) * f, oy + (y - oy) * f] as P2);
    };
    const inside = (q: P2) => q[0] > dx0 && q[0] < dx1 && Math.abs(q[1]) < dy;
    for (let k = 0; k + 1 < radii.length; k++)
      for (let i = 0; i < N; i++) {
        for (const tri of [
          [pt(radii[k], i, k), pt(radii[k], i + 1, k), pt(radii[k + 1], i, k + 1)],
          [pt(radii[k], i + 1, k), pt(radii[k + 1], i + 1, k + 1), pt(radii[k + 1], i, k + 1)],
        ] as P2[][]) {
          const hole = inset(tri);
          if (hole.every(inside) && Math.hypot((hole[0][0] + hole[1][0] + hole[2][0]) / 3 - cx, (hole[0][1] + hole[1][1] + hole[2][1]) / 3 - cy) > IN(9.3)) {
            const area = (hole[1][0] - hole[0][0]) * (hole[2][1] - hole[0][1]) - (hole[2][0] - hole[0][0]) * (hole[1][1] - hole[0][1]);
            holes.push(area > 0 ? hole.reverse() : hole);
          }
        }
      }
  }
  const deckPlate = plate(roundedRect((-HL + IN(0.4) + DECK_FRONT) / 2, 0, DECK_FRONT + HL - IN(0.4), 2 * hz, IN(0.6)), holes, IN(0.25), M.anodized(BLUE), 0);
  deckPlate.rotation.x = -Math.PI / 2;
  deckPlate.position.y = DECK_Y;
  R.add(deckPlate);

  // HighTide intake, with the front "MADTOWN ROBOTICS" box riding on it (photos: its smoked side panels run
  // outboard of the main walls).
  const { slide } = INTAKE.build(m, 0);
  rideWall(slide, 2 * (hz + IN(0.35)), MM(FRONT_X), MM(ROLLER_TOP), top - IN(0.4), {
    h: 0,
    mat: wallMat,
    sides: IN(10),
    text: ['MADTOWN ROBOTICS', '#ffffff'],
    frame: FRAME,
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
  archetype: 'Turret shooter with the HighTide intake',
  summary:
    'HighTide’s rack-and-pinion compression intake slides out over the bumper and feeds a smoked-black netted hopper; a dye rotor feeds a blue lattice turret on top. World Champion with 4414. (Subsystem details are from secondary sources; kept conservative.)',
  inspiredBy: modeledOn('1323'),
  mechanisms: [
    { name: 'Swerve', description: 'Assumed' },
    { name: 'HighTide intake', description: '4414’s rack-and-pinion compression intake · scoop on the bumper' },
    { name: 'Dye rotor indexer', description: 'Under the turret' },
    { name: 'Turret shooter', description: 'Blue lattice ring, camera on top' },
    { name: 'Netted hopper', description: 'Smoked walls, front box rides out · loose FUEL, holds what fits' },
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
