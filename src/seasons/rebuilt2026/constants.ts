/**
 * 2026 REBUILT field geometry (field coordinates, meters; blue alliance wall at x = 0).
 * Values from the 2026 game manual (sections 5.x, see docs/RESEARCH.md); positions marked
 * (est.) are only shown in the manual's drawings. Red = blue rotated 180° about the center.
 */
import { inches } from '../../util/units';

export const FIELD_LENGTH = inches(651.2);
export const FIELD_WIDTH = inches(317.7);
export const CENTER_X = FIELD_LENGTH / 2;
export const CENTER_Y = FIELD_WIDTH / 2;
export const GUARDRAIL_HEIGHT = inches(20);
export const ALLIANCE_WALL_HEIGHT = inches(78);

/** ALLIANCE ZONE depth = ROBOT STARTING LINE distance from the alliance wall. */
export const ALLIANCE_ZONE = inches(158.6);

// HUB
export const HUB_SIZE = inches(47);
export const HUB_X = ALLIANCE_ZONE + HUB_SIZE / 2;
export const HUB_OPEN_H = inches(72);
export const HUB_OPEN_R = inches(41.7) / 2;

// BUMPS (either side of the HUB) and TRENCHES (bump → guardrail)
export const BUMP_D = inches(44.4);
export const BUMP_H = inches(6.513);
export const TRENCH_W = inches(65.65);
export const TRENCH_D = inches(47);
export const TRENCH_H = inches(40.25);
export const TRENCH_CLEAR = inches(22.25);

// TOWER (in the alliance wall between DS2 and DS3)
export const TOWER_W = inches(49.25);
export const TOWER_D = inches(45);
export const TOWER_H = inches(78.25);
export const UPRIGHT_H = inches(72.1);
export const UPRIGHT_SPACING = inches(32.25);
export const RUNG_H = [inches(27), inches(45), inches(63)];
export const TOWER_Y = CENTER_Y - 1.05; // (est.) between DS2 and DS3
export const RUNG_X = 0.78; // (est.) rung line distance from the wall

// DEPOT and OUTPOST
export const DEPOT_W = inches(42);
export const DEPOT_D = inches(27);
export const DEPOT_Y = CENTER_Y + 1.6; // (est.)
export const OUTPOST_Y = 0.55; // (est.) corner, along the alliance wall
export const OUTPOST_FEED_H = inches(28.1);

// FUEL
export const FUEL_R = inches(5.91) / 2;
export const FUEL_MASS = 0.215;
export const NEUTRAL_FUEL_DX = inches(72);
export const NEUTRAL_FUEL_DY = inches(206);

export const rot = (x: number, y: number): [number, number] => [FIELD_LENGTH - x, FIELD_WIDTH - y];
