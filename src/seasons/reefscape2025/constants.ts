/**
 * 2025 REEFSCAPE field geometry (field coordinates, meters, WPILib convention: blue alliance
 * wall at x = 0). Values from the 2025 game manual where stated (see docs/RESEARCH.md);
 * positions the manual only shows in drawings are estimates and named so they can be refined.
 * The field is rotationally symmetric: red = blue rotated 180° about the field center.
 */
import { inches } from '../../util/units';

export const FIELD_LENGTH = 17.548;
export const FIELD_WIDTH = 8.052;
export const CENTER_X = FIELD_LENGTH / 2;
export const CENTER_Y = FIELD_WIDTH / 2;

// REEF ----------------------------------------------------------------------------------------
export const REEF_X = 4.489; // blue reef center
export const REEF_APOTHEM = inches(65.5) / 2; // base, across flats / 2
export const REEF_ZONE_APOTHEM = inches(93.5) / 2;
export const BRANCH_SPACING = inches(13); // pipe center to center on a face
export const PIPE_R = inches(1.66) / 2;
export const TROUGH_H = inches(18); // L1 front edge
export const L2_TOP = inches(31.875);
export const L3_TOP = inches(47.625);
export const L4_TOP = inches(72);
export const BRANCH_ANGLE = (35 * Math.PI) / 180;
export const BRANCH_TIP_R = REEF_APOTHEM - inches(1.625);
export const L4_R = REEF_APOTHEM - inches(1.125);
export const REEF_CORE_TOP = inches(57); // central column top (est.)

// CORAL STATIONS (corner cuts of each alliance wall) ---------------------------------------------
export const STATION_CUT_X = 1.751; // along the side wall (est. from AprilTag poses)
export const STATION_CUT_Y = 1.274; // along the alliance wall
export const STATION_OPENING_H = inches(37.5); // bottom of chute opening
export const ALLIANCE_WALL_HEIGHT = inches(78);
export const GUARDRAIL_HEIGHT = inches(20);

// PROCESSOR (in the side wall) --------------------------------------------------------------
export const PROCESSOR_X = 5.988; // blue, on the y = 0 wall
export const PROCESSOR_W = inches(28);
export const PROCESSOR_DEPTH = 0.4;
export const PROCESSOR_OPEN_LOW = inches(7);
export const PROCESSOR_OPEN_HIGH = inches(27);

// BARGE -------------------------------------------------------------------------------------
export const BARGE_DEPTH = inches(44);
export const BARGE_TRUSS_LOW = inches(62);
export const BARGE_TOP = inches(101);
export const NET_LOW = inches(76);
export const NET_LENGTH = inches(144);
export const CAGE_OFFSETS = [inches(41.5), inches(84.375), inches(127.375)]; // from mid-field along y
export const CAGE_W = inches(7.375);
export const CAGE_H = inches(24);
export const SHALLOW_BOTTOM = inches(30.125);
export const DEEP_BOTTOM = inches(3.125);
export const BARGE_ZONE_DEPTH = inches(46);
export const BARGE_ZONE_LENGTH = inches(146.5);

// LINES / MARKS -------------------------------------------------------------------------------
export const STARTING_LINE_X = REEF_X + REEF_APOTHEM + inches(88);
export const CORAL_MARK_X = inches(48);
export const CORAL_MARK_DY = inches(72);

// GAME PIECES ------------------------------------------------------------------------------
export const CORAL_LENGTH = inches(11.875);
export const CORAL_OD = inches(4.5);
export const CORAL_ID = inches(4);
export const CORAL_MASS = 0.65;
export const ALGAE_R = inches(16.25) / 2;
export const ALGAE_MASS = 0.5;

/** Rotate a blue-side field point into the red side (180° about the field center). */
export const rot = (x: number, y: number): [number, number] => [FIELD_LENGTH - x, FIELD_WIDTH - y];
