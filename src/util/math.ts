export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a: number): number {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
}

/** Frame-rate independent exponential smoothing factor. */
export const dampFactor = (lambda: number, dt: number) => 1 - Math.exp(-lambda * dt);

/** Scalar deadband that rescales the remaining range back to [0, 1]. */
export function deadband(v: number, db: number): number {
  const a = Math.abs(v);
  if (a <= db) return 0;
  return Math.sign(v) * ((a - db) / (1 - db));
}

/** Signed power curve for finer control near the stick center. */
export const expo = (v: number, exponent: number) => Math.sign(v) * Math.pow(Math.abs(v), exponent);

export interface Vec2 {
  x: number;
  y: number;
}

/** Rotate a 2D vector counter-clockwise by angle (radians). */
export function rotate2(x: number, y: number, a: number): Vec2 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: x * c - y * s, y: x * s + y * c };
}
