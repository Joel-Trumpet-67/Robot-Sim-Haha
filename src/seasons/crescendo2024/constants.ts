/**
 * 2024 CRESCENDO field geometry (field coordinates, meters; WPILib convention with the
 * blue alliance wall at x = 0). Values follow the 2024 game manual / field drawings where
 * known and are rounded approximations otherwise; each is named so it can be refined
 * without touching any other code.
 */
import { inches } from '../../util/units';

export const FIELD_LENGTH = 16.541; // 54' 3"
export const FIELD_WIDTH = 8.211; // 26' 11"
export const CENTER_X = FIELD_LENGTH / 2;

export const SPEAKER_Y = 5.548;
export const SPEAKER_OPENING_WIDTH = inches(41.375);
export const SPEAKER_OPENING_LOW = inches(78); // lower lip height
export const SPEAKER_OPENING_HIGH = inches(82.875); // front edge of the hood
export const SPEAKER_HOOD_DEPTH = inches(18);
export const SPEAKER_TOP = 2.6;

/** SUBWOOFER: hexagonal base below the speaker (approximation). */
export const SUBWOOFER_DEPTH = inches(36.125);
export const SUBWOOFER_FRONT_HALF = 0.48;
export const SUBWOOFER_WALL_HALF = 1.0;
export const SUBWOOFER_HEIGHT = 0.48;

export const AMP_X = inches(72.455);
export const AMP_WIDTH = 0.61;
export const AMP_DEPTH = 0.12;
export const AMP_HEIGHT = 1.32;

export const STARTING_LINE_X = inches(76.1);
export const WING_LINE_X = inches(231.2);

/** STAGE: three legs on a triangle around the core. */
export const STAGE_CENTER_X = 4.88;
export const STAGE_CENTER_Y = 4.105;
export const STAGE_LEG_RADIUS = 1.62;
export const STAGE_LEG_SIZE = 0.26;
export const STAGE_TOP = 1.95;
export const STAGE_TRUSS_DEPTH = 0.22;
export const STAGE_CORE_BOTTOM = inches(28.25);
export const STAGE_CORE_RADIUS = 0.42;
export const CHAIN_LOW_POINT = inches(28.25);

/** SOURCE: angled corners at the y = 0 side of each alliance wall. */
export const SOURCE_CUT_X = 1.65;
export const SOURCE_CUT_Y = 0.95;

/** Driver station centers along the blue wall, station 1 first (driver's left = +y). */
export const DRIVER_STATION_YS = [6.85, 4.1, 1.75];

export const ALLIANCE_WALL_HEIGHT = 1.98;
export const GUARDRAIL_HEIGHT = 0.51;

/** NOTE game piece: 14" OD, 10" ID, 2" thick foam ring. */
export const NOTE_OUTER_R = inches(7);
export const NOTE_INNER_R = inches(5);
export const NOTE_THICKNESS = inches(2);
export const NOTE_MASS = 0.235;

export const WING_NOTE_X = 2.896;
export const WING_NOTE_YS = [4.105, 5.553, 7.001];
export const CENTER_NOTE_YS = [0.753, 2.429, 4.105, 5.781, 7.457];

/** Mirror a blue-side x coordinate to the red side (CRESCENDO is mirror-symmetric in x). */
export const mirrorX = (x: number) => FIELD_LENGTH - x;
