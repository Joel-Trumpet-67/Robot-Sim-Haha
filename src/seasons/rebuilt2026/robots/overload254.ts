import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import * as THREE from 'three';
import { smoked } from '../../../robot/graphics';
import { M, plate } from '../../../robot/parts';
import type { Alliance } from '../../types';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
import type { PileSpec } from '../../../robot/mech/pile';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  def2026,
  drumShooterModel,
  IN,
  modeledOn,
  roller,
  TRENCH_FIT,
  trussPlate,
  wallXY,
  wallZY,
} from './common';
import { GEAR_PLATE, HEAD_X0, HEAD_X1, hightideBlocks, ROLLER, ROLLER_R, hightideIntake, MM, ROLLER_TOP, STACK, standardFit, topY, toM } from './hightideIntake';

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

// Black polycarbonate side panels on the left and right, standing on the bumpers (owner; photos).
// Assumed (read off the photos, no drawing): 1/8" sheet, 1.6" outside the frame rail, from the
// bumper top to 20.8", from the back of the frame to 1.6" past the front rail.
const PANEL_Z = HW + IN(1.6);
const PANEL_TOP = IN(20.8);
const PANEL_X0 = -HL;
const PANEL_X1 = HL + IN(1.6);

// HighTide (4414) intake, fitted to this robot (owner's choice of intake for the roster; see
// hightideIntake.ts and docs/ROBOT_REFERENCES.md). Assumed fit: the drum shooter's side plates
// fill the back 290 mm, so a 220 mm stroke (4414: 306 mm) keeps the stowed racks ahead of them;
// stowed, the head rests over the bumper. Gearbox plates in 254 blue.
const INTAKE = hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { stroke: 220, look: { gearbox: BLUE } }));

// Black polycarbonate front panel above the outer (compression) roller, riding on the intake
// slide (owner). Across the front of the heads (flush against them), bottom edge level
// with the top of the roller. Assumed: 1/8" sheet, as wide as the heads' outer gearbox plates, top
// flush with the side panels when stowed (the slide rises as it retracts).
// Owner: no gap, the panel is mounted flat against the front edge of the black heads.
const FRONT_PANEL_X = HEAD_X1 + 3.18 / 2; // mm, drawing frame (deployed): 1/8" sheet touching the head front
const FRONT_PANEL_HALF = INTAKE.fit.rackZ + STACK + 1.5 + GEAR_PLATE + 2; // mm
const FRONT_PANEL_TOP = PANEL_TOP * 1000 - INTAKE.shift[1]; // mm, deployed

// Black polycarbonate side panels on the intake (owner), riding on the slide just outside the
// heads, from the front panel back past the front ends of the fixed side panels (1" overlap when
// deployed; stowed they slide inside them). Assumed: bottom edge along the top of the racks, dropping
// to the roller top along the heads to meet the front panel; top level with the front panel.
const INTAKE_SIDE_X0 = (PANEL_X1 - IN(1)) * 1000 - INTAKE.dx; // mm, drawing frame (deployed)
const INTAKE_SIDE_Z = FRONT_PANEL_HALF + 3.18 / 2; // mm

// Roller floor in the hopper (owner): rollers across the width, a little smaller than the intake
// roller (1" vs 1.125" radius, 570 mm vs 592 mm long), packed with very little space between them
// (2 mm), from the foot of the shooter ramp (below) forward to just behind the stowed intake roller. Assumed (no
// drawing): roller bottoms at 6.25", above the swerve motors (5.4") and the battery, which lies flat
// under the floor; the rollers over the intake's rack drives are shortened to clear their inboard
// Kraken X44s. They spin with the hopper ('floor' rollers).
const FLOOR_R = IN(1);
const FLOOR_GAP = 0.002;
const FLOOR_Y = IN(6.25) + FLOOR_R; // roller centers
const FLOOR_HALF = 0.285; // m, inside the racks' rack-drive plates (≈ 0.292)
/** Front limit: behind the stowed intake roller (and head), with 10 mm to spare. */
const FLOOR_X_MAX = MM(HEAD_X0 + INTAKE.dx + INTAKE.shift[0]) - 0.01 - FLOOR_R;
/** Rack drives (gearbox plates + X44s), robot x range (m): their rollers stop short of the X44s. */
const DRIVE_X: [number, number] = [MM(62 + 85.8 + INTAKE.dx) - 0.01, MM(176 + 85.8 + INTAKE.dx) + 0.01];
const FLOOR_HALF_SHORT = 0.205;

// Drum shooter at the back (owner: shoots away from the hopper). Confirmed (team254.com, reveal):
// 4-wide drum, articulating hood, no turret; photos: black lattice side plates, silver 3-spoke
// flywheel outboard. Owner: the flywheel reaches to just below the top of the side panels, a steep
// run of rollers carries FUEL up to it, and the hood changes the distance. Layout: FUEL rides the
// roller floor back, climbs a 70° ramp of the same rollers and meets the drum on its hopper side
// 20° below the axis; the drum carries it up under the hood and throws it out the back (firing
// plane u = −x). The hood pivots on the drum shaft: stowed (66°) it stays under the TRENCH limit
// and its lower end stays above FUEL coming up the ramp; it lowers to 46° for long shots, rising
// above the TRENCH limit while it does (hoodTop).
// Assumed (no drawing): drum 4.5" with its axis 3.6" from the back rail, flywheel 7.2" with its top
// 0.3" under the side panels; hood span 0.55 rad with two rollers; shooter 2.6" narrower than the
// frame (4 lanes fit, motors clear the side panels).
const BALL_R = IN(2.95);
const FLYWHEEL_R = IN(3.6);
const DRUM_R = IN(2.25);
const DRUM_X = -HL + IN(3.6);
const DRUM_Y = PANEL_TOP - IN(0.3) - FLYWHEEL_R;
const SHOOTER_W = W - IN(2.6);
/** Where FUEL meets the drum: 20° below the axis on the hopper side (firing plane: 200°). */
const WRAP_FROM = Math.PI + (20 * Math.PI) / 180;
const RAMP_ANGLE = (70 * Math.PI) / 180;
/** FUEL center at the top of the ramp (touching the drum) and at its foot (on the floor). */
const RAMP_TOP: [number, number] = [DRUM_X - Math.cos(WRAP_FROM) * (DRUM_R + BALL_R), DRUM_Y + Math.sin(WRAP_FROM) * (DRUM_R + BALL_R)];
const FLOOR_BALL_Y = FLOOR_Y + FLOOR_R + BALL_R;
const RAMP_FOOT: [number, number] = [RAMP_TOP[0] + (RAMP_TOP[1] - FLOOR_BALL_Y) / Math.tan(RAMP_ANGLE), FLOOR_BALL_Y];
/** Ramp rollers behind the FUEL line (normal (sin θ, cos θ): up and toward the hopper). */
const RAMP_ROLLERS: [number, number][] = (() => {
  const len = Math.hypot(RAMP_FOOT[0] - RAMP_TOP[0], RAMP_FOOT[1] - RAMP_TOP[1]);
  const n = Math.max(2, Math.round(len / (2 * FLOOR_R + FLOOR_GAP)) + 1);
  const ox = (BALL_R + FLOOR_R) * Math.sin(RAMP_ANGLE);
  const oy = (BALL_R + FLOOR_R) * Math.cos(RAMP_ANGLE);
  return Array.from({ length: n }, (_, i): [number, number] => {
    const t = i / (n - 1);
    return [RAMP_FOOT[0] + (RAMP_TOP[0] - RAMP_FOOT[0]) * t - ox, RAMP_FOOT[1] + (RAMP_TOP[1] - RAMP_FOOT[1]) * t - oy];
  });
})();
/** Hood: inner radius (FUEL rides between it and the drum), outer edge of its side plates. */
const HOOD_RIN = DRUM_R + 2 * BALL_R + IN(0.25);
const HOOD_OUT = HOOD_RIN + IN(1.1);
const HOOD_SPAN = 0.55;
const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: [DRUM_X, DRUM_Y],
  drumR: DRUM_R,
  feedIn: [RAMP_FOOT, RAMP_TOP],
  wrapFrom: WRAP_FROM,
  hood: { min: 0.8, max: 1.15, rate: 3.5, stow: 1.15 },
  // Assumed distance map: 66° at 1.2 m from the HUB down to 46° at 5.5 m.
  hoodMap: (d) => 1.15 - ((d - 1.2) * (1.15 - 0.8)) / (5.5 - 1.2),
  // Highest point: the hood side plates' leading corner (hood-local π/2 − 0.05).
  hoodTop: (a) => DRUM_Y + HOOD_OUT * Math.cos(a - 0.05),
  maxSpeed: 11.5,
  spinUp: 0.5,
  range: 6.2,
};
const SHOOTER_TOP = PANEL_TOP;
/** No set capacity (owner): the physical pile takes FUEL until it is jammed (about 50-55 with the intake out; team: 70+). */
const CAPACITY = Infinity;
/** Shooter plates' hopper-side edge (robot x): just ahead of the ramp rollers. */
const PLATE_FRONT = DRUM_X + IN(4.1);
/** Floor: from just ahead of the ramp's foot roller forward. */
const FLOOR_X0 = RAMP_ROLLERS[0][0] + 2 * FLOOR_R + FLOOR_GAP;
const FLOOR_N = Math.floor((FLOOR_X_MAX - FLOOR_X0) / (2 * FLOOR_R + FLOOR_GAP)) + 1;
/** Hopper: under the hood (low) and ahead of it (full height to the panel tops). */
const HOOD_REACH = DRUM_X + HOOD_OUT + IN(0.2);
const FLOOR_TOP = FLOOR_Y + FLOOR_R;

// Hopper (owner: simulated, with real physics): loose FUEL (the same physical pile as 4414), not
// grid slots. It lies on the roller floor between the racks (4 balls wide), up to the side panel tops;
// under the hood a lower roof keeps it out of the hood. The floor is a conveyor: while intaking or
// shooting it drives FUEL back to the foot of the ramp (slowly while just holding FUEL), where the
// 4-wide inlet hands each lane the ball nearest it. The front wall is the intake's front panel (it
// slides out with the intake); the stowed roller is a ledge and its motors are solid. The drive reaches
// over the intake roller too (it spins inward whenever the floor runs), so FUEL on it is not left behind.
const PILE: PileSpec = {
  back: RAMP_FOOT[0] - BALL_R,
  front: MM(FRONT_PANEL_X - 3 + INTAKE.dx + INTAKE.shift[0]),
  frontRide: { key: 'intake0', dx: -MM(INTAKE.shift[0]) },
  halfW: INTAKE.rackInner - 0.002,
  deck: FLOOR_TOP,
  top: PANEL_TOP,
  roofs: [{ x0: RAMP_FOOT[0] - BALL_R, x1: HOOD_REACH, y: IN(15.6) }],
  conveyor: { x0: RAMP_FOOT[0] - BALL_R, x1: MM(FRONT_PANEL_X + INTAKE.dx), speed: -1.0 },
  blocks: hightideBlocks(INTAKE),
  ledges: [
    {
      x0: MM(ROLLER[0] - ROLLER_R - 20 + INTAKE.dx + INTAKE.shift[0]),
      y: MM(ROLLER_TOP + INTAKE.shift[1]),
      run: 0.04,
      ride: { key: 'intake0', dx: -MM(INTAKE.shift[0]), dy: -MM(INTAKE.shift[1]) },
    },
  ],
  ramps: [],
  columns: [],
  inlet: { x: RAMP_FOOT[0], z: 0, r: 0.02, halfW: 1.5 * IN(5.95) },
  spawn: [0, FLOOR_TOP + IN(4), 0],
  pack: 0.93,
};

const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: {
    bins: [],
    feed: [RAMP_FOOT[0], FLOOR_TOP, 0],
    capacity: CAPACITY,
    flow: 2.2,
    pack: 0.93,
    pile: PILE,
  },
  feeder: { lanes: 4, laneSpacing: IN(5.95), bps: 26 },
  shooter: SHOOTER,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: L, width: W, color: 0x2b2e33, cross: [IN(4), -IN(5)], pan: 0x15171a });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '254', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x15171a });
  electronics(m, { deck, battery: [IN(1), IN(7), 0], batteryFlat: true, pdh: [-IN(3), -IN(6)], rio: [IN(5), -IN(6)], radio: [-IN(1), IN(1)], wire: 0xf2c230 });
  // Rebuild step by step (owner): chassis, intake, side panels so far.
  const panel = smoked();
  for (const z of [PANEL_Z, -PANEL_Z]) wallXY(m.root, PANEL_X0, PANEL_X1, BUMPER_TOP, PANEL_TOP, z, panel);
  // Blue anodized truss rail along the bottom of each side panel, over its frame rail, from the front of
  // the shooter plates to the front of the panel (team photo, team254.com/frc/2026). Assumed: 2" tall,
  // 1/8" plate, seven cells (counted off the photo).
  for (const s of [1, -1]) {
    const tr = trussPlate(PLATE_FRONT, PANEL_X1, BUMPER_TOP, BUMPER_TOP + IN(2), M.anodized(BLUE), 7, IN(0.3));
    tr.position.z = s * (PANEL_Z + IN(0.5));
    m.root.add(tr);
  }

  // Roller floor: black rollers in black side rails (rails split around the rack drives).
  const railMat = M.anodized(0x17191c);
  const pitch = 2 * FLOOR_R + FLOOR_GAP;
  const xs = Array.from({ length: FLOOR_N }, (_, i) => FLOOR_X0 + i * pitch);
  const nearDrive = (x: number) => x + FLOOR_R > DRIVE_X[0] && x - FLOOR_R < DRIVE_X[1];
  for (const x of xs) {
    const half = nearDrive(x) ? FLOOR_HALF_SHORT : FLOOR_HALF;
    const r = roller(FLOOR_R, 2 * half - IN(0.3), 0x1b1d21);
    r.position.set(x, FLOOR_Y, 0);
    m.root.add(r);
    m.addRoller('floor', r);
  }
  const rail = (x0: number, x1: number, z: number) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, FLOOR_R * 2 + IN(0.6), IN(0.12)), railMat);
    p.position.set((x0 + x1) / 2, FLOOR_Y, z);
    m.root.add(p);
  };
  const xb = xs[0] - FLOOR_R - IN(0.2);
  const xf = xs[xs.length - 1] + FLOOR_R + IN(0.2);
  const d0 = xs.find(nearDrive)!;
  const d1 = [...xs].reverse().find(nearDrive)!;
  for (const s of [1, -1]) {
    rail(xb, d0 - FLOOR_R - IN(0.1), s * FLOOR_HALF);
    rail(d1 + FLOOR_R + IN(0.1), xf, s * FLOOR_HALF);
    rail(d0 - FLOOR_R - IN(0.1), d1 + FLOOR_R + IN(0.1), s * FLOOR_HALF_SHORT);
  }

  // Drum shooter (model only), stowed hood.
  const black = M.anodized(0x17191c);
  drumShooterModel(m, SHOOTER, {
    width: SHOOTER_W,
    plate: black,
    // Firing plane u = −x: the back edge is at u = HL, the hopper-side edge at u = −PLATE_FRONT.
    outline: [
      [-PLATE_FRONT, IN(5.75)],
      [HL - IN(0.3), IN(5.75)],
      [HL - IN(0.3), SHOOTER_TOP - IN(1.5)],
      [HL - IN(1.8), SHOOTER_TOP],
      [-PLATE_FRONT, SHOOTER_TOP],
    ],
    drum: 0x2a2c30,
    drumWheels: 8,
    hood: M.plastic(0x1b1d21, 0.4),
    hoodSpan: HOOD_SPAN,
    hoodWedge: true,
    hoodRollers: 2,
    hoodRollerR: IN(0.9),
    hoodRollerColor: 0x111214,
    flywheel: { r: FLYWHEEL_R, color: 0xc3c8ce, side: 1, spokes: 3 },
  });
  m.drive('hood', 1);
  // Ramp rollers from the floor up to the drum (between the shooter plates).
  for (const [x, y] of RAMP_ROLLERS) {
    const r = roller(FLOOR_R, 2 * FLOOR_HALF - IN(0.3), 0x1b1d21);
    r.position.set(x, y, 0);
    m.root.add(r);
    m.addRoller('floor', r);
  }

  // HighTide intake (racks, scoop, compression roller, rack drives) + the riding front panel.
  const { slide } = INTAKE.build(m, 0);
  wallZY(slide, -MM(FRONT_PANEL_HALF), MM(FRONT_PANEL_HALF), MM(ROLLER_TOP), MM(FRONT_PANEL_TOP), MM(FRONT_PANEL_X), panel);
  const sideOutline = toM([
    [INTAKE_SIDE_X0, topY(INTAKE_SIDE_X0) + 3],
    [HEAD_X0 - 20, topY(HEAD_X0 - 20) + 3],
    [HEAD_X0, ROLLER_TOP],
    [FRONT_PANEL_X, ROLLER_TOP],
    [FRONT_PANEL_X, FRONT_PANEL_TOP],
    [INTAKE_SIDE_X0, FRONT_PANEL_TOP],
  ]);
  for (const z of [INTAKE_SIDE_Z, -INTAKE_SIDE_Z]) {
    const sp = plate(sideOutline, [], IN(0.12), panel, 0);
    sp.position.z = MM(z);
    sp.userData.noShadow = true;
    slide.add(sp);
  }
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
    'Being rebuilt one subsystem at a time: so far the MK5n swerve chassis, HighTide’s rack-and-pinion compression intake with black polycarbonate front and side panels, black side panels on the bumpers, a roller floor, and the 4-wide drum shooter at the back that shoots away from the hopper. The hopper and shooter are modeled but not simulated yet, so it can’t hold or score FUEL. Curie champion.',
  inspiredBy: modeledOn('254', 'Overload'),
  mechanisms: [
    { name: 'MK5n swerve', description: 'Chassis' },
    { name: 'HighTide intake', description: '4414’s rack-and-pinion compression intake · 220 mm stroke' },
    { name: 'Side panels', description: 'Black polycarbonate on the bumpers' },
    { name: 'Roller floor', description: 'Tightly packed rollers from the intake to the back' },
    { name: '4-wide drum shooter', description: 'Shoots out the back, away from the hopper · articulating hood · model only for now' },
    { name: 'Intake panels', description: 'Black polycarbonate front and sides · ride out with the intake' },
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
