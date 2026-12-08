import type { RobotDefinition } from '../../robot/types';
import type { AutoRoutine, Pose2d, SeasonDefinition } from '../types';
import * as C from './constants';
import { buildReefscapeField, hexPoints } from './field';
import { reefAlgae } from './geometry';
import { ReefscapeMechanisms, type ReefMech } from './mechanisms';
import { ALGAE, CORAL } from './pieces';
import { ReefscapeRules } from './rules';
import { alphadogs4946 } from './robots/alphadogs4946';
import { fabricators5166 } from './robots/fabricators5166';
import { hightide4414 } from './robots/hightide4414';
import { jack2910 } from './robots/jack2910';
import { madtown1323 } from './robots/madtown1323';
import { maverick4272 } from './robots/maverick4272';
import { nashoba1768 } from './robots/nashoba1768';
import { opr2056 } from './robots/opr2056';
import { orbit1690 } from './robots/orbit1690';
import { panthers5026 } from './robots/panthers5026';
import { robonauts118 } from './robots/robonauts118';
import { venom8044 } from './robots/venom8044';

const L = C.FIELD_LENGTH;
const W = C.FIELD_WIDTH;
const SX = C.STARTING_LINE_X;
const rotPose = (p: Pose2d): Pose2d => ({ x: L - p.x, y: W - p.y, heading: p.heading + Math.PI });
const canL4 = (r: RobotDefinition) => (r.mech as ReefMech).levels.includes(4);
/** Approach pose in front of blue REEF face k (robot facing the face). */
const face = (k: number, extra = 0.55): Pose2d => {
  const ang = Math.PI + (k * Math.PI) / 3;
  const r = C.REEF_APOTHEM + 0.45 + extra;
  return { x: C.REEF_X + Math.cos(ang) * r, y: C.CENTER_Y + Math.sin(ang) * r, heading: ang + Math.PI };
};
/** Blue upper CORAL STATION: robot facing the chute. */
const STATION: Pose2d = { x: 1.35, y: W - 1.29, heading: 2.2 };

const autos: AutoRoutine[] = [
  {
    id: 'leave',
    name: 'Leave',
    description: 'Drive off the starting line toward the REEF.',
    start: { x: SX, y: C.CENTER_Y, heading: Math.PI },
    steps: [
      { kind: 'wait', seconds: 0.5 },
      { kind: 'drive', x: SX - 1.2, y: C.CENTER_Y, heading: Math.PI },
    ],
  },
  {
    id: 'one-l1',
    name: '1 CORAL · L1',
    description: 'Drop the preload in the trough of the facing REEF side.',
    start: { x: SX, y: C.CENTER_Y, heading: Math.PI },
    requires: (r) => (r.mech as ReefMech).levels.includes(1),
    steps: [
      { kind: 'drive', ...face(3), timeout: 3 },
      { kind: 'score', level: 1, timeout: 4 },
      { kind: 'drive', ...face(3, 1.0), timeout: 2 },
    ],
  },
  {
    id: 'one-l4',
    name: '1 CORAL · L4',
    description: 'Score the preload on L4 of the facing REEF side.',
    start: { x: SX, y: C.CENTER_Y, heading: Math.PI },
    requires: canL4,
    steps: [
      { kind: 'drive', ...face(3), timeout: 3 },
      { kind: 'score', level: 4, timeout: 4 },
      { kind: 'drive', ...face(3, 1.0), timeout: 2 },
    ],
  },
  {
    id: 'two-l4',
    name: '2 CORAL · L4',
    description: 'Preload on L4, then a CORAL STATION run for a second L4.',
    start: { x: SX, y: C.CENTER_Y + 1.9, heading: Math.PI },
    requires: canL4,
    steps: [
      { kind: 'drive', ...face(4), timeout: 3 },
      { kind: 'score', level: 4, timeout: 3.5 },
      { kind: 'drive', ...STATION, intake: true, until: 'holding', timeout: 5 },
      { kind: 'intake', timeout: 2.5 },
      { kind: 'drive', ...face(5), timeout: 3 },
      { kind: 'score', level: 4, timeout: 3.5 },
    ],
  },
  {
    id: 'three-coral',
    name: '3 CORAL · L4',
    description: 'Two CORAL STATION runs. Only the fastest robots finish in 15 s.',
    start: { x: SX, y: C.CENTER_Y + 1.9, heading: Math.PI },
    requires: (r) => canL4(r) && (r.mech as ReefMech).elevator.speed >= 2.6,
    steps: [
      { kind: 'drive', ...face(4), timeout: 3 },
      { kind: 'score', level: 4, timeout: 3 },
      { kind: 'drive', ...STATION, intake: true, until: 'holding', timeout: 4 },
      { kind: 'intake', timeout: 2 },
      { kind: 'drive', ...face(5), timeout: 3 },
      { kind: 'score', level: 4, timeout: 3 },
      { kind: 'drive', ...STATION, intake: true, until: 'holding', timeout: 4 },
      { kind: 'intake', timeout: 2 },
      { kind: 'drive', ...face(5), timeout: 3 },
      { kind: 'score', level: 4, timeout: 3 },
    ],
  },
];

export const reefscape2025: SeasonDefinition = {
  id: 'reefscape-2025',
  year: 2025,
  name: 'REEFSCAPE',
  tagline: 'Build the REEF with CORAL, clear the ALGAE, and climb the BARGE.',
  field: { length: L, width: W },
  timing: { auto: 15, transition: 3, teleop: 135, endgame: 20 },
  pieceTypes: { coral: CORAL, algae: ALGAE },
  driverStations: {
    blue: [C.CENTER_Y + 2.2, C.CENTER_Y, C.CENTER_Y - 2.2].map((y) => ({ x: -1.0, y })),
    red: [C.CENTER_Y - 2.2, C.CENTER_Y, C.CENTER_Y + 2.2].map((y) => ({ x: L + 1.0, y })),
  },
  allianceForward: { blue: 0, red: Math.PI },
  startPoses: {
    blue: [C.CENTER_Y + 1.9, C.CENTER_Y, C.CENTER_Y - 1.9].map((y) => ({ x: SX, y, heading: Math.PI })),
    red: [C.CENTER_Y + 1.9, C.CENTER_Y, C.CENTER_Y - 1.9].map((y) => rotPose({ x: SX, y, heading: Math.PI })),
  },
  // Beside the blue PROCESSOR; the camera sways on the REEF side (clear of the BARGE truss, which
  // hangs at camera height) and looks toward the BARGE.
  showcasePose: { x: 6.7, y: 1.4, heading: Math.PI - 0.6 },
  showcaseView: { yaw: Math.PI, sweep: 0.5 },
  buildField: buildReefscapeField,
  poolSize: 24,
  preload: { type: 'coral', count: 1 },
  createRules: () => new ReefscapeRules(),
  // Championship 2025: Newton winners, Johnson finalists, then other division captains.
  robots: [madtown1323, jack2910, maverick4272, panthers5026, orbit1690, hightide4414, fabricators5166, opr2056, robonauts118, nashoba1768, alphadogs4946, venom8044],
  createMechanisms: (r) => new ReefscapeMechanisms(r.mech as ReefMech, r.frameLength / 2 + r.bumperThickness + 0.02, r.drivetrain.kind === 'swerve'),
  // REEFSCAPE is rotationally symmetric about the field center.
  forAlliance: (p, a) => (a === 'blue' ? p : rotPose(p)),
  autos,
  levelLabels: ['L1', 'L2', 'L3', 'L4'],
  controls: [
    ['Space', 'Intake (station · ground · REEF ALGAE)'],
    ['K', 'Score: auto-aligns to REEF / PROCESSOR / NET'],
    ['1–4', 'CORAL level'],
    ['T', 'Switch CORAL ↔ ALGAE'],
    ['J', 'Eject'],
    ['L', 'Climb a CAGE'],
  ],
  minimap: [
    { fill: 'rgba(47,116,255,0.45)', poly: hexPoints(C.REEF_X, C.CENTER_Y, C.REEF_APOTHEM, Math.PI) },
    { fill: 'rgba(255,59,59,0.45)', poly: hexPoints(L - C.REEF_X, C.CENTER_Y, C.REEF_APOTHEM, 0) },
    { fill: 'rgba(200,200,210,0.35)', poly: [[C.CENTER_X - C.BARGE_DEPTH / 2, 0], [C.CENTER_X + C.BARGE_DEPTH / 2, 0], [C.CENTER_X + C.BARGE_DEPTH / 2, W], [C.CENTER_X - C.BARGE_DEPTH / 2, W]] },
  ],
  initialPieces() {
    const pieces = [];
    // CORAL MARKS: upright CORAL with an ALGAE balanced on top (3 per alliance side).
    for (const dy of [-C.CORAL_MARK_DY, 0, C.CORAL_MARK_DY]) {
      for (const red of [false, true]) {
        let [x, y] = [C.CORAL_MARK_X, C.CENTER_Y + dy];
        if (red) [x, y] = C.rot(x, y);
        pieces.push({ type: 'coral', x, y, h: C.CORAL_LENGTH / 2 + 0.002 });
        pieces.push({ type: 'algae', x, y, h: C.CORAL_LENGTH + C.ALGAE_R - 0.006 });
      }
    }
    // ALGAE staged on both REEFS (fixed in place until a robot removes them).
    for (const a of ['blue', 'red'] as const) {
      for (let k = 0; k < 6; k++) {
        const ra = reefAlgae(a, k);
        pieces.push({ type: 'algae', x: ra.pos.x, y: ra.pos.y, h: ra.pos.h, pinned: true, tag: `ralgae:${a}:${k}:${ra.level}` });
      }
    }
    return pieces;
  },
};
