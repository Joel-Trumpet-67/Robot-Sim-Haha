/** Unit helpers. The simulator works in SI units (meters, kilograms, seconds, radians). */
export const IN = 0.0254;
export const FT = 0.3048;
export const LB = 0.45359237;
export const DEG = Math.PI / 180;
export const G = 9.81;

export const inches = (v: number) => v * IN;
export const feet = (v: number) => v * FT;
export const rpmToRadPerSec = (rpm: number) => (rpm * 2 * Math.PI) / 60;
