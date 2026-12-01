/**
 * Planar wheel/ground contact solver.
 *
 * Every drivetrain (swerve, tank, mecanum...) is reduced to a set of wheel contacts. Each
 * contact has a rolling direction. Along that direction a motor tries to reach a target
 * surface speed within its force envelope; across it, tire friction resists sliding. The
 * combined force is limited by the friction circle (mu * N).
 *
 * The solver works on the chassis' planar velocity (vx, vy, omega) with sequential impulses
 * (projected Gauss-Seidel), the same technique physics engines use for contacts. That makes
 * it unconditionally stable at any time step, and it reproduces real FRC robot behavior:
 * traction-limited acceleration, motor-curve-limited top speed, wheel slip when shoved,
 * and resistance to being pushed sideways.
 *
 * All quantities are in the planar frame: x/y on the floor, omega counter-clockwise.
 */

export interface ChassisState {
  vx: number;
  vy: number;
  omega: number;
  /** Heading of the chassis (rad, CCW). */
  yaw: number;
  mass: number;
  /** Yaw moment of inertia about the center of mass (kg m^2). */
  inertia: number;
}

export interface WheelContact {
  /** Contact position in the chassis frame relative to the center of mass (m). */
  px: number;
  py: number;
  /** Rolling direction in the chassis frame (rad). */
  angle: number;
  /** Target surface speed along the rolling direction (m/s). null = free-spinning (no drive). */
  targetSpeed: number | null;
  /** Drive force limits as a function of current surface speed. */
  maxForce: (v: number) => number;
  minForce: (v: number) => number;
  /** Normal load on this wheel (N). */
  normalForce: number;
  /** Tire friction coefficient. */
  mu: number;
  /** Fraction of mu available for side-load (scrub). 1 = full grip. */
  lateralGrip: number;
}

export interface WheelResult {
  /** Force applied along the rolling direction (N), averaged over the step. */
  driveForce: number;
  /** Force applied across the wheel (N). */
  lateralForce: number;
  /** Surface speed of the ground under the wheel along its rolling direction after the step. */
  groundSpeed: number;
  /** True when the friction circle limited the wheel (wheel is slipping). */
  slipping: boolean;
}

export interface SolveResult {
  vx: number;
  vy: number;
  omega: number;
  wheels: WheelResult[];
}

const ITERATIONS = 8;
/** Kinetic / static friction ratio for a sliding tire. */
const KINETIC = 0.85;

/**
 * Two passes. Pass 1 treats every tire as gripping (static friction constraints). Any tire that
 * saturates its friction circle is sliding, so in pass 2 its force is kinetic friction along
 * its slip vector (wheel surface speed vs ground), applied explicitly. A wheel spinning against
 * a wall is dominated by longitudinal slip and keeps little sideways grip, which is why real
 * robots can still rotate while pinned.
 */
export function solveWheelContacts(state: ChassisState, wheels: WheelContact[], dt: number): SolveResult {
  const first = solvePass(state, wheels, dt, null);
  if (!first.wheels.some((w) => w.slipping)) return first;
  return solvePass(state, wheels, dt, first.wheels.map((w) => w.slipping));
}

function solvePass(state: ChassisState, wheels: WheelContact[], dt: number, sliding: boolean[] | null): SolveResult {
  let { vx, vy, omega } = state;
  const invM = 1 / state.mass;
  const invI = 1 / state.inertia;
  const cy = Math.cos(state.yaw);
  const sy = Math.sin(state.yaw);

  const n = wheels.length;
  // Per-wheel cached world-frame geometry and accumulated impulses.
  const rx = new Float64Array(n);
  const ry = new Float64Array(n);
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);
  const accLong = new Float64Array(n);
  const accLat = new Float64Array(n);
  const kLong = new Float64Array(n);
  const kLat = new Float64Array(n);
  const loLong = new Float64Array(n);
  const hiLong = new Float64Array(n);
  const slipping: boolean[] = new Array(n).fill(false);

  for (let i = 0; i < n; i++) {
    const w = wheels[i];
    rx[i] = w.px * cy - w.py * sy;
    ry[i] = w.px * sy + w.py * cy;
    const a = state.yaw + w.angle;
    dx[i] = Math.cos(a);
    dy[i] = Math.sin(a);
    // Effective mass of the chassis at the contact along each direction.
    const rCrossD = rx[i] * dy[i] - ry[i] * dx[i];
    const rCrossL = rx[i] * dx[i] + ry[i] * dy[i]; // r x l where l = (-dy, dx)
    kLong[i] = 1 / (invM + rCrossD * rCrossD * invI);
    kLat[i] = 1 / (invM + rCrossL * rCrossL * invI);
    // Motor envelope is evaluated at the pre-step wheel speed (explicit, like a real controller).
    const vLong0 = (vx - omega * ry[i]) * dx[i] + (vy + omega * rx[i]) * dy[i];
    hiLong[i] = w.targetSpeed === null ? 0 : Math.max(0, w.maxForce(vLong0)) * dt;
    loLong[i] = w.targetSpeed === null ? 0 : Math.min(0, w.minForce(vLong0)) * dt;
  }

  const apply = (i: number, jx: number, jy: number) => {
    vx += jx * invM;
    vy += jy * invM;
    omega += (rx[i] * jy - ry[i] * jx) * invI;
  };

  // Sliding tires: explicit kinetic friction along the slip vector (from the pre-step state).
  if (sliding) {
    for (let i = 0; i < n; i++) {
      if (!sliding[i]) continue;
      const w = wheels[i];
      const lx = -dy[i];
      const ly = dx[i];
      const cvx = vx - omega * ry[i];
      const cvy = vy + omega * rx[i];
      const vLong = cvx * dx[i] + cvy * dy[i];
      const vLat = cvx * lx + cvy * ly;
      // Wheel surface speed ≈ commanded (the motor spins the wheel up when it breaks loose).
      const sLong = (w.targetSpeed ?? vLong) - vLong;
      const sLat = -vLat;
      const sMag = Math.hypot(sLong, sLat);
      if (sMag < 1e-6) continue;
      const fMax = KINETIC * w.mu * w.normalForce;
      let fl = (fMax * sLong) / sMag;
      const ft = ((fMax * sLat) / sMag) * w.lateralGrip;
      if (w.targetSpeed === null) fl = 0;
      else fl = Math.min(Math.max(fl, w.minForce(vLong)), w.maxForce(vLong));
      // Don't overshoot: cap so the impulse can't reverse the slip within one step.
      const capL = Math.abs(kLong[i] * sLong);
      const capT = Math.abs(kLat[i] * sLat);
      const jl = Math.sign(fl) * Math.min(Math.abs(fl) * dt, capL);
      const jt = Math.sign(ft) * Math.min(Math.abs(ft) * dt, capT);
      accLong[i] = jl;
      accLat[i] = jt;
      apply(i, jl * dx[i] + jt * lx, jl * dy[i] + jt * ly);
      slipping[i] = true;
    }
  }

  for (let it = 0; it < ITERATIONS; it++) {
    for (let i = 0; i < n; i++) {
      if (sliding?.[i]) continue;
      const w = wheels[i];
      const lx = -dy[i];
      const ly = dx[i];
      const frictionMax = w.mu * w.normalForce * dt;

      // Longitudinal: motor drives toward target speed within its envelope.
      if (w.targetSpeed !== null) {
        const cvx = vx - omega * ry[i];
        const cvy = vy + omega * rx[i];
        const vLong = cvx * dx[i] + cvy * dy[i];
        const lambda = kLong[i] * (w.targetSpeed - vLong);
        const prev = accLong[i];
        accLong[i] = Math.min(hiLong[i], Math.max(loLong[i], prev + lambda));
        const d = accLong[i] - prev;
        apply(i, d * dx[i], d * dy[i]);
      }

      // Lateral: tire resists sliding sideways.
      {
        const cvx = vx - omega * ry[i];
        const cvy = vy + omega * rx[i];
        const vLat = cvx * lx + cvy * ly;
        const latMax = frictionMax * w.lateralGrip;
        const lambda = -kLat[i] * vLat;
        const prev = accLat[i];
        accLat[i] = Math.min(latMax, Math.max(-latMax, prev + lambda));
        const d = accLat[i] - prev;
        apply(i, d * lx, d * ly);
      }

      // Friction circle: combined force cannot exceed mu * N.
      const mag = Math.hypot(accLong[i], accLat[i]);
      if (mag > frictionMax && mag > 0) {
        const s = frictionMax / mag;
        const nl = accLong[i] * s;
        const nt = accLat[i] * s;
        const dl = nl - accLong[i];
        const dt2 = nt - accLat[i];
        accLong[i] = nl;
        accLat[i] = nt;
        apply(i, dl * dx[i] + dt2 * lx, dl * dy[i] + dt2 * ly);
        slipping[i] = true;
      } else {
        slipping[i] = false;
      }
    }
  }

  const results: WheelResult[] = wheels.map((_, i) => {
    const cvx = vx - omega * ry[i];
    const cvy = vy + omega * rx[i];
    return {
      driveForce: accLong[i] / dt,
      lateralForce: accLat[i] / dt,
      groundSpeed: cvx * dx[i] + cvy * dy[i],
      slipping: slipping[i],
    };
  });

  return { vx, vy, omega, wheels: results };
}
