import * as THREE from 'three';
import { LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { boltHeads, M, plate, roundedRect } from '../../../robot/parts';
import { bumpers, electronics, frame, swerveConfig, swerveModules } from '../../../robot/kit';
import type { Alliance } from '../../types';
import type { DrumShooter, RebuiltMech, ShooterBase } from '../mechanisms';
import {
  BUMPER_BOTTOM,
  BUMPER_T,
  BUMPER_TOP,
  boxEdges,
  def2026,
  rail,
  drumShooterModel,
  IN,
  intakeModel,
  modeledOn,
  pocketPlate,
  rollerFloor,
  slapdown,
  tint,
  TRENCH_FIT,
  voronoiPlate,
  wallXY,
  wallZY,
} from './common';

/*
 * Team 2910 Jack in the Bot, 2026 "Re•Blitz" — the final (DCMP/Worlds) robot, NOT the early-season
 * "Blitz". Sources: Re•Blitz tech binder + CAD (CD #521705), Behind the Bumpers, Einstein photo.
 *   27.5" x 27" MK5n swerve · front over-the-bumper SLAP-DOWN intake (2" main roller under a 2x2
 *   bash bar, two 1.25" lower rollers) that pushes the one-piece light-tint hopper forward when it
 *   first deploys (latched) and folds back to compact FUEL while shooting · 15° powered roller floor
 *   (10 x 1.25") → indexing roller with nine 2.25" green compliant wheels → 4-wide 4" aluminum drum
 *   with a belt-driven adjustable hood on the hopper side and a 6" brass flywheel. NO turret: the
 *   robot turns to aim and dumps out the back. 30+ (34 max) FUEL/s. No climber ("Won't: Climb").
 */
const L = IN(27.5);
const W = IN(27);
const HL = L / 2;
const SILVER = 0xc4c9cf;
const HOP_FRAME = 0x2c2f34;
const COLORS = { primary: 0x1f6a3a, accent: 0x2fd05a, frame: SILVER };
const drivetrain = swerveConfig(L, W, { driveRatio: 7.03 });

const DRUM: [number, number] = [-HL + IN(3), IN(17)];
const FLOOR_FRONT: [number, number] = [HL - IN(1.75), IN(3.4)];
const FLOOR_BACK: [number, number] = [-IN(3), IN(3.4) + Math.tan((15 * Math.PI) / 180) * (HL - IN(1.75) + IN(3))];

const SHOOTER: DrumShooter & ShooterBase = {
  kind: 'drum',
  yaw: Math.PI,
  drum: DRUM,
  drumR: IN(2),
  feedIn: [
    [FLOOR_BACK[0] - IN(1.5), FLOOR_BACK[1] + IN(2.2)],
    [DRUM[0] + IN(3.6), IN(10.5)],
  ],
  hood: { min: 0.84, max: 1.36, rate: 3.5, stow: 1.36 },
  maxSpeed: 11.5,
  spinUp: 0.55,
  range: 6.4,
};


const mech: RebuiltMech = {
  intakes: [
    {
      side: 1,
      // Pivot inside the front of the frame; folds back over the hopper floor when stowed.
      motion: slapdown([HL - IN(4.25), IN(12)], [HL + BUMPER_T + IN(2.1), IN(3.6)], (150 * Math.PI) / 180),
      width: W - IN(1.5),
      rollerR: IN(1),
      deployTime: 0.32,
      speed: 4.2,
      entry: [
        [-IN(2.5), IN(6.4)],
        [-IN(8.5), IN(7.5)],
      ],
      holdTime: 0.6,
    },
  ],
  hopper: {
    bins: [
      { kind: 'box', x0: FLOOR_BACK[0], x1: FLOOR_FRONT[0], z0: -IN(12.25), z1: IN(12.25), floor0: FLOOR_BACK[1], floor1: FLOOR_FRONT[1], top: IN(21.1) },
      { kind: 'box', x0: FLOOR_FRONT[0], x1: HL + IN(11), z0: -IN(12.25), z1: IN(12.25), floor0: IN(6.3), floor1: IN(6.3), top: IN(21.1) },
    ],
    feed: [FLOOR_BACK[0], FLOOR_BACK[1], 0],
    // Binder target: hold at least 50; the modeled hopper volume packs 45.
    capacity: 45,
    flow: 2.2,
    pack: 0.93,
  },
  feeder: { lanes: 4, laneSpacing: IN(6.05), bps: 32 },
  shooter: SHOOTER,
  expand: 0.45,
  retractToShoot: true,
  climb: 0,
  climbTime: 1,
};

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const R = m.root;
  const deck = frame(m, { length: L, width: W, color: SILVER, cross: [IN(2), -IN(6)], pan: 0x2a2d31 });
  bumpers(m, { length: L, width: W, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '2910', numbers: ['left', 'right', 'back'], split: true });
  swerveModules(m, drivetrain.modules, { style: 'mk5n', wheelR: drivetrain.wheelRadius, hub: 0x3a3f46, housing: 0x1c1f23 });
  electronics(m, { deck, battery: [IN(4), -IN(7), 0], pdh: [-IN(1), IN(7)], rio: [IN(7), IN(6)], radio: [IN(1), -IN(1)], wire: 0x2fd05a });
  const alu = M.anodized(SILVER);

  // Superstructure side plates (pocketed billet) carrying the feeder and shooter tower.
  for (const z of [W / 2 - IN(0.6), -W / 2 + IN(0.6)]) {
    const p = voronoiPlate(
      [
        [-HL + IN(0.5), deck],
        [HL - IN(1), deck],
        [HL - IN(1), IN(8.5)],
        [IN(2), IN(9.5)],
        [-IN(3.5), IN(20.5)],
        [-HL + IN(0.5), IN(20.5)],
      ],
      alu,
      29,
      IN(0.25),
      34,
    );
    p.position.z = z;
    R.add(p);
  }
  // 15° powered roller floor (10 x 1.25" rollers) and the polycarbonate belly shield under it.
  rollerFloor(m, R, FLOOR_FRONT, FLOOR_BACK, W - IN(2.5), 10, 0x24272b, IN(0.625));

  // Shooter tower: 4" drum, hood (hopper side) with 1.5" rollers, 6" brass flywheel, green indexer.
  drumShooterModel(m, SHOOTER, {
    width: W - IN(2.6),
    plate: alu,
    outline: [
      [-DRUM[0] - IN(3.2), deck],
      [-DRUM[0] + IN(2.8), deck],
      [-DRUM[0] + IN(3.2), IN(20.6)],
      [-DRUM[0] - IN(10.5), IN(21)],
      [-DRUM[0] - IN(8.5), IN(8)],
    ],
    drum: 0xb9bec4,
    drumWheels: 6,
    hood: M.plastic(0x1d1f23, 0.35),
    hoodSpan: 1.35,
    hoodRollers: 3,
    hoodRollerColor: 0xc4c9cf,
    flywheel: { r: IN(3), color: 0xc9a55a, side: 1 },
    feeders: [{ at: [-IN(4.2), -IN(7.4)], r: IN(1.12), color: 0x2a2d31, wheels: 9, wheelColor: 0x2fd05a }],
  });

  // Slap-down intake with bash bar (front).
  intakeModel(m, mech.intakes[0], 0, {
    plate: alu,
    roller: 0x2a2d31,
    bash: SILVER,
    extra: [
      { at: [-IN(2.4), -IN(1.3)], r: IN(0.625), color: 0x2a2d31 },
      { at: [-IN(4.6), -IN(1.5)], r: IN(0.625), color: 0x2a2d31 },
    ],
    arm: [
      [-IN(1.4), -IN(1.4)],
      [-IN(1.4), IN(1.5)],
      [IN(6), IN(1.3)],
      [IN(13.2), IN(1.4)],
      [IN(14.6), -IN(0.4)],
      [IN(13.4), -IN(2.2)],
      [IN(6), -IN(1.3)],
    ],
    motorAt: [-IN(6), IN(1.2)],
  });

  // One-piece light-tint hopper: stows over the robot, slides forward on the first deploy (latched).
  const hop = new THREE.Group();
  R.add(hop);
  const lt = tint(0xb8c4cc, 0.28);
  const hx0 = -IN(3.2);
  const hx1 = HL - IN(0.6);
  const hz = IN(12.6);
  const hy0 = IN(9.6);
  const hy1 = IN(21.1);
  const chamfer = IN(3.5);
  for (const z of [hz, -hz]) {
    const wall = plate(
      [
        [hx0, hy0],
        [hx1, hy0],
        [hx1, hy1 - chamfer],
        [hx1 - chamfer, hy1],
        [hx0, hy1],
      ],
      [roundedRect((hx0 + hx1) / 2, hy0 + IN(2), (hx1 - hx0) * 0.6, IN(0.6), IN(0.3), true)],
      IN(0.12),
      lt,
      0,
    );
    wall.position.z = z;
    wall.userData.noShadow = true;
    hop.add(wall);
  }
  wallZY(hop, -hz, hz, hy0, hy1 - chamfer, hx1, lt);
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(hx1 - chamfer - hx0, 2 * hz), lt);
  lid.rotation.x = -Math.PI / 2;
  lid.position.set((hx0 + hx1 - chamfer) / 2, hy1, 0);
  hop.add(lid);
  const ch = new THREE.Mesh(new THREE.PlaneGeometry(chamfer * Math.SQRT2, 2 * hz), lt);
  ch.rotation.set(-Math.PI / 2, Math.PI / 4, 0, 'YXZ');
  ch.position.set(hx1 - chamfer / 2, hy1 - chamfer / 2, 0);
  hop.add(ch);
  // Framing (binder CAD renders and the Einstein photo): dark flat bar bolted along every panel edge,
  // the chamfer and the back of the side panels included. Assumed: 0.6" bar, bolts about every 2".
  boxEdges(hop, hx0, hx1, hy0, hy1 - chamfer, -hz, hz, HOP_FRAME, IN(0.6), false);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const z of [hz, -hz]) {
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(hx1 - chamfer - hx0, IN(0.6), IN(0.6)), M.tube(HOP_FRAME));
    r1.position.set((hx0 + hx1 - chamfer) / 2, hy1, z);
    hop.add(r1);
    rail(hop, V(hx1, hy1 - chamfer, z), V(hx1 - chamfer, hy1, z), HOP_FRAME, IN(0.6), IN(0.6));
    rail(hop, V(hx0, hy1 - chamfer, z), V(hx0, hy1, z), HOP_FRAME, IN(0.6), IN(0.6));
  }
  rail(hop, V(hx1 - chamfer, hy1, -hz), V(hx1 - chamfer, hy1, hz), HOP_FRAME, IN(0.6), IN(0.6));
  const outline: [number, number][] = [[hx0, hy0], [hx1, hy0], [hx1, hy1 - chamfer], [hx1 - chamfer, hy1], [hx0, hy1]];
  const bolts: THREE.Vector3[] = [];
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / IN(2)));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      for (const z of [hz, -hz]) bolts.push(V(ax + (bx - ax) * t, ay + (by - ay) * t, z + Math.sign(z) * IN(0.34)));
    }
  });
  hop.add(boltHeads(bolts, IN(0.12), IN(0.08), M.anodized(0x18191c)));
  const slide = mech.expand ? HL + IN(11) - hx1 : 0;
  m.addDriver('expand', (e) => (hop.position.x = e * slide));

  // Front bash-bar reinforcement (1x0.5) and tower cross bars.
  const back = pocketPlate(-hz, hz, IN(3), IN(9), alu, 4, 1);
  back.rotation.y = Math.PI / 2;
  back.position.x = -HL + IN(0.4);
  R.add(back);
  wallXY(R, -HL + IN(1), -IN(3.5), IN(9), IN(20), W / 2 - IN(1.1), lt);
  wallXY(R, -HL + IN(1), -IN(3.5), IN(9), IN(20), -W / 2 + IN(1.1), lt);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const reblitz2910 = def2026({
  id: 'reblitz-2910',
  teamNumber: '2910',
  teamName: 'Jack in the Bot',
  robotName: 'Re•Blitz',
  location: 'Mill Creek, WA',
  archetype: '4-wide dumper (final Worlds version)',
  summary:
    'Rebuilt in three weeks from the early "Blitz": a slap-down intake fills a one-piece hopper, a 15° roller floor feeds a 4-wide drum and the robot dumps 30+ FUEL a second out the back. #1 seed on Newton, Einstein finalist.',
  inspiredBy: modeledOn('2910', 'Re•Blitz'),
  mechanisms: [
    { name: 'MK5n swerve', description: '27.5" x 27", R1' },
    { name: 'Slap-down intake', description: '2" roller + bash bar, 4 FUEL wide' },
    { name: 'Deploying hopper', description: 'Pushed out by the intake, latched' },
    { name: '15° roller floor', description: '10 rollers + green indexer wheels' },
    { name: '4-wide drum dumper', description: 'Adjustable hood · no turret · 30+ FUEL/s' },
  ],
  ratings: { speed: 9, scoring: 10, auto: 9, endgame: 1, defense: 9 },
  drivetrain,
  frameLength: L,
  frameWidth: W,
  height: TRENCH_FIT,
  mass: 122 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech,
});
