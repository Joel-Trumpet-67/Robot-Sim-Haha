import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  beltFloor,
  boxEdges,
  def2026,
  drumShooterModel,
  IN,
  intakeModel,
  linear,
  modeledOn,
  netTop,
  textOn,
  tint,
  TRENCH_FIT,
  voronoiPlate,
  wallXY,
} from './common';

/*
 * Team 7769 The CREW, 2026 "CHUNK" (Michigan champion, Einstein). Sources: CAD + tech slides
 * release thread (CD #521008, coach answers in posts 5-20), Behind the Bumpers, match photo.
 *   Swerve · LINEAR intake on polycarbonate rack arms, each side driven independently (10dp racks,
 *   TPU chain tensioner) · high-capacity hopper (~70 max, 50-60 in play) with a 105T timing-belt
 *   floor, net over the top · indexer: powered top rollers over a STATIC lower surface (printed
 *   vectored wheels) · wide single-chamber shooter ("2.75 FUEL wide") on 4" stealth wheels under a
 *   STATIC hood surface (no hood rollers, no external belt): the hood raises into its shooting
 *   position and is down for the trench ("when our hood was up in shooting position, it would react
 *   against the trench"). NO turret. Has a climber (the robot is named after a part on it);
 *   climb level not published (Level 1 assumed). Black CHUNK panels.
 */
const L = IN(28);
const W = IN(26);
const HL = L / 2;
const HW = W / 2;
const COLORS = { primary: 0x15171a, accent: 0xf2c230, frame: 0xc9ced4 };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });
const DRUM: [number, number] = [-HL + IN(3.6), IN(15.4)];
const HOOD_UP = 1.12;

const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: DRUM,
  drumR: IN(2),
  feedIn: [
    [-HL + IN(9), IN(6.8)],
    [-HL + IN(7.6), IN(10.8)],
  ],
  hood: { fixed: HOOD_UP },
  maxSpeed: 12,
  spinUp: 0.5,
  range: 6.4,
};

const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      motion: linear([HL - IN(5.5), IN(7.2)], [HL + BUMPER_T + IN(2.3), IN(3.2)]),
      width: W - IN(1.5),
      rollerR: IN(1),
      deployTime: 0.35,
      speed: 4,
      entry: [
        [-IN(2.2), IN(6.5)],
        [-IN(8.4), IN(7.3)],
      ],
      holdTime: 0.6,
    },
  ],
  hopper: {
    bins: [{ kind: 'box', x0: -HL + IN(8.8), x1: HL - IN(0.4), z0: -HW + IN(0.5), z1: HW - IN(0.5), floor0: IN(4.4), floor1: IN(4.4), top: IN(25) }],
    feed: [-HL + IN(9.2), IN(4.4), 0],
    // Team: ~70 max, 50-60 in play; the modeled hopper + net heap holds 56.
    capacity: 56,
    flow: 2.2,
    pack: 0.9,
  },
  // One wide chamber about 2.75 FUEL across: two streams side by side.
  feeder: { lanes: 2, laneSpacing: IN(7.4), bps: 18 },
  shooter: SHOOTER,
  climb: 1,
  climbTime: 1.5,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0xc9ced4, cross: [IN(2)], pan: 0x2a2d31 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '7769', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x2a2d31, housing: 0x1c1f23 });
  electronics(m, { deck, battery: [IN(4), -IN(7), 0], pdh: [-IN(2), IN(6)], rio: [IN(6), IN(6)], radio: [-IN(2), -IN(2)], wire: 0x30d0ff });
  const alu = M.anodized(0xc9ced4);

  // Shooter at the back: silver plates, a wide chamber of 4" stealth wheels, static hood that
  // rises into the shooting position (driver 'hoodUp').
  drumShooterModel(m, SHOOTER, {
    width: IN(17),
    plate: alu,
    outline: [
      [HL - IN(9), IN(3)],
      [HL - IN(0.3), IN(3)],
      [HL - IN(0.3), IN(20.8)],
      [HL - IN(10.5), IN(21.2)],
      [HL - IN(12), IN(9)],
    ],
    drum: 0x2f6f8f,
    drumWheels: 6,
    hood: M.plastic(0x1b1d21, 0.4),
    hoodSpan: 1.3,
    staticSurface: true,
    hoodDown: 1.55,
    feeders: [{ at: [-IN(4.4), -IN(4.8)], r: IN(1), color: 0x2a2d31, wheels: 5, wheelColor: 0x30353b }],
  });
  // Outer shooter side plates out to the frame (chamber is narrower than the robot).
  for (const z of [HW - IN(0.5), -HW + IN(0.5)]) {
    const p = voronoiPlate(
      [
        [-HL + IN(0.3), IN(3)],
        [-HL + IN(9), IN(3)],
        [-HL + IN(11), IN(13)],
        [-HL + IN(4), IN(21)],
        [-HL + IN(0.3), IN(21)],
      ],
      alu,
      17,
      IN(0.19),
      9,
    );
    p.position.z = z;
    R.add(p);
  }

  // Black CHUNK side panels whose top edge rises toward the shooter; net over the hopper.
  const x0 = -HL + IN(9.5);
  const x1 = HL - IN(0.5);
  const hz = HW - IN(0.2);
  for (const z of [hz, -hz]) {
    const pnl = plate(
      [
        [x0, BUMPER_TOP],
        [x1, BUMPER_TOP],
        [x1, IN(13)],
        [x0, IN(19.5)],
      ],
      [],
      IN(0.12),
      M.plastic(0x101114, 0.3),
      0,
    );
    pnl.position.z = z;
    R.add(pnl);
    textOn(R, 'CHUNK', IN(9.5), IN(3.2), x0 + IN(11.5), IN(12), z + Math.sign(z) * IN(0.1), z > 0 ? 0 : Math.PI, '#ffffff');
    textOn(R, '#WEBUILDASONE', IN(7), IN(0.9), x0 + IN(6.5), IN(7.5), z + Math.sign(z) * IN(0.1), z > 0 ? 0 : Math.PI, '#ffffff');
  }
  boxEdges(R, x0, x1, IN(19.5), IN(21.2), -hz, hz, 0xc9ced4, IN(0.6), true);
  const clear = tint(0xdfe9f2, 0.2);
  wallXY(R, x0, x1, IN(13), IN(19.5), hz - IN(0.15), clear);
  wallXY(R, x0, x1, IN(13), IN(19.5), -hz + IN(0.15), clear);
  netTop(R, x0, x1, -hz, hz, IN(21.3), IN(1.2), 0.045, m);
  beltFloor(m, R, [HL - IN(1.5), IN(4.4)], [-HL + IN(9.6), IN(4.4)], W - IN(2.5), 4);

  // Climber: one telescoping tube with a hook at the shooter end.
  climberTubes(m, { x: -HL + IN(9.8), deck, zs: [HW - IN(3)], height: IN(15), travel: IN(16), color: 0xc9ced4 });

  // Linear intake: polycarbonate rack arms, independently driven sides, black rollers.
  intakeModel(m, mech.intakes[0], 0, {
    plate: tint(0xdfe9f2, 0.5),
    roller: 0x1b1c1f,
    extra: [{ at: [-IN(2.2), IN(1)], r: IN(0.8), color: 0x1b1c1f }],
    slide: { back: IN(12.5), h: IN(3), racks: true, rackMat: M.anodized(0xb9bec4), guide: HL - IN(1.2) },
    motorAt: [-IN(6.5), IN(1.6)],
  });
  const tens = new THREE.Mesh(new THREE.CylinderGeometry(IN(0.9), IN(0.9), IN(0.6), 16), M.plastic(0x2f74ff, 0.6));
  tens.rotation.x = Math.PI / 2;
  tens.position.set(HL - IN(1.5), IN(8.3), HW + IN(0.2));
  R.add(tens);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const chunk7769 = def2026({
  id: 'chunk-7769',
  teamNumber: '7769',
  teamName: 'The CREW',
  robotName: 'CHUNK',
  location: 'Lake Orion, MI',
  archetype: 'Wide single-chamber dumper',
  summary:
    'A linear rack intake fills a 50-70 FUEL hopper over a belt floor; powered top rollers feed a wide 4" stealth-wheel chamber under a static hood that rises to shoot. Climbs. Michigan champion.',
  inspiredBy: modeledOn('7769', 'CHUNK'),
  mechanisms: [
    { name: 'Swerve', description: 'Simple and durable' },
    { name: 'Linear intake', description: 'Polycarb racks, sides driven independently' },
    { name: 'Belt-floor hopper', description: '~70 max · net top' },
    { name: 'Wide chamber shooter', description: '4" stealth wheels · no turret' },
    { name: 'Static hood', description: 'Rises to shoot, down for the trench' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 9, endgame: 4, defense: 7 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
