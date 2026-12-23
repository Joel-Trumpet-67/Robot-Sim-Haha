import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import type { PileSpec } from '../../../robot/mech/pile';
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
  turretHoodStow,
  turretHoodTop,
  turretShooterModel,
  turretSweep,
  voronoiPlate,
  wallXY,
  wallZY,
} from './common';
import { FRONT_X, hightideBlocks, hightideIntake, MM, ROLLER, ROLLER_R, ROLLER_TOP, standardFit } from './hightideIntake';

/*
 * Team 2056 OP Robotics, 2026 "Desperate Measures" — the competition robot, not the V1
 * "Desperate Times". Source: OPR26 technical binder + drawing package (CD #525183), BtB, photos.
 *   SDS MK5n (R1) on a 25.5" x 29.5" chassis · LINEAR-extending two-roller intake (2" silicone
 *   rollers, polycarbonate side arms, 2x1 bash bar) carrying the hopper's front wall · active roller
 *   floor (1.5" rollers) and a 2025 barge net over the hopper · dual-belt singulator ·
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
// Drawing package OPR26-B (top assembly): the turret axis is 5.250" behind the robot center (away from
// the intake) and 7.250" to the right (-Y), on an 8" ID bearing.
const TURRET = { x: -IN(5.25), z: IN(7.25) };
/** Turret ring gear radius (10DP gear around the 8" ID bearing, ~11" across in the drawing). */
const RING_R = IN(5.6);
/** Roller floor: 1-1/2" rollers (binder); their tops are the hopper deck. Assumed height. */
const FLOOR_R = IN(0.75);
const DECK = IN(4.6);
/** Net top (2025 barge net, binder): assumed height, under the TRENCH. */
const NET_Y = IN(21.3);
/**
 * Singulator (binder + drawing): two rubber-coated timing-belt conveyors, one above the other, pinch the
 * FUEL and carry it from the hopper's back-left corner diagonally toward the turret (drawing: from about
 * (-11.8", +9.9") to (-7.0", +0.4") in the robot's X/Y), into the quarter pipe under the turret, where a
 * vertical kicker roller sorts collisions and dual 2" stealth wheels push it up through the bearing.
 */
const SING_A: [number, number] = [-HL + IN(1.2), -IN(9.9)];
const SING_B: [number, number] = [-IN(7.0), -IN(0.4)];
const BALL_Y = DECK + IN(2.95);

// Flywheel axis (x, height); the stowed hood lies level with the net (NET_Y).
const WHEEL: [number, number] = [IN(2.6), IN(18.4)];
const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: TURRET.x, z: TURRET.z, home: Math.PI, min: -(185 * Math.PI) / 180, max: (185 * Math.PI) / 180, rate: 6.5 },
  wheel: WHEEL,
  wheelR: IN(2),
  // Singulator belts (diagonal, back-left), the quarter pipe, then up through the turret bearing.
  feedIn: [
    [SING_B[0], BALL_Y, SING_B[1]],
    [TURRET.x - IN(1.2), BALL_Y + IN(1.2), TURRET.z - IN(3.6)],
    [TURRET.x, BALL_Y + IN(4.2), TURRET.z],
  ],
  columnTop: IN(15),
  // Release angle 73.5° (hood down) to 39.5° (hood up), continuously variable; stowed level with the net.
  hood: { min: (39.5 * Math.PI) / 180, max: (73.5 * Math.PI) / 180, rate: 3, stow: turretHoodStow(WHEEL, IN(2), (39.5 * Math.PI) / 180, (73.5 * Math.PI) / 180, NET_Y) },
  // Hood top (shared with the model): a hood raised to shoot makes the robot taller than the TRENCH allows.
  hoodTop: (a) => turretHoodTop(WHEEL, IN(2), a),
  maxSpeed: 13,
  spinUp: 0.5,
  range: 7.6,
};

// HighTide (4414) intake, fitted to this robot (owner's choice of intake for the roster; see
// hightideIntake.ts and docs/ROBOT_REFERENCES.md). Assumed fit: the racks 38.6 mm inside the
// frame side so the roller belts clear the Voronoi side plates. Gearbox plates in silver.
const INTAKE = hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { rackZ: HW * 1000 - 38.6, look: { gearbox: SILVER } }));

// Hopper (owner: physical FUEL, no set number): loose FUEL on the active roller floor between the side frames,
// under the barge net. The floor drives it back; along the back a sweep (the singulator's mouth) draws it to
// the left corner where the singulator belts start. The turret (ring, quarter pipe and feed wheels under it)
// is solid. The front wall is the white wall on the intake (it slides out with the intake); the stowed roller is
// a ledge and its motors are solid.
/** The singulator channel from just past its mouth to the turret feed, stepped along the diagonal (AABBs). */
const singFront = (z: number) => xAt(z) + IN(2.4);
const xAt = (z: number) => SING_A[0] + IN(2.4) + ((z - SING_A[1] - IN(1.6)) * (SING_B[0] - SING_A[0] - IN(2.4))) / (SING_B[1] - SING_A[1] - IN(1.6));
const SING_CUTS = [-IN(2.8), -IN(0.4), SING_B[1] + IN(2)];
function singulatorBlocks() {
  const cuts = SING_CUTS;
  const out: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    out.push({ x0: -HL, x1: singFront(cuts[i + 1]), y0: DECK - 0.01, y1: NET_Y + 0.1, z0: cuts[i], z1: cuts[i + 1] });
  }
  return out;
}

const PILE: PileSpec = {
  back: -HL + IN(0.6),
  front: MM(FRONT_X - 3 + INTAKE.dx + INTAKE.shift[0]),
  frontRide: { key: 'intake0', dx: -MM(INTAKE.shift[0]) },
  halfW: INTAKE.rackInner - 0.002,
  deck: DECK,
  top: NET_Y,
  conveyor: [
    { x0: -HL, x1: MM(FRONT_X + INTAKE.dx), speed: -0.9 },
    // The singulator's diagonal belts sweep FUEL that rests against them toward the corner where they start.
    { x0: -HL, x1: SING_B[0] + IN(5), z1: SING_B[1] + IN(2), speed: -0.6, alongZ: true },
    // Assumed: FUEL that rolls back on the turret side is steered left around the turret base toward the
    // singulator (the binder does not show how the floor clears the turret corner).
    { x0: TURRET.x - RING_R, x1: TURRET.x + RING_R + IN(5), z0: -IN(5), speed: -0.6, alongZ: true },
  ],
  // The singulator channel where its FUEL waits for the turret is solid to the loose FUEL: the belts pinch the
  // FUEL inside it from above and below (the feeder carries those). Assumed: a clear guard over it up to the net,
  // so nothing rests on the top belt.
  blocks: [...hightideBlocks(INTAKE), ...singulatorBlocks()],
  ledges: [
    {
      x0: MM(ROLLER[0] - ROLLER_R - 20 + INTAKE.dx + INTAKE.shift[0]),
      y: MM(ROLLER_TOP + INTAKE.shift[1]),
      run: 0.04,
      ride: { key: 'intake0', dx: -MM(INTAKE.shift[0]), dy: -MM(INTAKE.shift[1]) },
    },
  ],
  ramps: [],
  columns: [{ x: TURRET.x, z: TURRET.z, r: RING_R + IN(0.4), y0: DECK - 0.01, y1: NET_Y + 0.1 }],
  inlet: { x: SING_A[0] + IN(2.4), z: SING_A[1] + IN(1.6), r: 0.03 },
  spawn: [IN(3), DECK + IN(4), -IN(3)],
  pack: 0.93,
};

const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: { bins: [], feed: [PILE.inlet.x, DECK, PILE.inlet.z], capacity: Infinity, flow: 2.0, pack: 0.93, pile: PILE },
  feeder: { lanes: 1, laneSpacing: 0, bps: 12 },
  shooter: SHOOTER,
  retractToShoot: true,
  climb: 0,
  climbTime: 1,
};

/** One singulator belt conveyor from a to b (robot x/z) at height y: pulleys, a rubber-coated belt and a lattice rail. */
function conveyor(m: RobotModel, parent: THREE.Object3D, a: [number, number], b: [number, number], y: number, side: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const g = new THREE.Group();
  g.position.set(a[0], y, a[1]);
  g.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  parent.add(g);
  const rP = IN(0.95);
  const black = M.plastic(0x1b1c1f, 0.85);
  for (const x of [0, len]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(rP, rP, IN(1.3), 20), M.plastic(0x2a2d31, 0.6));
    p.rotation.x = Math.PI / 2;
    p.position.x = x;
    g.add(p);
  }
  for (const dy of [rP, -rP]) {
    const run = new THREE.Mesh(new THREE.BoxGeometry(len, IN(0.18), IN(1.2)), black);
    run.position.set(len / 2, dy, 0);
    g.add(run);
  }
  const rail = voronoiPlate([[-IN(0.6), -IN(0.9)], [len + IN(0.6), -IN(0.9)], [len + IN(0.6), IN(0.9)], [-IN(0.6), IN(0.9)]], M.anodized(SILVER), 7, IN(0.19), 6);
  rail.position.z = side * IN(1.0);
  g.add(rail);
  const spin = new THREE.Group();
  g.add(spin);
  m.addRoller('feeder', spin);
}

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: SILVER, cross: [IN(3)], pan: 0xb9bec4 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2056', numbers: ['front', 'left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x2a2d31, housing: 0x1c1f23 });
  electronics(m, { deck, battery: [-IN(2), HW - IN(5), Math.PI / 2], batteryFlat: true, pdh: [IN(4), -IN(8)], rio: [IN(4), IN(2)], radio: [-IN(6), IN(9)], wire: 0xe03030 });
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
  const yawG = turretShooterModel(m, SHOOTER, {
    ringR: RING_R,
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
  // The net is cut round everything the turret sweeps above it (any yaw, any hood angle) + 3/4".
  netTop(R, -HL + IN(7), HL + IN(0.5), -HW + IN(0.3), HW - IN(0.3), IN(21.3), IN(1.6), 0.04, m, undefined, { x: SHOOTER.turret.x, z: SHOOTER.turret.z, r: turretSweep(m, yawG, IN(21.3) - IN(1.6)) + IN(0.75) });
  for (const z of [HW - IN(0.2), -HW + IN(0.2)]) netWall(R, -HL + IN(7), HL - IN(1), IN(18), IN(21.3), z, 0.04);
  boxEdges(R, -HL + IN(0.3), HL - IN(0.6), IN(9), IN(18), -HW + IN(0.2), HW - IN(0.2), SILVER, IN(0.5), true);
  // Active roller floor: 1-1/2" polycarbonate rollers in silicone (binder), across the hopper, driving FUEL back.
  rollerFloor(m, R, [HL - IN(1.6), DECK], [-HL + IN(1.6), DECK], W - IN(3), 14, 0x3a3f45, FLOOR_R);
  // Singulator: upper and lower belt conveyors pinching the FUEL, from the back-left corner toward the turret.
  conveyor(m, R, SING_A, SING_B, BALL_Y - IN(3.0), 1);
  conveyor(m, R, SING_A, SING_B, BALL_Y + IN(3.0), -1);
  // Assumed clear guard over the singulator's last stretch (see singulatorBlocks).
  {
    const [z0, z1] = [SING_CUTS[0], SING_CUTS[SING_CUTS.length - 1]];
    const g = new THREE.Group();
    const len = Math.hypot(singFront(z1) - singFront(z0), z1 - z0);
    wallXY(g, 0, len, BALL_Y + IN(3.4), NET_Y - IN(0.3), 0, clear);
    g.rotation.y = Math.atan2(-(z1 - z0), singFront(z1) - singFront(z0));
    g.position.set(singFront(z0), 0, z0);
    R.add(g);
  }
  // Quarter pipe (clear) turning the stream up under the turret, its vertical kicker roller, and the dual 2"
  // stealth-wheel shooter feed (blue) under the bearing.
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(IN(4.2), IN(4.2), IN(6.4), 20, 1, true, 0, Math.PI / 2), tint(0xdfe9f2, 0.3));
  pipe.material.side = THREE.DoubleSide;
  pipe.rotation.set(0, Math.atan2(TURRET.z - SING_B[1], TURRET.x - SING_B[0]), Math.PI / 2);
  pipe.position.set((SING_B[0] + TURRET.x) / 2, BALL_Y + IN(2.2), (SING_B[1] + TURRET.z) / 2);
  R.add(pipe);
  const vk = roller(IN(1), IN(5), 0x1b1c1f);
  vk.rotation.x = Math.PI / 2;
  vk.position.set(SING_B[0] - IN(1.6), BALL_Y + IN(1), SING_B[1] + IN(2.4));
  R.add(vk);
  m.addRoller('feeder', vk);
  for (const dx of [-IN(2.2), IN(2.2)]) {
    const w = roller(IN(1), IN(1.4), 0x2b6fd6);
    w.rotation.y = Math.PI / 2;
    w.position.set(TURRET.x + dx, BALL_Y + IN(5), TURRET.z);
    R.add(w);
    m.addRoller('feeder', w);
  }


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
    'HighTide’s rack-and-pinion compression intake carries the hopper’s white front wall out and back; a roller floor drives loose FUEL to a two-belt singulator in the back corner, which turns it up a quarter pipe through the bearing of a ±185° turret set back and to the right, with a separately driven, continuously variable hood. Hopper division champion.',
  inspiredBy: modeledOn('2056', 'Desperate Measures'),
  mechanisms: [
    { name: 'MK5n swerve', description: '25.5" x 29.5", R1' },
    { name: 'HighTide intake', description: '4414’s rack-and-pinion compression intake · scoop on the bumper' },
    { name: 'Roller-floor hopper', description: 'Net top · loose FUEL, holds what fits' },
    { name: 'Belt singulator', description: 'Two pinch belts → quarter pipe → up through the turret' },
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
