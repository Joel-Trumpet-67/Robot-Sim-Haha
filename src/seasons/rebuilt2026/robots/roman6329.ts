import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  boxEdges,
  def2026,
  drumShooterModel,
  IN,
  intakeModel,
  modeledOn,
  netTop,
  rollerFloor,
  textOn,
  tint,
  TRENCH_FIT,
  voronoiPlate,
  wallXY,
} from './common';

/*
 * Team 6329 The Bucks' Wrath, 2026 "Roman II" — the rebuilt final robot, NOT the turret/spindexer
 * "Roman I". Sources: reveal + CAD release for both versions (CD #515342 posts 9-19), Behind the
 * Bumpers transcript (via the REBUILT dashboard), Roman II teaser and pit photos.
 *   Swerve · FOUR-BAR intake with long arms that fold on impact, custom silicone wheels and an
 *   agitator linking the rollers · net hopper (~60-70) with a roller floor that pivots about the
 *   intake's spline shaft · double feed roller around a UHMW lower hood · WIDE aluminum drum
 *   (printed segments, grip tape) under an ADJUSTABLE hood on a sector gear that auto-lowers for
 *   the trench · ~23 FUEL/s. NO turret. Purple and clear. No climber modeled.
 */
const L = IN(27);
const W = IN(26);
const HL = L / 2;
const HW = W / 2;
const PURPLE = 0x6b2fb5;
const COLORS = { primary: PURPLE, accent: 0x111214, frame: 0xc9ced4 };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });
const DRUM: [number, number] = [-HL + IN(3.5), IN(15.5)];

const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: DRUM,
  drumR: IN(2),
  feedIn: [
    [-HL + IN(8.2), IN(7)],
    [-HL + IN(7.4), IN(10.8)],
  ],
  hood: { min: 0.8, max: 1.38, rate: 3.2, stow: 1.38 },
  maxSpeed: 12,
  spinUp: 0.55,
  range: 6.8,
};

const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      // Long parallel four-bar arms: upright when stowed, folded down over the bumper to intake.
      motion: { kind: 'fourbar', a: [HL - IN(3), IN(10)], b: [HL - IN(3), IN(6)], link: IN(11), stow: (70 * Math.PI) / 180, deploy: (-35 * Math.PI) / 180, roller: [0, -IN(0.6)] },
      width: W - IN(1.5),
      rollerR: IN(1),
      deployTime: 0.35,
      speed: 4.2,
      entry: [
        [-IN(2.4), IN(6.6)],
        [-IN(9), IN(7.4)],
      ],
      holdTime: 0.5,
    },
  ],
  hopper: {
    bins: [{ kind: 'box', x0: -HL + IN(8.2), x1: HL - IN(0.4), z0: -HW + IN(0.5), z1: HW - IN(0.5), floor0: IN(4.4), floor1: IN(4.4), top: IN(25.5) }],
    feed: [-HL + IN(8.4), IN(4.4), 0],
    // Team: ~60-70 with the net; the modeled hopper + net heap holds 58.
    capacity: 58,
    flow: 2.2,
    pack: 0.9,
  },
  feeder: { lanes: 4, laneSpacing: IN(5.9), bps: 23 },
  shooter: SHOOTER,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0xc9ced4, cross: [IN(2)], pan: 0x2a2d31 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '6329', numbers: ['front', 'left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: PURPLE, housing: 0x1c1f23 });
  electronics(m, { deck, battery: [IN(4), IN(7), 0], pdh: [-IN(2), -IN(7)], rio: [IN(6), -IN(6)], radio: [-IN(2), IN(2)], wire: PURPLE });
  const purple = M.anodized(PURPLE);
  const clear = tint(0xdfe9f2, 0.24);

  // Shooter: purple + clear side plates, wide black drum, big black adjustable hood with a purple rim.
  drumShooterModel(m, SHOOTER, {
    width: W - IN(2.2),
    plate: purple,
    outline: [
      [HL - IN(8.5), IN(3)],
      [HL - IN(0.3), IN(3)],
      [HL - IN(0.3), IN(20.5)],
      [HL - IN(10), IN(21)],
      [HL - IN(11.5), IN(9)],
    ],
    drum: 0x1b1c1f,
    drumWheels: 10,
    hood: M.plastic(0x141516, 0.35),
    hoodSpan: 1.45,
    hoodRollers: 0,
    hoodTrim: purple,
    feeders: [
      { at: [-IN(4.3), -IN(5.2)], r: IN(0.9), color: 0x1b1c1f },
      { at: [-IN(5.6), -IN(2.6)], r: IN(0.9), color: 0x1b1c1f },
    ],
  });
  // Purple pivot hubs on the hood + X brace across the shooter end (teaser photo).
  for (const z of [HW - IN(0.4), -HW + IN(0.4)]) {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(IN(1.4), IN(1.4), IN(0.4), 20), purple);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(DRUM[0], DRUM[1], z + Math.sign(z) * IN(0.3));
    R.add(hub);
  }
  for (const s of [1, -1]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(IN(0.25), IN(0.9), Math.hypot(W - IN(3), IN(9))), M.anodized(0xc9ced4));
    brace.position.set(-HL - IN(0.1), IN(8), 0);
    brace.rotation.x = s * Math.atan2(IN(9), W - IN(3));
    R.add(brace);
  }

  // Net hopper with clear side panels and purple lightening plates; roller floor.
  const x0 = -HL + IN(9);
  const x1 = HL - IN(0.6);
  const hz = HW - IN(0.4);
  for (const z of [hz, -hz]) {
    wallXY(R, x0, x1, BUMPER_TOP, IN(16), z, clear);
    const p = voronoiPlate(
      [
        [x0, BUMPER_TOP],
        [x1 - IN(4), BUMPER_TOP],
        [x0 + IN(6), IN(14)],
        [x0, IN(14)],
      ],
      purple,
      71,
      IN(0.19),
      6,
    );
    p.position.z = z + Math.sign(z) * IN(0.15);
    R.add(p);
  }
  boxEdges(R, x0, x1, BUMPER_TOP, IN(16), -hz, hz, 0xc9ced4, IN(0.6), true);
  netTop(R, x0, x1 + IN(1), -hz - IN(0.5), hz + IN(0.5), IN(21.3), IN(2.2), 0.045, m);
  rollerFloor(m, R, [HL - IN(2), IN(4.4)], [-HL + IN(8.6), IN(4.4)], W - IN(2.5), 7, 0x1b1c1f, IN(0.6));
  textOn(R, 'ROMAN II', IN(7.5), IN(1.8), IN(2), IN(10.5), -hz - IN(0.2), Math.PI, '#ffffff');

  // Long four-bar arms (flexible clear polycarbonate) with purple silicone intake wheels.
  intakeModel(m, mech.intakes[0], 0, {
    plate: tint(0xdfe9f2, 0.55),
    roller: 0x1b1c1f,
    wheels: [9, PURPLE],
    extra: [{ at: [-IN(2.2), -IN(0.2)], r: IN(0.9), color: 0x1b1c1f, wheels: 8 }],
    arm: [
      [-IN(1.1), -IN(1.1)],
      [IN(11) + IN(1.1), -IN(1.1)],
      [IN(11) + IN(1.1), IN(1.1)],
      [-IN(1.1), IN(1.1)],
    ],
  });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const roman6329 = def2026({
  id: 'roman-6329',
  teamNumber: '6329',
  teamName: "The Bucks' Wrath",
  robotName: 'Roman II',
  location: 'Bucksport, ME',
  archetype: 'Wide drum dumper (rebuilt from a turret)',
  summary:
    'Rebuilt mid-season from the turret robot Roman I: long four-bar arms intake into a net hopper with a roller floor, and a wide grip-taped drum under an adjustable hood dumps ~23 FUEL a second. Einstein with 2056.',
  inspiredBy: modeledOn('6329', 'Roman II'),
  mechanisms: [
    { name: 'Swerve', description: 'Top flips up for service' },
    { name: 'Four-bar intake', description: 'Long arms fold on impact, agitator' },
    { name: 'Net hopper', description: 'Roller floor · ~60-70 FUEL' },
    { name: 'Wide drum shooter', description: 'Grip-taped drum · no turret' },
    { name: 'Adjustable hood', description: 'Sector gear, lowers for the trench' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 8, endgame: 1, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
