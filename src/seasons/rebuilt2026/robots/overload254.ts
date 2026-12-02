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
  carbon,
  def2026,
  drumShooterModel,
  IN,
  modeledOn,
  netTop,
  rail,
  TRENCH_FIT,
  trussPlate,
  wallXY,
  wallZY,
} from './common';
import { FRONT_X, hightideIntake, insideRacks, MM, rideBin, ROLLER_TOP, standardFit } from './hightideIntake';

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

// HighTide (4414) intake, fitted to this robot (owner's choice of intake for the roster; see
// hightideIntake.ts and docs/ROBOT_REFERENCES.md). Assumed fit: the drum shooter's side plates
// fill the back 290 mm, so a 220 mm stroke (4414: 306 mm) keeps the stowed racks ahead of them;
// stowed, the head rests over the bumper. Gearbox plates in 254 blue.
const INTAKE = hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { stroke: 220, look: { gearbox: BLUE } }));

// Telescoping "bumper hopper" (owner's description + photos): stowed, the walls close into a box
// barely longer than it is wide; the front section rides out on the intake slide, so deploying the
// intake stretches the hopper into a long box. Assumed dimensions (no drawings): walls 1.6" outside
// the frame on the bumpers, 20.8" tall; the riding section overlaps the fixed walls by 1.5".
const WALL_Z = HW + IN(1.6);
const WALL_TOP = IN(20.8);
const [SX, SY] = [-INTAKE.shift[0], INTAKE.shift[1]]; // stroke along x / rise when stowed (mm)
/** Riding front wall, drawing frame (mm, deployed). */
const RIDE_FRONT = FRONT_X;
const RIDE_BACK = FRONT_X - SX - 38;
/** Riding top: flush with the fixed walls when stowed (the slide rises as it retracts). */
const RIDE_TOP = WALL_TOP * 1000 - SY - 1;
/** Fixed walls end just behind the stowed riding front wall (robot frame, m). */
const FIXED_FRONT = MM(FRONT_X + INTAKE.dx - SX) - IN(0.5);

const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: {
    bins: insideRacks([
      {
        kind: 'box',
        x0: -HL + IN(8.2),
        x1: FIXED_FRONT - IN(0.2),
        z0: -HW - IN(1.5),
        z1: HW + IN(1.5),
        floor0: IN(4.6),
        floor1: IN(4.6),
        top: IN(26),
        // The floor's front lifts as the intake stows (lift = 1 − intake deploy).
        lift: { key: 'lift', at0: 0, at1: IN(5.5) },
      },
      // The riding front section (over the roller, inside the riding walls).
      rideBin(INTAKE, 0, RIDE_BACK + 25, ROLLER_TOP, RIDE_TOP - 10, WALL_Z - IN(0.5)),
    ], [INTAKE]),
    feed: [-HL + IN(8.4), IN(4.6), 0],
    // Team: 70+. With the HighTide racks along the lower sides, the modeled hopper holds 65 (61 + 4 staged).
    capacity: 65,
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

  // Shooter tower: black lattice side plates, 4.5" drum with a silver 3-spoke flywheel outboard,
  // articulating hood with two big top rollers; the hood arms and sector gear sit outboard of the
  // plates and swing out over the shooter end as the hood lowers for a shot.
  drumShooterModel(m, SHOOTER, {
    width: W - IN(2.2),
    plate: black,
    outline: [
      [HL - IN(0.5) - IN(8.5), IN(2.8)],
      [HL - IN(0.3), IN(2.8)],
      [HL - IN(0.3), IN(17.5)],
      [HL - IN(4), WALL_TOP],
      [HL - IN(9.5), WALL_TOP],
      [HL - IN(11.5), IN(9)],
    ],
    drum: 0x2a2c30,
    drumWheels: 8,
    hood: M.plastic(0x1b1d21, 0.4),
    hoodSpan: 1.2,
    hoodRollers: 2,
    hoodRollerR: IN(1),
    hoodRollerColor: 0x111214,
    hoodSector: { r: IN(8.4), mat: black },
    flywheel: { r: IN(3.6), color: 0xc3c8ce, side: 1, spokes: 3 },
    feeders: [{ at: [-IN(4.6), -IN(4.4)], r: IN(1), color: 0x2a2c30, wheels: 7, wheelColor: 0x2b2e33 }],
  });
  // Blue lattice top frame over the hopper end of the tower.
  for (const z of [HW - IN(0.6), -HW + IN(0.6)]) rail(R, new THREE.Vector3(-HL + IN(4), WALL_TOP + IN(0.45), z), new THREE.Vector3(-HL + IN(9.6), WALL_TOP + IN(0.45), z), BLUE, IN(0.9), IN(0.9));
  const topTruss = trussPlate(-HL + IN(4), -HL + IN(9.6), -HW + IN(1), HW - IN(1), M.anodized(BLUE), 5);
  topTruss.rotation.x = Math.PI / 2;
  topTruss.position.y = WALL_TOP + IN(0.45);
  R.add(topTruss);

  // Belt floor that pivots at the back and lifts at the front ('lift' driver).
  const floorG = new THREE.Group();
  floorG.position.set(-HL + IN(8.4), IN(4.6), 0);
  R.add(floorG);
  beltFloor(m, floorG, [0, 0], [L - IN(8.4), 0], W - IN(2.5), 5);
  m.addDriver('lift', (v) => (floorG.rotation.z = Math.atan2(IN(5.5) * v, L - IN(8.4))));

  // Fixed part of the bumper hopper: full-height smoked walls on the bumpers, black top edges,
  // carbon-fiber corner strips, net across the top only.
  const wallMat = smoked();
  const cf = carbon();
  const x0 = -HL + IN(9.2);
  const x1 = FIXED_FRONT;
  for (const z of [WALL_Z, -WALL_Z]) {
    wallXY(R, x0, x1, BUMPER_TOP, WALL_TOP, z, wallMat);
    rail(R, new THREE.Vector3(x0, WALL_TOP, z), new THREE.Vector3(x1, WALL_TOP, z), 0x101114, IN(0.6), IN(0.6));
    for (const x of [x0 + IN(0.6), x1 - IN(0.6)]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(IN(1.2), WALL_TOP - BUMPER_TOP, IN(0.12)), cf);
      strip.position.set(x, (WALL_TOP + BUMPER_TOP) / 2, z + Math.sign(z) * IN(0.08));
      R.add(strip);
    }
    // Blue truss along the lower front of each wall.
    const t = trussPlate(HL - IN(9), x1 - IN(1.2), BUMPER_TOP + IN(0.1), BUMPER_TOP + IN(2.4), M.anodized(BLUE), 4);
    t.position.z = z + Math.sign(z) * IN(0.1);
    R.add(t);
  }
  netTop(R, x0, x1, -WALL_Z, WALL_Z, WALL_TOP, IN(0.4), 0.04, m);

  // HighTide intake (racks, scoop, compression roller, rack drives); the hopper's front section
  // (front wall from the roller top up, side panels outboard of the fixed walls, net top) rides on it.
  const { slide } = INTAKE.build(m, 0);
  const rf = MM(RIDE_FRONT);
  const rb = MM(RIDE_BACK);
  const rt = MM(RIDE_TOP);
  const rz = WALL_Z + IN(0.3);
  const ry0 = BUMPER_TOP;
  wallZY(slide, -rz, rz, MM(ROLLER_TOP) + IN(0.4), rt, rf, wallMat);
  rail(slide, new THREE.Vector3(rf, rt, -rz), new THREE.Vector3(rf, rt, rz), 0x101114, IN(0.6), IN(0.6));
  for (const z of [rz, -rz]) {
    wallXY(slide, rb, rf, ry0, rt, z, wallMat);
    rail(slide, new THREE.Vector3(rb, rt, z), new THREE.Vector3(rf, rt, z), 0x101114, IN(0.6), IN(0.6));
    const strip = new THREE.Mesh(new THREE.BoxGeometry(IN(1.2), rt - ry0, IN(0.12)), cf);
    strip.position.set(rf - IN(0.6), (rt + ry0) / 2, z + Math.sign(z) * IN(0.08));
    slide.add(strip);
    const post = new THREE.Mesh(new THREE.BoxGeometry(IN(0.12), rt - MM(ROLLER_TOP), IN(1.2)), cf);
    post.position.set(rf + IN(0.08), (rt + MM(ROLLER_TOP)) / 2, z - Math.sign(z) * IN(0.6));
    slide.add(post);
  }
  netTop(slide, rb, rf, -rz, rz, rt - IN(0.05), IN(0.3), 0.04);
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
    'HighTide’s rack-and-pinion compression intake (the roller squeezes FUEL under itself, the dropped scoop lifts it over the bumper) fills a netted "bumper hopper" (65 modeled, team: 70+). The belt floor is linked to the intake: stowing it lifts the floor and compacts the last FUEL into a 4-wide drum that dumps ~25 a second. Curie champion.',
  inspiredBy: modeledOn('254', 'Overload'),
  mechanisms: [
    { name: 'MK5n swerve', description: 'Fast alignment, no shooting on the move' },
    { name: 'HighTide intake', description: '4414’s rack-and-pinion compression intake · 220 mm stroke' },
    { name: 'Bumper hopper', description: 'Smoked walls on the bumpers, net top · extends with the intake · 70+' },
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
