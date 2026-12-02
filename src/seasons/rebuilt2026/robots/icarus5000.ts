import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate, circle, roundedRect } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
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
  turretShooterModel,
  voronoiPlate,
} from './common';
import { FRONT_X, hightideIntake, insideRacks, MM, rideBin, ROLLER_TOP, standardFit } from './hightideIntake';

/*
 * Team 5000 Hammerheads, 2026 "Icarus 2.0" (championship version). Sources: the team's tech
 * binder site (logandelaar1.github.io/Tech-Binder), Open Alliance build thread (CD #507502),
 * public Fusion CAD + code, studio photo of Icarus 2.0.
 *   SDS MK5n (R1) · DUAL compact side intakes (front and back), each RACK-AND-PINION deployed
 *   (SRPP racks) with dead-axle 2" rollers, SRPP hopper walls and a sewn half-box fuel net that ride
 *   out with it · coaxial DYE ROTOR in a low bowl (1.3" off the floor) feeding up the middle ·
 *   low-profile "inverted pancake" TURRET (~3" tall, 18" ring gear, 45:1) with a hood that moves
 *   6.4°→48° under a black top plate with a round opening. Black lattice side plates, red bumpers,
 *   LED strip. Turret travel limit not published (±200° assumed). No climber modeled.
 */
const L = IN(27);
const W = IN(27);
const HL = L / 2;
const HW = W / 2;
const COLORS = { primary: 0x111214, accent: 0xd62d3c, frame: 0x111214 };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });

const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  turret: { x: 0, z: 0, home: 0, min: -(200 * Math.PI) / 180, max: (200 * Math.PI) / 180, rate: 6 },
  wheel: [IN(3), IN(18.6)],
  wheelR: IN(2),
  feedIn: [[0, IN(5.5), 0]],
  columnTop: IN(15.8),
  hood: { min: 0.74, max: 1.36, rate: 3.5, stow: 1.36 },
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

const mech: RebuiltMech = {
  intakes: INTAKES.map((t) => t.spec),
  hopper: {
    bins: insideRacks(
      [
      { kind: 'ring', x: 0, z: 0, r0: IN(3.2), r1: IN(12.2), floor: IN(3.7), top: IN(3.7) + 2 * IN(2.955) + IN(0.4) },
      { kind: 'box', x0: -HL + IN(0.6), x1: HL - IN(0.6), z0: -HW + IN(0.6), z1: HW - IN(0.6), floor0: IN(9.6), floor1: IN(9.6), top: IN(17.1) },
        // The half-box nets ride out with each intake.
        ...INTAKES.map((t, i) => rideBin(t, i, FRONT_X - NET_DEPTH, ROLLER_TOP, NET_TOP, MM(NET_Z(i)) - 0.004)),
      ],
      INTAKES,
    ),
    feed: [0, IN(3.7), 0],
    // Capacity not published; modeled bowl, hopper and intake nets hold 32 beside the HighTide racks (was 38).
    capacity: 32,
    flow: 2.0,
    pack: 0.93,
  },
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
  dyeRotorModel(m, { x: 0, z: 0, r: IN(11.2), y: IN(3.4), color: 0x15171a, rim: 0x1d1f23 });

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
