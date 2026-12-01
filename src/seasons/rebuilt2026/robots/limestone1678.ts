import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, tube } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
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
  rail,
  rollerFloor,
  textOn,
  tint,
  TRENCH_FIT,
  wallXY,
  wallZY,
} from './common';

/*
 * Team 1678 Citrus Circuits, 2026 "Limestone" (Milstein champion, Einstein). Source: the team's
 * robot page (citruscircuits.org/2026-robot), CAD + code release (CD #521535), BtB, photos.
 *   27" x 27" SDS MK5n · full-width SLAPDOWN intake (Kraken X60 pivot): 2" silicone carbon roller,
 *   1.25" kicker bar, 2x1 crash bar, SRPP plates · expanding hopper: a horizontal extension driven by
 *   the intake plate through slanted slots, and a vertical extension carried by the climber ·
 *   roller floor (dead-axle + flex-wheel rollers, steeper toward the shooter) → ball tunnel →
 *   full-width 3.5" grip-taped aluminum drum linked to three hood rollers, hood on an X44 jackshaft
 *   (wide angle range). NO turret. Climbs TOWER Level 1 (team page).
 */
const L = IN(27);
const W = IN(27);
const HL = L / 2;
const HW = W / 2;
const SILVER = 0xc6cbd1;
const COLORS = { primary: 0x2b8a3e, accent: 0x16181b, frame: SILVER };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });
const DRUM: [number, number] = [-HL + IN(3.25), IN(17.5)];
const FLOOR: [number, number][] = [
  [HL - IN(1.5), IN(4.4)],
  [0, IN(5.9)],
  [-HL + IN(7.8), IN(10)],
];

const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: DRUM,
  drumR: IN(1.75),
  feedIn: [
    [-HL + IN(7.4), IN(11.6)],
    [-HL + IN(6.7), IN(13.6)],
  ],
  hood: { min: 0.8, max: 1.38, rate: 3.5, stow: 1.38 },
  maxSpeed: 12.5,
  spinUp: 0.6,
  range: 7,
};

const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      // Bent slapdown arm: over the bumper, roller hanging down in front of it.
      motion: { kind: 'pivot', pivot: [HL - IN(1.5), IN(7.5)], stow: (100 * Math.PI) / 180, deploy: (-7.1 * Math.PI) / 180, roller: [IN(7.2), -IN(3.2)] },
      width: W - IN(1.5),
      rollerR: IN(1),
      deployTime: 0.3,
      speed: 4.4,
      entry: [
        [-IN(2.4), IN(6.4)],
        [-IN(7.5), IN(6.4)],
      ],
      holdTime: 0.5,
    },
  ],
  hopper: {
    bins: [
      { kind: 'box', x0: 0, x1: HL - IN(0.8), z0: -IN(12.9), z1: IN(12.9), floor0: FLOOR[1][1], floor1: FLOOR[0][1], top: IN(24.5) },
      { kind: 'box', x0: FLOOR[2][0], x1: 0, z0: -IN(12.9), z1: IN(12.9), floor0: FLOOR[2][1], floor1: FLOOR[1][1], top: IN(24.5) },
      // Horizontal extension: slides out with the intake plate.
      { kind: 'box', x0: HL - IN(7.2), x1: HL - IN(1.2), z0: -IN(12.9), z1: IN(12.9), floor0: IN(7), floor1: IN(7), top: IN(21), ride: { key: 'intake0', dx: IN(6.5) } },
    ],
    feed: [FLOOR[2][0], FLOOR[2][1], 0],
    // Capacity not published; modeled hopper + extensions hold 44.
    capacity: 44,
    flow: 2.2,
    pack: 0.9,
  },
  feeder: { lanes: 4, laneSpacing: IN(6.1), bps: 24 },
  shooter: SHOOTER,
  climb: 1,
  climbTime: 1.4,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: SILVER, cross: [IN(3)], pan: 0x2a2d31 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1678', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x2a2d31, housing: 0x1c1f23 });
  electronics(m, { deck, battery: [IN(5), -IN(8), 0], pdh: [-IN(3), IN(7)], rio: [IN(6), IN(6)], radio: [-IN(3), -IN(4)], wire: 0x2f8bff });
  const alu = M.anodized(SILVER);

  // Shooter section: silver lattice side plates, black LIMESTONE panel, drum + three hood rollers.
  drumShooterModel(m, SHOOTER, {
    width: IN(25) - IN(0.6),
    plate: alu,
    outline: [
      [HL - IN(9.5), IN(3)],
      [HL - IN(0.3), IN(3)],
      [HL - IN(0.3), IN(21.2)],
      [HL - IN(11), IN(21.2)],
      [HL - IN(11), IN(10)],
    ],
    drum: 0xa9afb6,
    drumWheels: 5,
    hood: M.plastic(0x1b1d21, 0.4),
    hoodSpan: 1.25,
    hoodRollers: 3,
    hoodRollerColor: 0x15171a,
    feeders: [{ at: [-IN(3.9), -IN(6.3)], r: IN(1), color: 0x15171a, wheels: 6, wheelColor: 0x2b2e33 }],
  });
  for (const z of [HW + IN(0.05), -HW - IN(0.05)]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(IN(9), IN(9), IN(0.12)), M.plastic(0x16181b, 0.3));
    panel.position.set(-HL + IN(5.5), IN(11), z);
    R.add(panel);
    textOn(R, 'LIMESTONE', IN(7.5), IN(1.6), -HL + IN(5.5), IN(11), z + Math.sign(z) * IN(0.1), z > 0 ? 0 : Math.PI);
  }
  // Roller floor: shallow toward the intake, steep up to the ball tunnel.
  rollerFloor(m, R, FLOOR[0], FLOOR[1], W - IN(2.5), 4, 0x15171a, IN(0.5));
  rollerFloor(m, R, FLOOR[1], FLOOR[2], W - IN(2.5), 4, 0x2b2e33, IN(1));

  // Clear hopper walls, black net with yellow bungee cords.
  const clear = tint(0xdfe9f2, 0.22);
  const x0 = -HL + IN(10.5);
  const x1 = HL - IN(0.5);
  const hz = HW - IN(0.6);
  for (const z of [hz, -hz]) wallXY(R, x0, x1, BUMPER_TOP, IN(15), z, clear);
  boxEdges(R, x0, x1, BUMPER_TOP, IN(15), -hz, hz, SILVER, IN(0.6), true);

  // Vertical extension carried by the climber (rises with it), net + bungees on top.
  const vert = new THREE.Group();
  R.add(vert);
  for (const z of [hz, -hz]) wallXY(vert, x0, x1, IN(14.5), IN(20.8), z, clear);
  wallZY(vert, -hz, hz, IN(14.5), IN(20.8), x0, clear);
  boxEdges(vert, x0, x1, IN(14.5), IN(20.8), -hz, hz, 0x15171a, IN(0.75), true);
  netTop(vert, x0, x1, -hz, hz, IN(21.1), IN(0.6), 0.05, m);
  for (const dx of [IN(2), IN(9), IN(16)]) rail(vert, new THREE.Vector3(x0 + dx, IN(21.25), -hz), new THREE.Vector3(x0 + dx + IN(3), IN(21.25), hz), 0xf2c230, IN(0.25), IN(0.25));
  m.addSlide('climber', vert, IN(6));
  climberTubes(m, { x: x0 + IN(0.5), deck, zs: [hz - IN(0.8), -hz + IN(0.8)], height: IN(13.5), travel: IN(14), color: SILVER });

  // Horizontal extension: corrugated front wall pushed out by the intake plate.
  const ext = new THREE.Group();
  R.add(ext);
  wallZY(ext, -hz, hz, IN(9.6), IN(20), HL - IN(0.6), M.plastic(0xe9e9e9, 0.8));
  for (const z of [hz - IN(0.3), -hz + IN(0.3)]) wallXY(ext, HL - IN(7), HL - IN(0.6), IN(9.6), IN(20), z, clear);
  const bar = tube(W - IN(1), IN(0.75), IN(0.75), 0x15171a);
  bar.rotation.y = Math.PI / 2;
  bar.position.set(HL - IN(0.6), IN(20), 0);
  ext.add(bar);
  m.addDriver('intake0', (u) => (ext.position.x = u * IN(6.5)));

  // Full-width slapdown: SRPP plates, 2" roller, 1.25" kicker bar, crash bar.
  intakeModel(m, mech.intakes[0], 0, {
    plate: M.plastic(0x16181b, 0.5),
    roller: 0x15171a,
    extra: [{ at: [-IN(1.9), -IN(1.3)], r: IN(0.625), color: 0x15171a }],
    bash: SILVER,
    arm: [
      [-IN(1.3), -IN(1.3)],
      [-IN(1.3), IN(1.3)],
      [IN(7.6), IN(1.2)],
      [IN(8.9), -IN(1.2)],
      [IN(8.9), -IN(4.3)],
      [IN(6.6), -IN(4.6)],
      [IN(5.6), -IN(1.4)],
    ],
    motorAt: [-IN(5), IN(2.5)],
  });
  for (const z of [hz + IN(0.6), -hz - IN(0.6)]) ledBar(R, new THREE.Vector3(-HL + IN(1), IN(4.5), z), new THREE.Vector3(-HL + IN(9), IN(4.5), z), 0x2f8bff, IN(0.3));
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const limestone1678 = def2026({
  id: 'limestone-1678',
  teamNumber: '1678',
  teamName: 'Citrus Circuits',
  robotName: 'Limestone',
  location: 'Davis, CA',
  archetype: 'Hooded drum dumper',
  summary:
    'A full-width slapdown intake pushes out the hopper extension; a sloped roller floor and ball tunnel feed a full-width grip-taped drum with three hood rollers that dumps over the back. Climbs Level 1. Milstein champion.',
  inspiredBy: modeledOn('1678', 'Limestone'),
  mechanisms: [
    { name: 'MK5n swerve', description: '27" x 27"' },
    { name: 'Slapdown intake', description: 'Full width, 2" roller + kicker bar' },
    { name: 'Expanding hopper', description: 'Horizontal (intake) + vertical (climber)' },
    { name: 'Drum shooter', description: '3.5" drum, 3 hood rollers, adjustable hood · no turret' },
    { name: 'TOWER climber', description: 'Level 1' },
  ],
  ratings: { speed: 8, scoring: 10, auto: 10, endgame: 4, defense: 6 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
