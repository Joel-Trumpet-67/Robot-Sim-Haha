import type { SeasonDefinition } from '../types';
import * as C from './constants';
import { buildCrescendoField } from './field';
import { NOTE } from './pieces';
import { CrescendoRules } from './rules';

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
  showcasePose: { x: 4.1, y: 1.75, heading: 0.6 },
  buildField: buildCrescendoField,
  poolSize: 8,
  createRules: () => new CrescendoRules(),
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
