import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import * as THREE from 'three';
import { smoked } from '../../../robot/graphics';
import { M, plate } from '../../../robot/parts';
import type { Alliance } from '../../types';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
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
  wallXY,
  wallZY,
} from './common';
import { GEAR_PLATE, HEAD_X0, HEAD_X1, hightideIntake, MM, ROLLER_TOP, STACK, standardFit, topY, toM } from './hightideIntake';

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
// Kraken X44s. Static for now: no hopper simulation yet.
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
// flywheel outboard. Owner: the flywheel reaches to just below the top of the side panels, and a
// run of rollers carries FUEL up to it ("close enough"). Layout: FUEL rides the roller floor back,
// climbs a 45° ramp of the same rollers and meets the drum on its hopper side just below the axis;
// the drum carries it up and over and throws it out the back (firing plane u = −x).
// Assumed (no drawing): drum 4.5" with its axis 3.6" from the back rail, flywheel 7.2" with its top
// 0.3" under the side panels; shooter 3" narrower than the frame (motors clear the side panels).
// The hood is left off for now: at this height it would rise above the TRENCH limit. Model only: no
// shooting simulation until the hopper is rebuilt.
const BALL_R = IN(2.95);
const FLYWHEEL_R = IN(3.6);
const DRUM_R = IN(2.25);
const DRUM_X = -HL + IN(3.6);
const DRUM_Y = PANEL_TOP - IN(0.3) - FLYWHEEL_R;
/** FUEL center at the top of the ramp (touching the drum 1.5" below its axis) and at its foot. */
const RAMP_TOP: [number, number] = [DRUM_X + Math.sqrt((DRUM_R + BALL_R) ** 2 - IN(1.5) ** 2), DRUM_Y - IN(1.5)];
const FLOOR_BALL_Y = FLOOR_Y + FLOOR_R + BALL_R;
const RAMP_FOOT: [number, number] = [RAMP_TOP[0] + (RAMP_TOP[1] - FLOOR_BALL_Y), FLOOR_BALL_Y]; // 45°
/** Ramp rollers under the FUEL line (normal (sin45, cos45) up and toward the hopper). */
const RAMP_ROLLERS: [number, number][] = (() => {
  const len = Math.hypot(RAMP_FOOT[0] - RAMP_TOP[0], RAMP_FOOT[1] - RAMP_TOP[1]);
  const n = Math.round(len / (2 * FLOOR_R + FLOOR_GAP)) + 1;
  const off = (BALL_R + FLOOR_R) * Math.SQRT1_2;
  return Array.from({ length: n }, (_, i): [number, number] => {
    const t = i / (n - 1);
    return [RAMP_FOOT[0] + (RAMP_TOP[0] - RAMP_FOOT[0]) * t - off, RAMP_FOOT[1] + (RAMP_TOP[1] - RAMP_FOOT[1]) * t - off];
  });
})();
const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: [DRUM_X, DRUM_Y],
  drumR: DRUM_R,
  feedIn: [RAMP_FOOT, RAMP_TOP],
  hood: { min: 0.8, max: 1.03, rate: 3.5, stow: 1.03 },
  maxSpeed: 11.5,
  spinUp: 0.5,
  range: 6.2,
};
const SHOOTER_TOP = PANEL_TOP;
/** Floor: from just ahead of the ramp's foot roller forward. */
const FLOOR_X0 = RAMP_ROLLERS[0][0] + 2 * FLOOR_R + FLOOR_GAP;
const FLOOR_N = Math.floor((FLOOR_X_MAX - FLOOR_X0) / (2 * FLOOR_R + FLOOR_GAP)) + 1;

// Rebuild step by step (owner): no hopper, feeder or shooter yet, so no FUEL is taken; the
// deployed scoop's bars still push FUEL physically.
const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: { bins: [], feed: [0, 0.1, 0], capacity: 0, flow: 1 },
  feeder: { lanes: 0, laneSpacing: 0, bps: 0 },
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
    width: W - IN(3),
    plate: black,
    outline: [
      [HL - IN(13.5), IN(5.75)],
      [HL - IN(0.3), IN(5.75)],
      [HL - IN(0.3), SHOOTER_TOP],
      [HL - IN(8.5), SHOOTER_TOP],
      [HL - IN(14), IN(12)],
    ],
    drum: 0x2a2c30,
    drumWheels: 8,
    hood: M.plastic(0x1b1d21, 0.4),
    noHood: true,
    flywheel: { r: FLYWHEEL_R, color: 0xc3c8ce, side: 1, spokes: 3 },
  });
  // Ramp rollers from the floor up to the drum (between the shooter plates).
  for (const [x, y] of RAMP_ROLLERS) {
    const r = roller(FLOOR_R, 2 * FLOOR_HALF - IN(0.3), 0x1b1d21);
    r.position.set(x, y, 0);
    m.root.add(r);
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
