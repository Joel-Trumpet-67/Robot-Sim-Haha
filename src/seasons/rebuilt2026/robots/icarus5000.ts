import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate, circle, roundedRect } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import type { PileSpec } from '../../../robot/mech/pile';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  def2026,
  dyeRotorModel,
  IN,
  rideNet,
  modeledOn,
  textOn,
  TRENCH_FIT,
  turretHoodStow,
  turretHoodTop,
  turretShooterModel,
  voronoiPlate,
} from './common';
import { FRONT_X, hightideBlocks, hightideIntake, MM, ROLLER, ROLLER_R, ROLLER_TOP, standardFit } from './hightideIntake';

/*
 * Team 5000 Hammerheads, 2026 "Icarus 2.0" (championship version). Sources: the team's tech
 * binder site (logandelaar1.github.io/Tech-Binder), Open Alliance build thread (CD #507502),
 * public Fusion CAD + code, studio photo of Icarus 2.0.
 *   SDS MK5n (R1) · DUAL compact side intakes (front and back), each RACK-AND-PINION deployed
 *   (SRPP racks) with dead-axle 2" rollers, SRPP hopper walls and a sewn half-box fuel net that ride
 *   out with it · coaxial DYE ROTOR in a low bowl (1.3" off the floor) feeding up the middle ·
 *   low-profile "inverted pancake" TURRET (~3" tall, 18" ring gear, 45:1) with a hood that moves
 *   6.4°→48° under a black top plate with a round opening. Black lattice side plates, red bumpers,
 *   LED strip. Binder: frame 26" x 28.75" (the intake sides are the 28.75" ones), 21.75" tall, 114.9 lb;
 *   turret travel 420°. No climber in the binder.
 */
const L = IN(26);
const W = IN(28.75);
const HL = L / 2;
const HW = W / 2;
const COLORS = { primary: 0x111214, accent: 0xd62d3c, frame: 0x111214 };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });

// Flywheel axis (x, height); the stowed hood lies as low as its travel allows (the cage top is 19.6").
const WHEEL: [number, number] = [IN(3), IN(18.6)];
const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  // 420° of travel (binder): 210° either side of home.
  turret: { x: 0, z: 0, home: 0, min: -(210 * Math.PI) / 180, max: (210 * Math.PI) / 180, rate: 6 },
  wheel: WHEEL,
  wheelR: IN(2),
  feedIn: [[0, IN(5.5), 0]],
  columnTop: IN(15.8),
  hood: { min: 0.74, max: 1.36, rate: 3.5, stow: turretHoodStow(WHEEL, IN(2), 0.74, 1.36, IN(19.6)) },
  // Hood top (shared with the model): a hood raised to shoot makes the robot taller than the TRENCH allows.
  hoodTop: (a) => turretHoodTop(WHEEL, IN(2), a),
  maxSpeed: 14,
  spinUp: 0.6,
  range: 8,
};

// HighTide (4414) intake on both sides, fitted to Icarus (owner's choice of intake for the roster;
// see hightideIntake.ts and docs/ROBOT_REFERENCES.md). Assumed fit: the two intakes face each
// other, so their stowed racks run past each other: the front racks sit 32 mm outboard of the back
// ones (clear of the back gearbox plates), and both stay inside the black lattice side plates.
const FRONT_RACK = 304;
const BACK_RACK = 272;
const INTAKES = [
  hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { rackZ: FRONT_RACK, look: { gearbox: 0xd62d3c } })),
  hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { rackZ: BACK_RACK, side: -1, look: { gearbox: 0xd62d3c } })),
];
/** The sewn half-box nets ride on the slides: from the top of the roller up, outside the roller belts (mm). */
const NET_Z = (i: number) => (i === 0 ? FRONT_RACK : BACK_RACK) + 24;
const NET_DEPTH = IN(11) * 1000;
const NET_TOP = IN(19.6) * 1000;

// Hopper (owner: physical FUEL, no set number): loose FUEL settles in the low bowl on the coaxial dye rotor
// (binder: the bowl's base about 1.3" above the robot floor), its hook drags it to the center, where the feed
// wheels lift it up the rotor lid into the turret. Assumed: the floor outside the rotor slopes down into the
// bowl; the rotor lid (r 3.2") and the pancake turret under the top plate are solid; the top plate is the
// ceiling over the frame, the half-box nets the ceiling over the intakes. Both intakes carry their end of the
// hopper out (front and back walls ride on the slides).
const DECK = IN(3.4);
const ROTOR_R = IN(11.2);
const LID_R = IN(3.2);
const TOP_PLATE = IN(17.1);
const [FRONT, BACK] = INTAKES;
const rollerLedge = (t: (typeof INTAKES)[number], i: number) => ({
  x0: MM(ROLLER[0] - ROLLER_R - 20 + t.dx + t.shift[0]),
  y: MM(ROLLER_TOP + t.shift[1]),
  run: 0.05,
  from: HL,
  ride: { key: `intake${i}`, dx: -MM(t.shift[0]), dy: -MM(t.shift[1]) },
  back: i === 1,
});
const PILE: PileSpec = {
  back: -MM(FRONT_X - 3 + BACK.dx + BACK.shift[0]),
  backRide: { key: 'intake1', dx: MM(BACK.shift[0]) },
  front: MM(FRONT_X - 3 + FRONT.dx + FRONT.shift[0]),
  frontRide: { key: 'intake0', dx: -MM(FRONT.shift[0]) },
  halfW: Math.min(FRONT.rackInner, BACK.rackInner) - 0.002,
  deck: DECK,
  top: NET_TOP / 1000 - IN(0.25), // under the sewn net (it sags 0.2")
  roofs: [{ x0: -HL, x1: HL, y: TOP_PLATE }],
  disc: { x: 0, z: 0, r: ROTOR_R - 0.008, y: DECK + 0.006, pitch: 0.44 },
  ramps: [],
  floor: { x: 0, z: 0, r0: ROTOR_R - 0.008, slope: 0.25 },
  blocks: [...hightideBlocks(FRONT, 0), ...hightideBlocks(BACK, 1)],
  // FUEL ahead of either end of the frame rests on the bumper top and on the intake roller. (The bumper ledge is
  // 14 mm under the bumper top so the intake path over it, which rides up to 12 mm lower, can join the heap there.)
  ledges: [
    { x0: HL, y: BUMPER_TOP - 0.014, run: 0.06 },
    { x0: HL, y: BUMPER_TOP - 0.014, run: 0.06, back: true },
    rollerLedge(FRONT, 0),
    rollerLedge(BACK, 1),
  ],
  columns: [
    { x: 0, z: 0, r: LID_R, y0: DECK + 0.006, y1: IN(14.6) },
    { x: 0, z: 0, r: IN(9.6), y0: IN(14.6), y1: TOP_PLATE + 0.1 },
  ],
  inlet: { x: 0, z: 0, r: LID_R },
  // Preloads drop in beside the rotor lid, toward the front (found by trial: 9 settle in the stowed hopper).
  spawn: [IN(4.7), DECK + IN(6.5), 0],
  pack: 0.93,
};

const mech: RebuiltMech = {
  // The front intake's roller is wider than the hopper between the back racks: its path steers FUEL in.
  intakes: INTAKES.map((t) => ({ ...t.spec, pathHalfW: PILE.halfW })),
  hopper: { bins: [], feed: [0, DECK + 0.006, 0], capacity: Infinity, flow: 2.0, pack: 0.93, pile: PILE },
  feeder: { lanes: 1, laneSpacing: 0, bps: 9 },
  shooter: SHOOTER,
  rotor: { idle: 0.8, feed: 6.5 },
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0x1a1c20, cross: [IN(7), -IN(7)], pan: 0x111214 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '5000', numbers: ['left', 'right'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x2a2d31, housing: 0x15171a });
  electronics(m, { deck, battery: [IN(8), -IN(8), 0], pdh: [-IN(8), IN(8)], rio: [-IN(8), -IN(8)], radio: [IN(8), IN(8)], wire: 0xd62d3c });
  dyeRotorModel(m, { x: 0, z: 0, r: ROTOR_R, y: DECK, color: 0x15171a, rim: 0x1d1f23 });

  // Black lattice side plates up to the top plate.
  const black = M.plastic(0x111214, 0.4);
  for (const z of [HW - IN(0.4), -HW + IN(0.4)]) {
    const p = voronoiPlate(
      [
        [-HL + IN(4), BUMPER_TOP - IN(1)],
        [HL - IN(4), BUMPER_TOP - IN(1)],
        [HL - IN(2), IN(17.2)],
        [-HL + IN(2), IN(17.2)],
      ],
      black,
      5000,
      IN(0.25),
      18,
    );
    p.position.z = z;
    R.add(p);
  }
  // Flat black top plate with a round opening for the pancake turret, name graphics, LED strip.
  const topPlate = plate(roundedRect(0, 0, L - IN(2), W - IN(1), IN(0.5)), [circle(0, 0, IN(9.6), 40)], IN(0.12), M.plastic(0x141517, 0.35), 0);
  topPlate.rotation.x = -Math.PI / 2;
  topPlate.position.y = IN(17.3);
  R.add(topPlate);
  textOn(R, 'ICARUS 2.0', IN(8), IN(1.4), IN(0.5), IN(17.4), HW - IN(3), 0, '#ffffff').rotation.set(-Math.PI / 2, 0, 0);
  textOn(R, 'HAMMERHEADS', IN(9), IN(1.3), IN(0.5), IN(17.4), -HW + IN(3), 0, '#ffffff').rotation.set(-Math.PI / 2, 0, Math.PI);
  ledBar(R, new THREE.Vector3(HL - IN(1.2), IN(17.5), -HW + IN(1)), new THREE.Vector3(HL - IN(1.2), IN(17.5), HW - IN(1)), 0x8f5bff, IN(0.35));

  turretShooterModel(m, SHOOTER, {
    ringR: IN(9),
    ring: M.plastic(0x15171a, 0.4),
    gear: M.anodized(0x8d949c),
    plate: M.plastic(0x111214, 0.4),
    wheel: 0x1b1c1f,
    hood: M.plastic(0x111214, 0.4),
    width: IN(6),
    camera: false,
    hoodRoller: 0x1b1c1f,
    deckY: IN(15.6),
  });

  // Dual HighTide intakes, each with a sewn half-box net riding out on its slide.
  INTAKES.forEach((t, i) => {
    const { slide } = t.build(m, i);
    rideNet(slide, MM(2 * NET_Z(i)), MM(FRONT_X), MM(NET_DEPTH), MM(ROLLER_TOP), MM(NET_TOP));
  });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const icarus5000 = def2026({
  id: 'icarus-5000',
  teamNumber: '5000',
  teamName: 'Hammerheads',
  robotName: 'Icarus 2.0',
  location: 'Hingham, MA',
  archetype: 'Pancake turret with dual intakes',
  summary:
    'Two HighTide rack-and-pinion compression intakes, one each end (each carrying a half-box net), feed a low coaxial dye rotor; a 3"-tall pancake turret with a 6.4-48° hood aims on the move under a flat black top plate.',
  inspiredBy: modeledOn('5000', 'Icarus 2.0'),
  mechanisms: [
    { name: 'MK5n swerve', description: 'R1' },
    { name: 'Dual HighTide intakes', description: '4414’s compression intake at each end, half-box nets' },
    { name: 'Dye rotor', description: 'Coaxial, low bowl' },
    { name: 'Pancake turret', description: '18" ring gear, hood 6.4°-48°' },
    { name: 'Six cameras', description: 'Vision auto-aim' },
  ],
  ratings: { speed: 9, scoring: 9, auto: 9, endgame: 1, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
