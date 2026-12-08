import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import type { PileSpec } from '../../../robot/mech/pile';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import { ledBar } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import type { RebuiltMech, ShooterBase, TurretShooter } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  boxEdges,
  def2026,
  IN,
  modeledOn,
  roller,
  rollerFloor,
  textOn,
  tint,
  turretHoodStow,
  turretHoodTop,
  turretShooterModel,
  turretSweep,
  turretTopPlate,
  wallXY,
  wallZY,
  xLatticePlate,
} from './common';
import { FRONT_X, hightideBlocks, hightideIntake, MM, ROLLER, ROLLER_R, ROLLER_TOP, standardFit } from './hightideIntake';

/*
 * Team 1690 Orbit, 2026 "KEPLER" (Einstein, Galileo champion). Sources: reveal thread (CD #515277),
 * full public CAD (CD #520673), Behind the Bumpers transcript (via the REBUILT dashboard), photos.
 *   Low trench-runner, 29.5" x 24.5" (the WIDE side is the intake) on SDS MK5 swerve · wide
 *   rack-and-pinion intake (deliberately not a slapdown): two silicone-coated rollers + a static
 *   bottom kicker roller on a U-frame with a 25x50 mm front extrusion · clear polycarbonate hopper
 *   with aluminum edges and a net (~60 FUEL) · roller floor of 11 carbon/silicone rollers → two
 *   vertical belts + kicker roller → active "C" ramp into a compact TURRET tucked into the back
 *   corner: 640° of travel with a printed energy chain, custom shooter wheel and hood, LED ring.
 *   Climbing was not a focus: no climber modeled.
 * CAD-release thread (team replies): the turret is a two-plate sandwich on an 8" bearing and FUEL rises
 * through it; a single channel at the end of the roller floor, with a powered vertical roller, bottom and
 * top kickers into the shooter's S-curve; no added flywheel mass; hood on an X44 (1:4 + 1:19.3).
 */
const L = IN(24.5);
const W = IN(29.5);
const HL = L / 2;
const HW = W / 2;
const BLUE = 0x2f8bff;
const COLORS = { primary: BLUE, accent: 0xc9ced4, frame: 0xc9ced4 };
const drivetrain = swerveConfig(L, W, { driveRatio: 6.75 });
const TURRET = { x: -HL + IN(6.2), z: HW - IN(6.8) };
const H = IN(20.5);
const RING_R = IN(5.6);
/** Roller-floor tops (the hopper deck) and the ball center on the floor. Assumed height. */
const DECK = IN(4.3);
const BALL_Y = DECK + IN(2.95);
/**
 * The single channel's mouth (team: one channel at the end of the roller floor, a powered vertical roller):
 * at the back wall just inside the turret base, where the floor and the back sweep bring FUEL together.
 */
const INLET = { x: -HL + IN(3.6), z: TURRET.z - RING_R - IN(3.4) };

// Flywheel axis (x, height); the stowed hood lies level with the top plate (H).
const WHEEL: [number, number] = [IN(2.4), IN(17.4)];
const SHOOTER: TurretShooter & ShooterBase = {
  kind: 'turret',
  // 640° total: 320° either side of home.
  turret: { x: TURRET.x, z: TURRET.z, home: Math.PI, min: -(320 * Math.PI) / 180, max: (320 * Math.PI) / 180, rate: 8 },
  wheel: WHEEL,
  wheelR: IN(2.25),
  // The C ramp: from the channel mouth back and up into the turret base, then up through the bearing
  // (bottom kicker, then the top kicker into the shooter's S-curve).
  feedIn: [
    [-HL + IN(2.6), BALL_Y + IN(3.5), TURRET.z - IN(2)],
    [TURRET.x - IN(1.6), BALL_Y + IN(5.5), TURRET.z - IN(0.6)],
    [TURRET.x, IN(12.2), TURRET.z],
  ],
  columnTop: IN(14.2),
  hood: { min: 0.8, max: 1.32, rate: 4, stow: turretHoodStow(WHEEL, IN(2.25), 0.8, 1.32, H) },
  // Hood top (shared with the model): a hood raised to shoot makes the robot taller than the TRENCH allows.
  hoodTop: (a) => turretHoodTop(WHEEL, IN(2.25), a),
  maxSpeed: 12,
  spinUp: 0.4,
  range: 7,
};

// HighTide (4414) intake, fitted to this robot (owner's choice of intake for the roster; see
// hightideIntake.ts and docs/ROBOT_REFERENCES.md). Gearbox plates in Orbit blue.
const INTAKE = hightideIntake(standardFit(HL, HW, BUMPER_T, BUMPER_TOP, { look: { gearbox: BLUE } }));

// Hopper (owner: physical FUEL, no set number): loose FUEL on the roller floor between the clear walls, under
// the top plate. The floor drives it back; along the back wall it is drawn to the channel mouth beside the turret
// base (assumed: the vertical roller and the last floor rollers do this; the CAD was not readable). The
// turret base (lift column under the bearing) is solid, and so is the C ramp's guard behind the mouth.
const PILE: PileSpec = {
  back: -HL + IN(0.6),
  front: MM(FRONT_X - 3 + INTAKE.dx + INTAKE.shift[0]),
  frontRide: { key: 'intake0', dx: -MM(INTAKE.shift[0]) },
  halfW: INTAKE.rackInner - 0.002,
  deck: DECK,
  top: H - IN(0.3),
  conveyor: [
    { x0: -HL, x1: MM(FRONT_X + INTAKE.dx), speed: -0.9 },
    // Back sweep toward the mouth from the left, and FUEL in front of the turret base steered right-to-left
    // around it (assumed).
    { x0: -HL, x1: -HL + IN(7), z1: INLET.z, speed: 0.6, alongZ: true },
    { x0: TURRET.x - RING_R, x1: TURRET.x + RING_R + IN(5), z0: INLET.z, speed: -0.6, alongZ: true },
  ],
  blocks: [
    ...hightideBlocks(INTAKE),
    // C-ramp guard behind the mouth, up to the top plate (assumed clear polycarbonate).
    { x0: -HL, x1: -HL + IN(5.5), y0: DECK - 0.01, y1: H + 0.1, z0: INLET.z + IN(3.1), z1: TURRET.z - IN(4.2) },
  ],
  ledges: [
    {
      x0: MM(ROLLER[0] - ROLLER_R - 20 + INTAKE.dx + INTAKE.shift[0]),
      y: MM(ROLLER_TOP + INTAKE.shift[1]),
      run: 0.04,
      ride: { key: 'intake0', dx: -MM(INTAKE.shift[0]), dy: -MM(INTAKE.shift[1]) },
    },
  ],
  ramps: [],
  columns: [{ x: TURRET.x, z: TURRET.z, r: RING_R + IN(0.4), y0: DECK - 0.01, y1: H + 0.1 }],
  inlet: { x: INLET.x, z: INLET.z, r: 0.03 },
  spawn: [IN(3), DECK + IN(4), -IN(3)],
  pack: 0.93,
};

const mech: RebuiltMech = {
  intakes: [INTAKE.spec],
  hopper: { bins: [], feed: [INLET.x, DECK, INLET.z], capacity: Infinity, flow: 2.0, pack: 0.93, pile: PILE },
  feeder: { lanes: 1, laneSpacing: 0, bps: 13 },
  shooter: SHOOTER,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: 0xc9ced4, cross: [-IN(2)], pan: 0x1c1f24 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '1690', numbers: ['left', 'right', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x2a2d31, housing: 0x202327 });
  electronics(m, { deck, battery: [TURRET.x, TURRET.z, Math.PI / 2], batteryFlat: true, pdh: [-IN(5), -IN(3)], rio: [IN(5), IN(2)], radio: [-IN(2), IN(5)], wire: BLUE });

  // Clear hopper walls on aluminum profiles up to the gray top plate, blue LEDs on the edges.
  const clear = tint(0xdfe9f2, 0.2);
  const TOP_T = IN(0.125);
  const x0 = -HL + IN(0.3);
  const x1 = HL - IN(0.5);
  const hz = HW - IN(0.3);
  for (const z of [hz, -hz]) wallXY(R, x0, x1, BUMPER_TOP, H - TOP_T, z, clear);
  wallZY(R, -hz, hz, BUMPER_TOP, H - TOP_T, x0, clear);
  boxEdges(R, x0, x1, BUMPER_TOP, H - TOP_T, -hz, hz, 0xc9ced4, IN(0.8), true);
  const yawG = turretShooterModel(m, SHOOTER, {
    ringR: IN(5.6),
    ring: M.anodized(0x2a2d31),
    gear: M.plastic(0x3a3d42, 0.4),
    plate: M.plastic(0x16181b, 0.45),
    wheel: 0x16181b,
    hood: M.plastic(0x16181b, 0.4),
    width: IN(6.2),
    camera: true,
    chain: true,
    led: BLUE,
    deckY: IN(14.6),
    kicker: 0x36b37e,
  });
  // Gray aluminum top plate (CAD-release render): it covers the hopper from the front wall back to the turret and
  // wraps round it in a wide arc, pocketed in spokes and rings from the turret axis. Cut round everything the turret
  // sweeps at the plate (any yaw, any hood angle) + 3/4", and the corner behind the turret with it.
  const sweepR = Math.max(turretSweep(m, yawG, H - TOP_T) + IN(0.75), HW - TURRET.z + IN(0.6), TURRET.x + HL + IN(0.6));
  const top = turretTopPlate(x0, x1, -hz, hz, [TURRET.x, -TURRET.z], sweepR, M.anodized(0xa9aeb5), [sweepR + IN(4.5), sweepR + IN(10.5), sweepR + IN(18), IN(60)], 0.3, IN(0.5), TOP_T);
  top.rotation.x = -Math.PI / 2;
  top.position.y = H - TOP_T;
  R.add(top);
  for (const z of [hz + IN(0.45), -hz - IN(0.45)]) ledBar(R, new THREE.Vector3(x0 + IN(1), H - IN(2.6), z), new THREE.Vector3(x1 - IN(1), H - IN(2.6), z), BLUE, IN(0.3));
  textOn(R, 'KEPLER', IN(9), IN(2.2), -IN(1), IN(10.5), -hz - IN(0.05), Math.PI, '#ffffff');

  // Roller floor of 11 carbon/silicone rollers driving FUEL back.
  rollerFloor(m, R, [HL - IN(1.5), DECK], [-HL + IN(1.5), DECK], W - IN(2.5), 11, 0x2a2c30, IN(0.65));
  // Channel mouth: the powered vertical roller beside the turret base.
  const vr = roller(IN(0.9), IN(8), 0x1b1c1f);
  vr.rotation.x = Math.PI / 2;
  vr.position.set(-HL + IN(2.2), DECK + IN(4.2), INLET.z + IN(3.6));
  R.add(vr);
  m.addRoller('feeder', vr);
  // C ramp (clear) from the mouth back and up into the turret base, two vertical belts on it, and the green
  // bottom/top kickers under the bearing.
  const cr = new THREE.Mesh(new THREE.CylinderGeometry(IN(4), IN(4), IN(6.2), 20, 1, true, Math.PI / 2, Math.PI), tint(0xdfe9f2, 0.3));
  cr.material.side = THREE.DoubleSide;
  cr.rotation.x = Math.PI / 2;
  cr.position.set(-HL + IN(4.2), BALL_Y + IN(3), INLET.z + IN(4.4));
  R.add(cr);
  wallXY(R, -HL + IN(0.6), -HL + IN(5.5), DECK, H - IN(2.2), INLET.z + IN(3.1), clear);
  for (const dz of [IN(1.9), IN(6.9)]) {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(IN(1.1), IN(7.5), IN(1.1)), M.plastic(0x1b1c1f, 0.8));
    belt.position.set(-HL + IN(1.4), BALL_Y + IN(3.2), INLET.z + dz);
    R.add(belt);
  }
  for (const [x, y] of [[-HL + IN(3.2), BALL_Y + IN(1)], [TURRET.x - IN(1.2), IN(12.6)]] as [number, number][]) {
    const k = roller(IN(1.1), IN(4.4), 0x2a2c30, 3, 0x36b37e);
    k.position.set(x, y, TURRET.z - IN(2.4));
    R.add(k);
    m.addRoller('feeder', k);
  }

  // HighTide intake on the wide side (owner).
  const { slide } = INTAKE.build(m, 0);
  // The hopper's front section rides on the slide in front of the head (from the top of the roller up), so the FUEL
  // in the extended hopper section stays behind it (as 2056's front wall). Drawn as Orbit's extending hopper box in
  // the CAD-release render: dark X-braced lattice plates, a wide front plate and a short plate down each side,
  // bolted along their edges.
  const box = M.anodized(0x2a2d32);
  const bw = 2 * (hz - IN(0.35));
  const fx = MM(FRONT_X);
  const by0 = MM(ROLLER_TOP);
  const by1 = IN(17.6);
  const front = xLatticePlate(-bw / 2, bw / 2, by0, by1, box, 3);
  front.rotation.y = Math.PI / 2;
  front.position.x = fx - IN(0.0625);
  slide.add(front);
  for (const z of [bw / 2 + IN(0.0625), -bw / 2 - IN(0.0625)]) {
    const side = xLatticePlate(fx - IN(8), fx, by0, by1, box, 1);
    side.position.z = z;
    slide.add(side);
  }
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const kepler1690 = def2026({
  id: 'kepler-1690',
  teamNumber: '1690',
  teamName: 'Orbit',
  robotName: 'Kepler',
  location: 'Binyamina, Israel',
  archetype: '640° turret trench-runner',
  summary:
    'A low trench-runner: HighTide’s rack-and-pinion compression intake feeds a clear hopper under a gray lattice top plate, its front section a dark lattice box that slides out with the intake; a roller floor drives loose FUEL to a single channel whose C ramp and kickers lift it through the bearing of a corner turret that turns 640° and shoots on the move. Galileo champion.',
  inspiredBy: modeledOn('1690', 'Kepler'),
  mechanisms: [
    { name: 'MK5 swerve', description: '29.5" x 24.5", wide side intakes' },
    { name: 'HighTide intake', description: '4414’s rack-and-pinion compression intake · scoop on the bumper' },
    { name: 'Roller-floor hopper', description: 'Clear walls, lattice top plate · loose FUEL, holds what fits' },
    { name: 'Single-channel feed', description: 'Vertical roller → C ramp belts → kickers up through the turret' },
    { name: '640° turret', description: 'Corner-mounted, energy chain, LED ring' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 10, endgame: 1, defense: 7 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: H,
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
