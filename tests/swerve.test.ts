import { describe, expect, it } from 'vitest';
import { desaturate, optimize, toChassisSpeeds, toModuleStates } from '../src/robot/drivetrain/SwerveKinematics';
import { SwerveDrivetrain, type SwerveConfig } from '../src/robot/drivetrain/SwerveDrivetrain';
import { MOTORS, WheelMotor } from '../src/robot/drivetrain/MotorModel';
import type { ChassisState } from '../src/robot/drivetrain/WheelContactSolver';

const mods = [
  { x: 0.28, y: 0.28 },
  { x: 0.28, y: -0.28 },
  { x: -0.28, y: 0.28 },
  { x: -0.28, y: -0.28 },
];

const config: SwerveConfig = {
  kind: 'swerve',
  modules: mods,
  driveMotor: MOTORS.krakenX60,
  driveRatio: 6.75,
  wheelRadius: 0.0508,
  driveCurrentLimit: 70,
  steerRate: 18,
  wheelMu: 1.1,
  maxOmega: 2 * Math.PI,
};

describe('swerve kinematics', () => {
  it('pure translation points every module the same way', () => {
    const s = toModuleStates({ vx: 1, vy: 1, omega: 0 }, mods);
    for (const m of s) {
      expect(m.speed).toBeCloseTo(Math.SQRT2);
      expect(m.angle).toBeCloseTo(Math.PI / 4);
    }
  });

  it('pure rotation makes modules tangent to the circle', () => {
    const s = toModuleStates({ vx: 0, vy: 0, omega: 1 }, mods);
    const r = Math.hypot(0.28, 0.28);
    s.forEach((m, i) => {
      expect(m.speed).toBeCloseTo(r);
      // tangent is perpendicular to the radius vector
      const dot = Math.cos(m.angle) * mods[i].x + Math.sin(m.angle) * mods[i].y;
      expect(dot).toBeCloseTo(0);
    });
  });

  it('forward kinematics inverts inverse kinematics', () => {
    const req = { vx: 1.3, vy: -0.7, omega: 2.1 };
    const back = toChassisSpeeds(toModuleStates(req, mods), mods);
    expect(back.vx).toBeCloseTo(req.vx);
    expect(back.vy).toBeCloseTo(req.vy);
    expect(back.omega).toBeCloseTo(req.omega);
  });

  it('desaturation preserves direction and caps speed', () => {
    const s = desaturate(toModuleStates({ vx: 4, vy: 0, omega: 6 }, mods), 4);
    expect(Math.max(...s.map((m) => m.speed))).toBeCloseTo(4);
  });

  it('optimization never turns a module more than 90 degrees', () => {
    const o = optimize({ speed: 2, angle: Math.PI }, 0.1);
    expect(o.speed).toBe(-2);
    expect(Math.abs(o.angle)).toBeLessThan(Math.PI / 2);
  });
});

describe('motor model', () => {
  const m = new WheelMotor(MOTORS.krakenX60, 6.75, 0.0508, 70);
  it('has a realistic free speed for an L2 Kraken module', () => {
    expect(m.freeSpeed).toBeGreaterThan(4.0);
    expect(m.freeSpeed).toBeLessThan(4.8);
  });
  it('loses force approaching free speed', () => {
    expect(m.maxForce(0)).toBeGreaterThan(m.maxForce(m.freeSpeed * 0.9));
    expect(m.maxForce(m.freeSpeed)).toBeCloseTo(0);
  });
});

function simulate(dt: number, seconds: number, req: { vx: number; vy: number; omega: number; brakeLock?: boolean }, init?: Partial<ChassisState>) {
  const dtrain = new SwerveDrivetrain(config);
  const st: ChassisState = { vx: 0, vy: 0, omega: 0, yaw: 0, mass: 62, inertia: 5.8, ...init };
  const trace: number[] = [];
  for (let t = 0; t < seconds; t += dt) {
    const r = dtrain.step({ brakeLock: false, ...req }, st, dt);
    st.vx = r.vx;
    st.vy = r.vy;
    st.omega = r.omega;
    st.yaw += st.omega * dt;
    trace.push(Math.hypot(st.vx, st.vy));
  }
  return { st, trace, dtrain };
}

describe('swerve drivetrain dynamics', () => {
  it('accelerates at a traction/motor-limited rate and reaches near free speed', () => {
    const dt = 1 / 120;
    const { trace, dtrain } = simulate(dt, 3, { vx: 10, vy: 0, omega: 0 });
    // after 0.25s should be moving but not at top speed (finite acceleration)
    const at025 = trace[Math.round(0.25 / dt)];
    expect(at025).toBeGreaterThan(1.0);
    expect(at025).toBeLessThan(3.5);
    const final = trace[trace.length - 1];
    expect(final).toBeGreaterThan(dtrain.maxSpeed * 0.9);
    expect(final).toBeLessThanOrEqual(dtrain.maxSpeed + 1e-6);
  });

  it('acceleration never exceeds the friction limit', () => {
    const dt = 1 / 120;
    const { trace } = simulate(dt, 1, { vx: 10, vy: 0, omega: 0 });
    for (let i = 1; i < trace.length; i++) {
      expect((trace[i] - trace[i - 1]) / dt).toBeLessThanOrEqual(1.1 * 9.81 + 1e-6);
    }
  });

  it('stops from full speed in a realistic distance', () => {
    const dt = 1 / 120;
    const { st } = simulate(dt, 3, { vx: 10, vy: 0, omega: 0 });
    const d = new SwerveDrivetrain(config);
    let dist = 0;
    let t = 0;
    while (Math.hypot(st.vx, st.vy) > 0.01 && t < 3) {
      const r = d.step({ vx: 0, vy: 0, omega: 0, brakeLock: false }, st, dt);
      st.vx = r.vx;
      st.vy = r.vy;
      st.omega = r.omega;
      dist += Math.hypot(st.vx, st.vy) * dt;
      t += dt;
    }
    expect(t).toBeLessThan(1.0);
    expect(dist).toBeGreaterThan(0.5);
  });

  it('kills sideways drift (robot does not slide like ice)', () => {
    const dt = 1 / 120;
    const { st } = simulate(dt, 1, { vx: 0, vy: 0, omega: 0 }, { vy: 2 });
    expect(Math.abs(st.vy)).toBeLessThan(0.01);
  });

  it('is stable at a coarse 30 Hz step', () => {
    const { st } = simulate(1 / 30, 3, { vx: 2, vy: 1, omega: 3 });
    expect(Number.isFinite(st.vx)).toBe(true);
    expect(Math.abs(st.omega)).toBeLessThan(10);
  });

  it('translates and rotates independently', () => {
    const dt = 1 / 120;
    const { st } = simulate(dt, 2, { vx: 2, vy: 0, omega: 2 });
    // the field-frame speed is maintained while spinning
    expect(Math.hypot(st.vx, st.vy)).toBeGreaterThan(1.5);
    expect(st.omega).toBeGreaterThan(1.5);
  });
});

describe('wheel slip', () => {
  it('can still rotate while pushing into a wall (sliding tires lose lateral grip)', () => {
    const d = new SwerveDrivetrain(config);
    const st: ChassisState = { vx: 0, vy: 0, omega: 0, yaw: 0, mass: 62, inertia: 5.8 };
    for (let i = 0; i < 60; i++) {
      const r = d.step({ vx: 0, vy: 2.5, omega: -4, brakeLock: false }, st, 1 / 120);
      st.vx = r.vx;
      st.vy = Math.min(0, r.vy); // wall blocks +y
      st.omega = r.omega;
      st.yaw += st.omega / 120;
    }
    expect(st.yaw).toBeLessThan(-0.8);
  });
});
