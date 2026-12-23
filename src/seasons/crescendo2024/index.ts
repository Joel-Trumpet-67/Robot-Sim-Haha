import type { RobotDefinition } from '../../robot/types';
import type { AutoRoutine, Pose2d, SeasonDefinition } from '../types';
import * as C from './constants';
import { buildCrescendoField, stageLegs } from './field';
import { CrescendoMechanisms, type CrescendoMech } from './mechanisms';
import { NOTE } from './pieces';
import { CrescendoRules } from './rules';
import { beachbots294 } from './robots/beachbots294';
import { bit9432 } from './robots/bit9432';
import { gearheads1189 } from './robots/gearheads1189';
import { highrollers987 } from './robots/highrollers987';
import { madtown1323 } from './robots/madtown1323';
import { mechadv6328 } from './robots/mechadv6328';
import { opr2056 } from './robots/opr2056';
import { orbit1690 } from './robots/orbit1690';
import { robolancers321 } from './robots/robolancers321';
import { scream4522 } from './robots/scream4522';
import { vortex254 } from './robots/vortex254';

const SUB: Pose2d = { x: 1.35, y: C.SPEAKER_Y, heading: 0 };
const W = C.WING_NOTE_X;
const range = (min: number) => (r: RobotDefinition) => (r.mech as CrescendoMech).shooter.range >= min;

/** Autonomous routines (blue coordinates; mirrored for red). Intakes are on the robots' fronts. */
const autos: AutoRoutine[] = [
  {
    id: 'leave',
    name: 'Leave',
    description: 'Drive out of the starting zone for LEAVE points.',
    start: SUB,
    steps: [
      { kind: 'wait', seconds: 0.5 },
      { kind: 'drive', x: 3.2, y: C.SPEAKER_Y, heading: 0 },
    ],
  },
  {
    id: 'preload-leave',
    name: 'Preload + Leave',
    description: 'Score the preload from the SUBWOOFER, then leave.',
    start: SUB,
    steps: [
      { kind: 'score', timeout: 3 },
      { kind: 'drive', x: 3.2, y: C.SPEAKER_Y + 0.3, heading: 0 },
    ],
  },
  {
    id: 'two-note',
    name: '2-Note Center',
    description: 'Preload, then the center wing NOTE.',
    start: SUB,
    requires: range(2.6),
    steps: [
      { kind: 'score', timeout: 3 },
      { kind: 'drive', x: W + 0.15, y: C.SPEAKER_Y, heading: 0, intake: true, until: 'holding', timeout: 4 },
      { kind: 'score', timeout: 3 },
    ],
  },
  {
    id: 'four-note',
    name: '4-Note Wing',
    description: 'Preload plus all three wing NOTES, shooting from the wing.',
    start: SUB,
    requires: range(3.5),
    steps: [
      { kind: 'score', timeout: 2.5 },
      { kind: 'drive', x: W - 0.9, y: 4.105, heading: 0, maxSpeed: 3.5, timeout: 3 },
      { kind: 'drive', x: W + 0.15, y: 4.105, heading: 0, intake: true, until: 'holding', timeout: 3 },
      { kind: 'score', timeout: 2.5 },
      { kind: 'drive', x: W - 0.9, y: 5.553, heading: 0, maxSpeed: 3.5, timeout: 3 },
      { kind: 'drive', x: W + 0.15, y: 5.553, heading: 0, intake: true, until: 'holding', timeout: 3 },
      { kind: 'score', timeout: 2.5 },
      { kind: 'drive', x: W - 0.9, y: 7.0, heading: 0, maxSpeed: 3.5, timeout: 3 },
      { kind: 'drive', x: W + 0.15, y: 7.0, heading: 0, intake: true, until: 'holding', timeout: 3 },
      { kind: 'score', timeout: 2.5 },
    ],
  },
  {
    id: 'center-raid',
    name: 'Center Raid',
    description: 'Preload, then race to the CENTER LINE and bring back two NOTES.',
    start: { x: 1.3, y: 6.9, heading: 0 },
    requires: range(5.5),
    steps: [
      { kind: 'score', timeout: 2.5 },
      { kind: 'drive', x: 6.5, y: 7.35, heading: 0, timeout: 3 },
      { kind: 'drive', x: C.CENTER_X + 0.2, y: 7.457, heading: 0, intake: true, until: 'holding', timeout: 3 },
      { kind: 'drive', x: 5.0, y: 6.6, heading: 0, timeout: 3 },
      { kind: 'score', timeout: 2.5 },
      { kind: 'drive', x: 7.0, y: 6.2, heading: -0.3, timeout: 3 },
      { kind: 'drive', x: C.CENTER_X + 0.2, y: 5.781, heading: 0, intake: true, until: 'holding', timeout: 3 },
      { kind: 'drive', x: 5.0, y: 6.4, heading: 0, timeout: 3 },
      { kind: 'score', timeout: 2.5 },
    ],
  },
];

export const crescendo2024: SeasonDefinition = {
  id: 'crescendo-2024',
  year: 2024,
  name: 'CRESCENDO',
  tagline: 'Score NOTES in the SPEAKER and AMP, then get ONSTAGE.',
  field: { length: C.FIELD_LENGTH, width: C.FIELD_WIDTH },
  timing: { auto: 15, transition: 3, teleop: 135, endgame: 20 },
  pieceTypes: { note: NOTE },
  driverStations: {
    // Station 1 is on the driver's left. Drivers stand ~1 m behind the alliance wall.
    blue: C.DRIVER_STATION_YS.map((y) => ({ x: -1.0, y })),
    red: [...C.DRIVER_STATION_YS].reverse().map((y) => ({ x: C.FIELD_LENGTH + 1.0, y })),
  },
  allianceForward: { blue: 0, red: Math.PI },
  startPoses: {
    // Index = driver station. Station 2 starts against the SUBWOOFER.
    blue: [
      { x: 1.3, y: 6.9, heading: 0 },
      { x: 1.35, y: C.SPEAKER_Y, heading: 0 },
      { x: 1.3, y: 2.6, heading: 0 },
    ],
    red: [
      { x: C.mirrorX(1.3), y: 2.6, heading: Math.PI },
      { x: C.mirrorX(1.35), y: C.SPEAKER_Y, heading: Math.PI },
      { x: C.mirrorX(1.3), y: 6.9, heading: Math.PI },
    ],
  },
  // Open carpet between the wing line and the center line; the camera sways in from the center-line
  // NOTES with the blue STAGE and alliance wall behind the robot.
  showcasePose: { x: 6.6, y: 1.6, heading: 0.6 },
  showcaseView: { yaw: 0, sweep: 0.5 },
  buildField: buildCrescendoField,
  poolSize: 8,
  preload: { type: 'note', count: 1 },
  createRules: () => new CrescendoRules(),
  // Championship 2024: Daly winners, Einstein finalists, then other Einstein robots.
  robots: [orbit1690, scream4522, bit9432, robolancers321, vortex254, madtown1323, beachbots294, gearheads1189, mechadv6328, opr2056, highrollers987],
  createMechanisms: (r) => new CrescendoMechanisms(r.mech as CrescendoMech),
  // CRESCENDO is mirror-symmetric across the center line.
  forAlliance: (p, a) => (a === 'blue' ? p : { x: C.mirrorX(p.x), y: p.y, heading: Math.PI - p.heading }),
  autos,
  minimap: [
    { fill: 'rgba(47,116,255,0.35)', poly: stageLegs('blue') },
    { fill: 'rgba(255,59,59,0.35)', poly: stageLegs('red') },
    { fill: 'rgba(47,116,255,0.8)', poly: [[0, C.SPEAKER_Y - 1], [C.SUBWOOFER_DEPTH, C.SPEAKER_Y - 0.48], [C.SUBWOOFER_DEPTH, C.SPEAKER_Y + 0.48], [0, C.SPEAKER_Y + 1]] },
    { fill: 'rgba(255,59,59,0.8)', poly: [[C.FIELD_LENGTH, C.SPEAKER_Y - 1], [C.FIELD_LENGTH - C.SUBWOOFER_DEPTH, C.SPEAKER_Y - 0.48], [C.FIELD_LENGTH - C.SUBWOOFER_DEPTH, C.SPEAKER_Y + 0.48], [C.FIELD_LENGTH, C.SPEAKER_Y + 1]] },
    { fill: 'rgba(47,116,255,0.8)', poly: [[C.AMP_X - 0.3, C.FIELD_WIDTH], [C.AMP_X + 0.3, C.FIELD_WIDTH], [C.AMP_X + 0.3, C.FIELD_WIDTH - 0.2], [C.AMP_X - 0.3, C.FIELD_WIDTH - 0.2]] },
    { fill: 'rgba(255,59,59,0.8)', poly: [[C.mirrorX(C.AMP_X) - 0.3, C.FIELD_WIDTH], [C.mirrorX(C.AMP_X) + 0.3, C.FIELD_WIDTH], [C.mirrorX(C.AMP_X) + 0.3, C.FIELD_WIDTH - 0.2], [C.mirrorX(C.AMP_X) - 0.3, C.FIELD_WIDTH - 0.2]] },
  ],
  controls: [
    ['Space', 'Intake NOTE'],
    ['K', 'Aim + shoot (SPEAKER / AMP)'],
    ['J', 'Lob pass to your wing'],
    ['L', 'Climb / release (STAGE chain)'],
    ['K', 'While hanging: score TRAP'],
  ],
  initialPieces() {
    const h = C.NOTE_THICKNESS / 2 + 0.002;
    const pieces = [];
    for (const y of C.WING_NOTE_YS) {
      pieces.push({ type: 'note', x: C.WING_NOTE_X, y, h });
      pieces.push({ type: 'note', x: C.mirrorX(C.WING_NOTE_X), y, h });
    }
    for (const y of C.CENTER_NOTE_YS) pieces.push({ type: 'note', x: C.CENTER_X, y, h });
    return pieces;
  },
};
