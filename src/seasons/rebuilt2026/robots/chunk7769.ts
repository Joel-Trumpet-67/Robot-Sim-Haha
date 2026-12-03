import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
import type { PileSpec } from '../../../robot/mech/pile';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  beltFloor,
  boxEdges,
  def2026,
  drumShooterModel,
  IN,
  modeledOn,
  netTop,
  textOn,
  tint,
  TRENCH_FIT,
  voronoiPlate,
  wallXY,
} from './common';
import { FRONT_X, hightideBlocks, hightideIntake, MM, ROLLER, ROLLER_R, ROLLER_TOP, standardFit } from './hightideIntake';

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
 * CAD render (shooter module): two chambers side by side, each with a blue entry roller, a blue curved
 * ramp, a row of green wheels (the lower surface, made static after it jammed) and two big blue 4" stealth
 * wheel stacks driven by two motors through chain; printed blue vectored wheels center the FUEL at the sides.
 * The belt floor is 105T x 15 mm timing belts (team).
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
    [-HL + IN(9.2), IN(7.35)],
    [-HL + IN(7.6), IN(10.8)],
  ],
  hood: { fixed: HOOD_UP },
  maxSpeed: 12,
  spinUp: 0.5,
  range: 6.4,
};

// HighTide (4414) intake, fitted to this robot (owner's choice of intake for the roster; see
// hightideIntake.ts and docs/ROBOT_REFERENCES.md). Gearbox plates in CHUNK yellow.
const INTAKE = hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { look: { gearbox: 0xf2c230 } }));

/** Belt-floor top (hopper deck), the chambers' entry (where the floor delivers FUEL) and the net. */
const DECK = IN(4.4);
const ENTRY_X = -HL + IN(9.2);
const NET_Y = IN(21.3);
const CLIMB = { x: -HL + IN(9.8), z: HW - IN(3) };
const LANE = IN(7.4);

// Hopper (owner: physical FUEL, no set number; team ~70 max, 50-60 in play): loose FUEL on the 105T timing-
// belt floor between the CHUNK panels, under the net, driven back to the two chambers' entry rollers (a line
// inlet: each chamber takes the ball nearest it). The climber tube stands in the hopper (solid).
const PILE: PileSpec = {
  back: ENTRY_X - IN(2.95),
  front: MM(FRONT_X - 3 + INTAKE.dx + INTAKE.shift[0]),
  frontRide: { key: 'intake0', dx: -MM(INTAKE.shift[0]) },
  halfW: INTAKE.rackInner - 0.002,
  deck: DECK,
  top: NET_Y,
  conveyor: { x0: ENTRY_X - IN(3), x1: MM(FRONT_X + INTAKE.dx), speed: -1.0 },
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
  columns: [{ x: CLIMB.x, z: CLIMB.z, r: IN(1.1), y0: DECK - 0.01, y1: NET_Y + 0.1 }],
  inlet: { x: ENTRY_X, z: 0, r: 0.02, halfW: 0.5 * LANE },
  spawn: [IN(2), DECK + IN(4), 0],
  pack: 0.93,
};

const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: { bins: [], feed: [ENTRY_X, DECK, 0], capacity: Infinity, flow: 2.2, pack: 0.93, pile: PILE },
  // Two chambers side by side (team: "two chamber shooter").
  feeder: { lanes: 2, laneSpacing: LANE, bps: 18 },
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
    drum: 0x2f5fd0,
    drumWheels: 9,
    hood: M.plastic(0x1b1d21, 0.4),
    hoodSpan: 1.3,
    staticSurface: true,
    hoodDown: 1.55,
    // Green wheel row (the static lower surface) and the blue entry roller at the floor; blue curved ramp.
    feeders: [
      { at: [-IN(4.4), -IN(4.8)], r: IN(1), color: 0x2a2d31, wheels: 8, wheelColor: 0x7ccf3a },
      { at: [-IN(5.6), -IN(8.2)], r: IN(1.25), color: 0x2f5fd0 },
    ],
    board: { a: [-IN(5.2), -IN(9.6)], b: [-IN(2.4), -IN(2.6)], mat: M.plastic(0x2f5fd0, 0.5) },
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
      22,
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
  INTAKE.build(m, 0);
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
  location: 'Royal Oak, MI',
  archetype: 'Wide single-chamber dumper',
  summary:
    'HighTide’s rack-and-pinion compression intake fills a 50-70 FUEL hopper over a belt floor; powered top rollers feed a wide 4" stealth-wheel chamber under a static hood that rises to shoot. Climbs. Michigan champion.',
  inspiredBy: modeledOn('7769', 'CHUNK'),
  mechanisms: [
    { name: 'Swerve', description: 'Simple and durable' },
    { name: 'HighTide intake', description: '4414’s rack-and-pinion compression intake · scoop on the bumper' },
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
