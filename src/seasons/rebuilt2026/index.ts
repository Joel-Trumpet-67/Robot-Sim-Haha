import type { RobotDefinition } from '../../robot/types';
import type { AutoRoutine, Pose2d, SeasonDefinition } from '../types';
import * as C from './constants';
import { buildRebuiltField, bumpLanes } from './field';
import { RebuiltMechanisms, type RebuiltMech } from './mechanisms';
import { FUEL } from './pieces';
import { RebuiltRules } from './rules';
import { chunk7769 } from './robots/chunk7769';
import { icarus5000 } from './robots/icarus5000';
import { kepler1690 } from './robots/kepler1690';
import { limestone1678 } from './robots/limestone1678';
import { madtown1323 } from './robots/madtown1323';
import { measures2056 } from './robots/measures2056';
import { overload254 } from './robots/overload254';
import { reblitz2910 } from './robots/reblitz2910';
import { ripcurrent4414 } from './robots/ripcurrent4414';
import { roman6329 } from './robots/roman6329';

const L = C.FIELD_LENGTH;
const W = C.FIELD_WIDTH;
const CY = C.CENTER_Y;
const rotPose = (p: Pose2d): Pose2d => ({ x: L - p.x, y: W - p.y, heading: p.heading + Math.PI });
const climbs = (r: RobotDefinition) => (r.mech as RebuiltMech).climb > 0;
/** Scoring autos need a shooter (a robot being rebuilt subsystem by subsystem may not have one yet). */
const shoots = (r: RobotDefinition) => !!(r.mech as RebuiltMech).shooter;
const LANE_Y = (bumpLanes()[1][0] + bumpLanes()[1][1]) / 2;

const autos: AutoRoutine[] = [
  {
    id: 'preload',
    name: 'Preload',
    description: 'Empty the 8 preloaded FUEL into the HUB.',
    start: { x: 2.9, y: CY + 1.3, heading: 0 },
    requires: shoots,
    steps: [{ kind: 'score', hold: 4 }],
  },
  {
    id: 'depot',
    name: 'Depot Run',
    description: 'Preload, then sweep the DEPOT and shoot again.',
    start: { x: 3.4, y: CY + 1.3, heading: 0 },
    requires: shoots,
    steps: [
      { kind: 'score', hold: 3 },
      { kind: 'drive', x: 1.5, y: C.DEPOT_Y, heading: Math.PI, timeout: 3 },
      { kind: 'drive', x: 1.0, y: C.DEPOT_Y + 0.35, heading: Math.PI, intake: true, maxSpeed: 1.2, timeout: 2 },
      { kind: 'drive', x: 1.0, y: C.DEPOT_Y - 0.35, heading: Math.PI, intake: true, maxSpeed: 1.2, timeout: 2 },
      { kind: 'drive', x: 2.9, y: CY + 1.2, heading: 0, timeout: 3 },
      { kind: 'score', hold: 4.5 },
    ],
  },
  {
    id: 'neutral',
    name: 'Neutral Raid',
    description: 'Preload, cross the BUMP, harvest the NEUTRAL ZONE, and come back to shoot.',
    start: { x: 3.4, y: LANE_Y, heading: 0 },
    requires: shoots,
    steps: [
      { kind: 'score', hold: 2.5 },
      { kind: 'drive', x: 6.0, y: LANE_Y, heading: 0, timeout: 3 },
      { kind: 'drive', x: 7.5, y: LANE_Y - 0.6, heading: 0, intake: true, maxSpeed: 1.8, timeout: 3 },
      { kind: 'drive', x: 6.0, y: LANE_Y, heading: 0, intake: true, timeout: 3 },
      { kind: 'drive', x: 3.1, y: LANE_Y, heading: 0, timeout: 3 },
      { kind: 'score', hold: 4 },
    ],
  },
  {
    id: 'tower',
    name: 'Preload + TOWER L1',
    description: 'Shoot the preload, then climb the TOWER for 15 AUTO points.',
    start: { x: 3.4, y: CY - 1.4, heading: 0 },
    requires: (r) => climbs(r) && shoots(r),
    steps: [
      { kind: 'score', hold: 3 },
      { kind: 'drive', x: C.RUNG_X + 0.52, y: C.TOWER_Y, heading: Math.PI, timeout: 4 },
      { kind: 'climb' },
      { kind: 'wait', seconds: 4 },
    ],
  },
];

export const rebuilt2026: SeasonDefinition = {
  id: 'rebuilt-2026',
  year: 2026,
  name: 'REBUILT',
  tagline: 'Feed FUEL into your HUB while it is ACTIVE, then climb the TOWER.',
  field: { length: L, width: W },
  timing: { auto: 20, transition: 3, teleop: 140, endgame: 30 },
  pieceTypes: { fuel: FUEL },
  driverStations: {
    blue: C.DRIVER_STATIONS_Y.map((y) => ({ x: -1.0, y })),
    red: C.DRIVER_STATIONS_Y.map((y) => ({ x: L + 1.0, y: W - y })),
  },
  allianceForward: { blue: 0, red: Math.PI },
  startPoses: {
    blue: [
      { x: 3.55, y: CY + 1.5, heading: 0 },
      { x: 3.35, y: CY, heading: 0 },
      { x: 3.55, y: CY - 1.5, heading: 0 },
    ],
    red: [
      { x: 3.55, y: CY + 1.5, heading: 0 },
      { x: 3.35, y: CY, heading: 0 },
      { x: 3.55, y: CY - 1.5, heading: 0 },
    ].map(rotPose),
  },
  // Neutral zone between the blue BUMP and the FUEL block; the camera sways over the FUEL and looks
  // back at the robot with the blue HUB and alliance wall behind it.
  showcasePose: { x: 6.25, y: CY + 1.35, heading: 0.6 },
  showcaseView: { yaw: 0, sweep: 0.55 },
  buildField: buildRebuiltField,
  poolSize: 48,
  preload: { type: 'fuel', count: 8 },
  createRules: () => new RebuiltRules(),
  // The ten 2026 robots of the owner's reference pack (docs/ROBOT_REFERENCES.md).
  robots: [ripcurrent4414, overload254, chunk7769, madtown1323, measures2056, kepler1690, limestone1678, reblitz2910, roman6329, icarus5000],
  createMechanisms: (r) => new RebuiltMechanisms(r.mech as RebuiltMech, r.frameLength / 2 + r.bumperThickness + 0.02, r.height),
  forAlliance: (p, a) => (a === 'blue' ? p : rotPose(p)),
  autos,
  levelLabels: ['L1', 'L2', 'L3'],
  controls: [
    ['Space', 'Intake FUEL'],
    ['K', 'Shoot into your HUB (hold)'],
    ['J', 'Pass FUEL to your zone'],
    ['L', 'Climb the TOWER'],
    ['1–3', 'TOWER level'],
  ],
  minimap: [
    { fill: 'rgba(47,116,255,0.8)', poly: [[C.HUB_X - C.HUB_SIZE / 2, CY - C.HUB_SIZE / 2], [C.HUB_X + C.HUB_SIZE / 2, CY - C.HUB_SIZE / 2], [C.HUB_X + C.HUB_SIZE / 2, CY + C.HUB_SIZE / 2], [C.HUB_X - C.HUB_SIZE / 2, CY + C.HUB_SIZE / 2]] },
    { fill: 'rgba(255,59,59,0.8)', poly: [[L - C.HUB_X - C.HUB_SIZE / 2, CY - C.HUB_SIZE / 2], [L - C.HUB_X + C.HUB_SIZE / 2, CY - C.HUB_SIZE / 2], [L - C.HUB_X + C.HUB_SIZE / 2, CY + C.HUB_SIZE / 2], [L - C.HUB_X - C.HUB_SIZE / 2, CY + C.HUB_SIZE / 2]] },
    ...[C.HUB_X, L - C.HUB_X].flatMap((x) =>
      [
        [0, C.TRENCH_W],
        [W - C.TRENCH_W, W],
      ].map(([y0, y1]) => ({ fill: 'rgba(150,150,160,0.45)', poly: [[x - C.TRENCH_D / 2, y0], [x + C.TRENCH_D / 2, y0], [x + C.TRENCH_D / 2, y1], [x - C.TRENCH_D / 2, y1]] as [number, number][] })),
    ),
  ],
  initialPieces() {
    const pieces = [];
    const h = C.FUEL_R + 0.003;
    const sp = 0.165;
    const nx = Math.floor(C.NEUTRAL_FUEL_DX / sp) + 1;
    const ny = Math.floor(C.NEUTRAL_FUEL_DY / sp) + 1;
    // Dispersed per the manual: a roughly uniform block (2" gaps), not a perfect grid.
    let seed = 7;
    const jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.02;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) pieces.push({ type: 'fuel', x: C.CENTER_X - ((nx - 1) * sp) / 2 + i * sp + jitter(), y: CY - ((ny - 1) * sp) / 2 + j * sp + jitter(), h });
    for (const red of [false, true]) {
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 6; j++) {
          let [x, y] = [0.1 + i * 0.155, C.DEPOT_Y - 0.4 + j * 0.16];
          if (red) [x, y] = C.rot(x, y);
          pieces.push({ type: 'fuel', x, y, h });
        }
      }
    }
    return pieces;
  },
};
