import { DEG, IN, LB } from '../../../util/units';
import { lerp } from '../../../util/math';
import { GlbModel } from '../../../robot/glb';
import { swerveConfig } from '../../../robot/kit';
import { RobotModel } from '../../../robot/RobotModel';
import type { IntakeSpec } from '../../../robot/mech/intake';
import type { PileBar, PileSpec } from '../../../robot/mech/pile';
import type { P2 } from '../../../robot/parts';
import type { Alliance } from '../../types';
import { FUEL_R } from '../constants';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
import { def2026, modeledOn } from './common';
import glbUrl from './overload254.glb?url';

/*
 * Team 254 The Cheesy Poofs, 2026 "Overload" (Curie champion). The model is the owner's overload254.glb;
 * behavior also comes from team254.com/frc/2026, the reveal thread (CD #516252) and Behind the Bumpers.
 * Evidence and assumptions: docs/ROBOT_REFERENCES.md.
 *   25" x 28.5" MK5n swerve · full-width rack-and-pinion intake that carries the hopper's front: two
 *   rollers over a kicker that swings over the bumper · belt floor LINKED to the intake: it pivots up as
 *   the intake comes in and rolls the last FUEL into the shooter ("trash compacting") · clear ramp with
 *   three feeder rollers · full-width shooter roller across the back with an articulating two-roller hood.
 *   No turret: the robot turns and dumps out the back. No climber.
 *
 * Every number below is read off the model's own nodes and triangles, in meters, robot frame
 * (x forward, y up, z right).
 */
export const OVERLOAD_MODEL = new GlbModel(glbUrl);

const HEIGHT = 0.5352;

// ---- Intake: everything here rides on the slide (stowed positions) ------------------------------
const SLIDE: P2 = [0.27868, -0.01998];
const ROLLER: P2 = [0.2801, 0.2003];
const ROLLER_R = 0.0395;
const ROLLER_HALF = 0.3289;
const UPPER_ROLLER: P2 = [0.2268, 0.2626];
const UPPER_ROLLER_R = 0.026;
/** Rod across the slide behind the front panel, above the upper roller. */
const CROSS_ROD: P2 = [0.2428, 0.308];
const CROSS_ROD_R = 0.008;
/** Inside face of the front panel. */
const FRONT = 0.3245;
/** Pitch radius of the 10-tooth 10DP pinions that drive the racks. */
const PINION_R = 0.0127;

/** Kicker: its axis, the two rods at its foot (its own frame), and its angle at 21 even steps from in to out. */
const KICKER: P2 = [0.1049, 0.1978];
const KICKER_RODS: P2[] = [
  [0.0192, -0.103],
  [0.0456, -0.1294],
];
const KICKER_ROD_R = 0.0065;
const KICKER_DEG = [54.6, 55.2, 55.8, 56.4, 57.0, 57.6, 58.1, 58.7, 59.3, 59.9, 60.5, 61.1, 59.0, 53.1, 47.4, 38.9, 30.8, 23.2, 15.9, 7.9, 0.0];
function kickerAngle(u: number) {
  const f = Math.min(1, Math.max(0, u)) * (KICKER_DEG.length - 1);
  const k = Math.min(KICKER_DEG.length - 2, Math.floor(f));
  return lerp(KICKER_DEG[k], KICKER_DEG[k + 1], f - k) * DEG;
}

/** A point given on a part that turns by `a` about `pivot` (side view). */
const turned = ([px, py]: P2, [x, y]: P2, a: number): P2 => [px + x * Math.cos(a) - y * Math.sin(a), py + x * Math.sin(a) + y * Math.cos(a)];
const slid = ([x, y]: P2, u: number): P2 => [x + SLIDE[0] * u, y + SLIDE[1] * u];

const intake: IntakeSpec = {
  side: 1,
  motion: { kind: 'slide', roller: ROLLER, dir: Math.atan2(SLIDE[1], SLIDE[0]), travel: Math.hypot(...SLIDE) },
  width: 2 * ROLLER_HALF,
  rollerR: ROLLER_R,
  deployTime: 0.35,
  // Held where the slides stop until the driver brings them in with V / L3 (owner), or while shooting.
  stayOut: true,
  speed: 4.2,
  entry: [],
  // Under the main roller, scooped up by the kicker, between the bumper and the upper roller, then through the
  // gap between that roller and the front of the belt floor.
  route: [
    [0.5588, 0.066],
    [0.51, 0.076],
    [0.482, 0.102],
    [0.4445, 0.15],
    [0.4225, 0.186],
    [0.402, 0.216],
    [0.375, 0.28],
    [0.34, 0.305],
  ],
  bars: (u) => KICKER_RODS.map((rod) => ({ at: turned(slid(KICKER, u), rod, kickerAngle(u)), r: KICKER_ROD_R, half: ROLLER_HALF - KICKER_ROD_R })),
  // The foot of the front panel.
  front: 0.053,
};

// ---- Belt floor: pivots at the shooter end, linked to the intake --------------------------------
const FLOOR: P2 = [-0.0965, 0.1054];
/** Belt pulleys (floor frame, floor down) and their radius over the belt. */
const FLOOR_BACK: P2 = [-0.0057, 0.0096];
const FLOOR_FRONT: P2 = [0.4105, 0.0831];
const FLOOR_R = 0.0205;
const FLOOR_LIFT = 24 * DEG;
const floorAngle = (u: number) => FLOOR_LIFT * (1 - u);

// ---- Feeder and shooter -------------------------------------------------------------------------
const FEEDERS: P2[] = [
  [-0.0724, 0.2807],
  [-0.0584, 0.3429],
  [-0.0493, 0.3906],
];
const FEEDER_R = 0.0175;
const DRUM: P2 = [-0.221, 0.4788];
const DRUM_R = 0.0405;
/** Hood rollers from the drum axis with the hood down; FUEL leaves at the upper one, square to it. */
const HOOD_UPPER: P2 = [0.1918, 0.0229];
const HOOD_LOWER: P2 = [0.1943, -0.0368];
const HOOD_ROLLER_R = 0.026;
const HOOD_TRAVEL = 48.5 * DEG;
const HOOD_MAX = Math.PI / 2 - Math.atan2(HOOD_UPPER[1], HOOD_UPPER[0]);
const HOOD_MIN = HOOD_MAX - HOOD_TRAVEL;
/** Hood sector gear to its pinions on the top feeder shaft. */
const HOOD_GEAR = 14.2;

let hoodTops: ((f: number) => number) | null = null;
/** Highest point of the model's hood at a launch angle: raised for a flatter shot, the robot is taller. */
function hoodTop(angle: number) {
  hoodTops ??= OVERLOAD_MODEL.instance().topOf('hood', (hood, f) => (hood.rotation.z = (1 - f) * HOOD_TRAVEL));
  return hoodTops((angle - HOOD_MIN) / (HOOD_MAX - HOOD_MIN));
}

/** Rods across the hopper behind the hood; FUEL squeezes under the lower one when the floor is up. */
const RODS: P2[] = [
  [-0.012, 0.355],
  [0.0145, 0.434],
];
const ROD_R = 0.005;

/** The belts' upper side at a floor angle: a point on it, and its slope. */
function belts(values: Record<string, number>) {
  const a = floorAngle(values.intake0 ?? 0);
  const [x, y] = turned(FLOOR, FLOOR_BACK, a);
  const slope = a + Math.atan2(FLOOR_FRONT[1] - FLOOR_BACK[1], FLOOR_FRONT[0] - FLOOR_BACK[0]);
  return { x: x - Math.sin(slope) * FLOOR_R, y: y + Math.cos(slope) * FLOOR_R, slope };
}

/** A roller or rod over the belts: how far along them it is, and its center's height over them. */
function over([x, y]: P2, b: ReturnType<typeof belts>): [along: number, height: number] {
  const [dx, dy] = [x - b.x, y - b.y];
  return [dx * Math.cos(b.slope) + dy * Math.sin(b.slope), dy * Math.cos(b.slope) - dx * Math.sin(b.slope)];
}

/** What narrows FUEL's way along the belts to the ramp, in the order it gets there. */
const PINCHES: [P2, number][] = [
  [RODS[0], ROD_R],
  [FEEDERS[0], FEEDER_R],
];

/** Where FUEL lying on the belts first touches one of those: there the belts pull it in. */
function inletX(values: Record<string, number>) {
  const b = belts(values);
  const touch = PINCHES.map(([p, r]) => {
    const [s, h] = over(p, b);
    const reach = r + FUEL_R;
    return s + Math.sqrt(Math.max(0, reach * reach - (h - FUEL_R) ** 2));
  });
  return b.x + Math.max(...touch) * Math.cos(b.slope) - FUEL_R * Math.sin(b.slope);
}

/** FUEL's way from the belts to the drum: squeezed under the rod and the bottom feeder roller, then up the clear ramp. */
function feedIn(values: Record<string, number>): P2[] {
  const b = belts(values);
  const under = PINCHES.map(([p, r]): P2 => {
    const [s, h] = over(p, b);
    // Midway through the gap, or lying on the belts where the gap is wider than the FUEL.
    const y = Math.min(FUEL_R, (h - r) / 2);
    return [b.x + s * Math.cos(b.slope) - y * Math.sin(b.slope), b.y + s * Math.sin(b.slope) + y * Math.cos(b.slope)];
  });
  return [
    ...under,
    [-0.1335, 0.2215],
    [-0.151, 0.2476],
    [-0.1564, 0.2807],
    [-0.157, 0.3429],
    [-0.157, 0.382],
  ];
}

const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: DRUM,
  drumR: DRUM_R,
  feedIn,
  wrapFrom: Math.PI + 56.5 * DEG,
  // Half of what the drum and hood rollers squeeze off the FUEL's diameter.
  squeeze: (DRUM_R + 2 * FUEL_R + HOOD_ROLLER_R - Math.hypot(...HOOD_UPPER)) / 2,
  hood: { min: HOOD_MIN, max: HOOD_MAX, rate: 3.5, stow: HOOD_MAX },
  // Assumed distance map: 66° at 1.2 m from the HUB down to 46° at 5.5 m.
  hoodMap: (d) => 1.15 - ((d - 1.2) * (1.15 - 0.8)) / (5.5 - 1.2),
  hoodTop,
  maxSpeed: 11.5,
  spinUp: 0.5,
  range: 6.2,
};

const PILE: PileSpec = {
  back: -0.013 - FUEL_R,
  front: FRONT,
  frontRide: { key: 'intake0', dx: SLIDE[0] },
  halfW: ROLLER_HALF,
  deck: 0.12,
  // Open top (the model has no net): FUEL stays level with the walls, under the TRENCH.
  top: HEIGHT - 0.002,
  // The floor FUEL lies on: the belts, then the intake's upper roller and cross rod ahead of them.
  profile: (values) => {
    const u = values.intake0 ?? 0;
    const a = floorAngle(u);
    const roller = (p: P2, r: number): PileBar => [...slid(p, u), ...slid(p, u), r];
    return [[...turned(FLOOR, FLOOR_BACK, a), ...turned(FLOOR, FLOOR_FRONT, a), FLOOR_R], roller(UPPER_ROLLER, UPPER_ROLLER_R), roller(CROSS_ROD, CROSS_ROD_R)];
  },
  rods: [
    ...FEEDERS.map(([x, y]) => ({ x, y, r: FEEDER_R })),
    ...[HOOD_LOWER, HOOD_UPPER].map(([x, y]) => ({ x: DRUM[0] + x, y: DRUM[1] + y, r: HOOD_ROLLER_R })),
    ...RODS.map(([x, y]) => ({ x, y, r: ROD_R })),
  ],
  conveyor: { x0: -1, x1: 1, speed: -2.5 },
  ramps: [],
  columns: [],
  inlet: { x: 0.01, xAt: inletX, z: 0, r: 0, halfW: ROLLER_HALF },
  spawn: [0.08, 0.38, 0],
  // The 8 preloaded FUEL lie on the raised floor in two rows of four.
  rows: [0.075, 0.195].flatMap((x) => [-0.225, -0.075, 0.075, 0.225].map((z): [number, number, number] => [x, 0.355 + (x - 0.075) * 0.7, z])),
  pack: 0.93,
};

const mech: RebuiltMech = {
  intakes: [intake],
  hopper: {
    bins: [],
    feed: [0, 0.23, 0],
    // No set capacity (owner): the hopper holds what physically fits.
    capacity: Infinity,
    flow: 0,
    pile: PILE,
  },
  feeder: { lanes: 4, laneSpacing: 0.1511, bps: 26, stageBack: 'drum' },
  shooter: SHOOTER,
  // Shooting pulls the intake in, which lifts the floor.
  retractToShoot: 'jog',
  intakeFeeds: true,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const g = OVERLOAD_MODEL.instance();
  m.root.add(g.root);
  m.registerBumperMaterial(g.ownMaterial('bumper'));
  for (const name of ['smoked_panel', 'clear_ramp']) for (const panel of g.meshes(name)) panel.userData.noShadow = true;
  for (const corner of ['front_left', 'front_right', 'back_left', 'back_right']) m.modules.push({ pivot: g.node(`swerve_${corner}`), wheel: g.node(`wheel_${corner}`) });

  // Joints. The file is saved with the intake out, so every one of them is set here first.
  const [slide, kicker, floor, hood, hoodGears] = ['intake_slide', 'kicker', 'hopper_floor', 'hood', 'hood_gears'].map((n) => g.node(n));
  const drive = ['slide_pinion_left', 'slide_pinion_right', 'deploy_shaft'].map((n) => g.node(n));
  const joints: Record<string, (v: number) => void> = {
    intake0: (u) => {
      slide.position.set(SLIDE[0] * u, SLIDE[1] * u, 0);
      kicker.rotation.z = kickerAngle(u);
      floor.rotation.z = floorAngle(u);
      for (const p of drive) p.rotation.z = (-Math.hypot(...SLIDE) * u) / PINION_R;
    },
    // The driver gives the fraction of the hood's range; the node is down (0) at the steepest shot.
    hood: (f) => {
      hood.rotation.z = (1 - f) * HOOD_TRAVEL;
      hoodGears.rotation.z = -(1 - f) * HOOD_TRAVEL * HOOD_GEAR;
    },
  };
  for (const [name, set] of Object.entries(joints)) {
    m.addDriver(name, set);
    set(name === 'hood' ? 1 : 0);
  }

  // Rollers, relative to each group's base speed (mechanisms.ts).
  m.addRoller('intake', g.node('intake_roller'), { ratio: -1.5 });
  m.addRoller('intake', g.node('intake_upper_roller'), { ratio: -2.3 });
  for (const n of ['top', 'middle', 'bottom']) m.addRoller('feeder', g.node(`feeder_roller_${n}`), { ratio: -1.7 });
  m.addRoller('flywheel', g.node('shooter_roller'), { ratio: 0.82 });
  m.addRoller('flywheel', g.node('flywheel'), { ratio: 0.82 * 3.71 });
  // (This group's base speed is already negative.)
  for (const n of ['upper', 'lower']) m.addRoller('hoodRoller', g.node(`hood_roller_${n}`), { ratio: 1.28 });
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
    'A full-width intake slides out with the front of the hopper. The belt floor is linked to it: to shoot, the intake comes in, the floor tips up and rolls every last FUEL into a shooter as wide as the robot, four at a time out the back. No turret, so the robot turns to aim. Curie champion.',
  inspiredBy: modeledOn('254', 'Overload'),
  mechanisms: [
    { name: 'Swerve (MK5n)', description: '25" x 28.5" frame' },
    { name: 'Extending hopper intake', description: 'Two rollers on a rack-driven hopper front · kicker swings over the bumper' },
    { name: 'Lifting belt floor', description: 'Linked to the intake: tips up 24° as it comes in' },
    { name: '4-wide drum shooter', description: 'Shoots out the back · three feeder rollers · two-roller hood, 35-83°' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 10, endgame: 1, defense: 7 },
  drivetrain: swerveConfig(IN * 25, IN * 28.5, {
    driveRatio: 7.03,
    wheelRadius: 0.0508,
    modules: [
      { x: 0.2591, y: 0.3035 },
      { x: 0.2591, y: -0.3035 },
      { x: -0.2591, y: 0.3035 },
      { x: -0.2591, y: -0.3035 },
    ],
  }),
  frameLength: IN * 25,
  frameWidth: IN * 28.5,
  bumperThickness: 0.068,
  bumperFront: 0.0615,
  bumperBottom: 0.041,
  bumperTop: 0.1453,
  height: HEIGHT,
  mass: 124 * LB + 15 * LB,
  colors: { primary: 0x1f5fd6, accent: 0x15171a, frame: 0x15171a },
  preload: () => OVERLOAD_MODEL.load(),
  buildModel,
  mech,
});
