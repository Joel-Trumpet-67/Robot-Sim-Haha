import * as THREE from 'three';
import { DEG, LB } from '../../../util/units';
import { clamp } from '../../../util/math';
import { GlbModel } from '../../../robot/glb';
import { swerveConfig } from '../../../robot/kit';
import { RobotModel } from '../../../robot/RobotModel';
import type { BowlHopperSpec } from '../../../robot/mech/bowlHopper';
import type { DropRoller, IntakeSpec } from '../../../robot/mech/intake';
import { BallSurface } from '../../../robot/mech/surface';
import type { P2 } from '../../../robot/parts';
import type { Alliance } from '../../types';
import { FUEL_R } from '../constants';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import { def2026, IN, modeledOn } from './common';
import glbUrl from './ripcurrent4414.glb?url';

/*
 * Team 4414 HighTide, 2026 "RIPCURRENT" (Championship winner). The model is the owner's
 * ripcurrent4414.glb; numbers and behavior also come from the team's technical binder
 * (2026.team4414.com). Evidence and assumptions: docs/ROBOT_REFERENCES.md.
 *   25" x 32" swerve (WCP X2-based), chamfered rear corners, structural bumpers that double as hopper
 *   walls · intake on an EXTENDING HOPPER front driven by racks · bottom roller that drops through
 *   gaps in the bumper at the start of the match and latches · DYE ROTOR in a round bowl: turning
 *   forward its scoop lifts FUEL up the middle, turning slowly back it agitates · single-stream
 *   TURRET with a 3" flywheel, squeeze hood and hood roller. No climber (none documented).
 *
 * Every number below is read off the model's own nodes and triangles, in meters, robot frame
 * (x forward, y up, z right).
 */
export const RIPCURRENT_MODEL = new GlbModel(glbUrl);

/** Travel of the hopper front with the intake on it, and the main roller on it (stowed). */
const SLIDE: P2 = [0.30092, -0.05724];
const ROLLER: P2 = [0.26116, 0.2165];
const ROLLER_R = 0.0381;
const ROLLER_HALF = 0.3924;
/** Pitch radius of the 10-tooth 10DP pinions that drive the racks. */
const PINION_R = 0.0127;

const DROP: DropRoller = {
  pivot: [0.33528, 0.15138],
  roller: [0.0762, -0.10795],
  rollerR: 0.019,
  width: 2 * 0.3277,
  stow: 130 * DEG,
  time: 0.18,
  // Below 45° the arm is out of the slide's way.
  clear: 0.65,
};

const intake: IntakeSpec = {
  side: 1,
  motion: { kind: 'slide', roller: ROLLER, dir: Math.atan2(SLIDE[1], SLIDE[0]), travel: Math.hypot(...SLIDE) },
  width: 2 * ROLLER_HALF,
  rollerR: ROLLER_R,
  deployTime: 0.28,
  // Held where the slides stop until the driver brings them in with V / L3 (owner).
  stayOut: true,
  speed: 4.2,
  // Under the main roller, up between it and the bottom roller, over the bumper into the bowl.
  entry: [],
  route: [
    [0.562, 0.068],
    [0.515, 0.071],
    [0.479, 0.0955],
    [0.4555, 0.158],
    [0.445, 0.225],
    [0.38, 0.245],
    [0.33, 0.243],
  ],
  drop: DROP,
  // The stowed roller would block the front of the bowl, so with FUEL aboard the front stays partly
  // out, and further out as the hopper fills.
  rest: (stored) => (stored ? clamp((stored - 40) / 40, 0.35, 1) : 0),
  bars: () => [{ at: [DROP.pivot[0] + DROP.roller[0], DROP.pivot[1] + DROP.roller[1]], r: DROP.rollerR, half: DROP.width / 2, drop: true }],
};

/** Inside faces of the hopper: rear panel, side panels, 45° rear corners. */
const REAR = 0.3467;
const SIDE = 0.4356;
const CORNER = 0.4716;
const HEIGHT = 0.5625;

let surfaces: ReturnType<BowlHopperSpec['surfaces']> | null = null;
/** Where FUEL rests in the hopper, measured on the model itself (with the bottom roller down). */
function hopperSurfaces() {
  if (surfaces) return surfaces;
  const g = RIPCURRENT_MODEL.instance();
  g.node('swing_arm').rotation.z = 0;
  const inside = (x: number, z: number) => x > -REAR + 0.01 && Math.abs(z) < SIDE - 0.01 && (Math.abs(z) - x) * Math.SQRT1_2 < CORNER - 0.01;
  const shared = { root: g.root, x: [-0.36, 0.64] as [number, number], z: [-0.45, 0.45] as [number, number], inside, r: FUEL_R };
  return (surfaces = {
    // Beyond the bumper FUEL sits on the two intake rollers.
    floor: new BallSurface({ ...shared, side: 'floor', parts: ['chassis', 'bumpers', 'swing_arm', 'slide_pinion_left', 'slide_pinion_right'].map((n) => g.node(n)), y: [0, 0.3], base: 0.15 }),
    ceiling: new BallSurface({ ...shared, side: 'ceiling', parts: [g.node('chassis')], y: [0.44, 0.7], base: 1 }),
  });
}

const hopper: BowlHopperSpec = {
  bowl: { axis: [0, 0], r: 0.2405, y: 0.164, free: [50 * DEG, 300 * DEG], hookTop: 0.175, column: 0.155 },
  walls: [
    { n: [0, 1], d: 0.4056, slides: true, from: -0.06 },
    { n: [0, -1], d: 0.4056, slides: true, from: -0.06 },
    { n: [0, 1], d: SIDE },
    { n: [0, -1], d: SIDE },
    { n: [-Math.SQRT1_2, Math.SQRT1_2], d: CORNER },
    { n: [-Math.SQRT1_2, -Math.SQRT1_2], d: CORNER },
    { n: [-1, 0], d: REAR },
    { n: [1, 0], d: 0.3145, slides: true },
  ],
  bars: [
    [...ROLLER, ROLLER_R],
    [0.2945, 0.328, 0.022],
  ],
  travel: SLIDE,
  front: 'intake0',
  surfaces: hopperSurfaces,
  lid: HEIGHT - 0.0101,
  capacity: 85,
  pack: 0.95,
};

/** Hood travel (launch angle); at the steepest it lies level with the robot's top. */
const HOOD = { min: 40 * DEG, max: 90 * DEG };
let hoodTops: number[] | null = null;
/** Highest point of the model's hood at a launch angle: raised for a flatter shot, the robot is taller. */
function hoodTop(angle: number) {
  if (!hoodTops) {
    const g = RIPCURRENT_MODEL.instance();
    const hood = g.node('hood');
    const at = new THREE.Vector3();
    hoodTops = [];
    for (let k = 0; k <= 10; k++) {
      hood.rotation.z = -(1 - k / 10) * (HOOD.max - HOOD.min);
      g.root.updateMatrixWorld(true);
      let top = 0;
      hood.traverse((o) => {
        const pos = (o as THREE.Mesh).geometry?.getAttribute('position');
        for (let i = 0; i < (pos?.count ?? 0); i++) top = Math.max(top, at.fromBufferAttribute(pos!, i).applyMatrix4(o.matrixWorld).y);
      });
      hoodTops.push(top);
    }
  }
  const f = clamp((angle - HOOD.min) / (HOOD.max - HOOD.min), 0, 1) * 10;
  const k = Math.min(9, Math.floor(f));
  return hoodTops[k] + (hoodTops[k + 1] - hoodTops[k]) * (f - k);
}

const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: 0, z: 0, home: 0, min: -Math.PI, max: Math.PI, rate: 7 },
  wheel: [0.0696, 0.49708],
  wheelR: 0.0381,
  squeeze: 0.0118,
  feedIn: [],
  columnTop: 0,
  rotorFeed: {
    // Around the feed wheels, under the cross roller, then up over the ramp rollers.
    scoop: [
      [0.1546, 0.164, 0.1842],
      [0.1611, 0.165, 0.1609],
      [0.176, 0.165, 0.1373],
      [0.1865, 0.165, 0.112],
      [0.1901, 0.165, 0.0848],
      [0.1865, 0.165, 0.0577],
      [0.176, 0.165, 0.0323],
      [0.1593, 0.166, 0.0106],
      [0.1376, 0.168, -0.0061],
      [0.1129, 0.17, -0.019],
      [0.0851, 0.17, -0.0227],
      [0.0573, 0.172, -0.0215],
      [0.0337, 0.18, -0.0225],
      [0.0187, 0.2, -0.02],
      [0.0125, 0.22, -0.0175],
      [0.0075, 0.24, -0.015],
      [0.0025, 0.26, -0.0125],
      [0, 0.28, -0.0113],
      [-0.0025, 0.3, -0.0075],
    ],
    neck: [
      [-0.008, 0.3226],
      [-0.0104, 0.37],
    ],
  },
  hood: { ...HOOD, rate: 4, stow: HOOD.max },
  hoodTop,
  maxSpeed: 12.5,
  spinUp: 0.45,
  range: 7.2,
};

const mech: RebuiltMech = {
  intakes: [intake],
  hopper,
  feeder: { lanes: 1, laneSpacing: 0, bps: 14, stage: 3, stageBack: 0.2 },
  shooter: SHOOTER,
  rotor: { idle: -1.1, feed: 9.5, accel: 60, open: 0.3 },
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const g = RIPCURRENT_MODEL.instance();
  m.root.add(g.root);
  m.registerBumperMaterial(g.ownMaterial('bumper'));
  for (const panel of g.meshes('smoked_panel')) panel.userData.noShadow = true;
  for (const corner of ['front_left', 'front_right', 'back_left', 'back_right']) m.modules.push({ pivot: g.node(`swerve_${corner}`), wheel: g.node(`wheel_${corner}`) });

  // Joints. The file is saved in a display pose, so every one of them is set here first.
  const [slide, arm, rotor, turret, hood] = ['intake_slide', 'swing_arm', 'dye_rotor', 'turret', 'hood'].map((n) => g.node(n));
  const pinions = [g.node('slide_pinion_left'), g.node('slide_pinion_right')];
  const joints: Record<string, (v: number) => void> = {
    intake0: (u) => {
      slide.position.set(SLIDE[0] * u, SLIDE[1] * u, 0);
      for (const p of pinions) p.rotation.z = (-Math.hypot(...SLIDE) * u) / PINION_R;
    },
    drop0: (v) => (arm.rotation.z = DROP.stow * (1 - v)),
    rotor: (a) => (rotor.rotation.y = -a),
    turret: (a) => (turret.rotation.y = a),
    // The driver gives the fraction of the hood's range; the node is flat (0) at the steepest shot.
    hood: (f) => (hood.rotation.z = -(1 - f) * (HOOD.max - HOOD.min)),
  };
  for (const [name, set] of Object.entries(joints)) {
    m.addDriver(name, set);
    set(name === 'hood' ? 1 : 0);
  }

  // Rollers, at the binder's gear ratios relative to each group's base speed (mechanisms.ts).
  m.addRoller('intake', g.node('intake_roller'), { ratio: -2.1 });
  m.addRoller('intake', g.node('low_roller'), { ratio: 6 });
  m.addRoller('feeder', g.node('feed_wheels'), { axis: 'y', ratio: 2.4 });
  m.addRoller('feeder', g.node('cross_roller'), { ratio: -4 });
  m.addRoller('flywheel', g.node('flywheel'), { ratio: -1.17 });
  m.addRoller('flywheel', g.node('feeder_roller'), { ratio: -1.02 });
  m.addRoller('hoodRoller', g.node('hood_roller'), { ratio: -1.75 });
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
  archetype: 'Single-stream turret with dye rotor',
  summary:
    'The front of the hopper slides out with the intake to make room for 85 FUEL, and stays out until the driver brings it in. In the bowl a dye rotor turns slowly backward to keep the pile loose, then forward to scoop FUEL up the middle into a turret that shoots a single fast stream on the move. Championship winner.',
  inspiredBy: modeledOn('4414', 'RIPCURRENT'),
  mechanisms: [
    { name: 'Swerve (WCP X2-based)', description: '25" x 32", chamfered rear corners, structural bumpers' },
    { name: 'Extending hopper intake', description: '3" roller on a rack-driven hopper front; bottom roller drops and latches at the start' },
    { name: 'Dye rotor', description: 'Agitates in reverse, scoops FUEL up the center going forward · 85 capacity' },
    { name: 'Turret shooter', description: 'Single stream, 3" flywheel, squeeze hood with roller' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 10, endgame: 1, defense: 6 },
  drivetrain: swerveConfig(IN(25), IN(32), {
    driveRatio: 7.67,
    wheelRadius: 0.0508,
    modules: [
      { x: 0.25298, y: 0.34214 },
      { x: 0.25298, y: -0.34214 },
      { x: -0.22225, y: 0.31039 },
      { x: -0.22225, y: -0.31039 },
    ],
  }),
  frameLength: IN(25),
  frameWidth: IN(32),
  bumperThickness: 0.0894,
  bumperFront: 0.0696,
  bumperBottom: 0.0409,
  bumperTop: 0.156,
  height: HEIGHT,
  mass: 125 * LB + 15 * LB,
  colors: { primary: 0x1a9296, accent: 0x5b5f65, frame: 0x33363a },
  preload: () => RIPCURRENT_MODEL.load(),
  buildModel,
  mech,
});
