import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { capturePath } from '../src/robot/mech/intake';
import { Pile, type PileEnv } from '../src/robot/mech/pile';
import { carried, Hopper, type Carried, type HopperSpec } from '../src/robot/mech/storage';
import { rebuilt2026 } from '../src/seasons/rebuilt2026';
import { FUEL_R } from '../src/seasons/rebuilt2026/constants';
import type { RebuiltMech } from '../src/seasons/rebuilt2026/mechanisms';
import { PILE_HOPPER, PILE_INTAKE } from './fixtures/pileHopper';

/*
 * Physical FUEL in a hopper with a dye rotor (fixtures/pileHopper.ts): balls fall and settle on the real surfaces (deck, rotor disc,
 * funnels, kicker tube, turret housing), pile without interpenetrating, are dragged to the kicker
 * inlet by the dye rotor, and slosh when the robot accelerates.
 */

const still: PileEnv = { values: {}, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0 };
const ball = (x: number, y: number, z: number): Carried => carried({} as never, new THREE.Vector3(x, y, z));
const STEP = 1 / 120;
const run = (pile: Pile, balls: Carried[], seconds: number, env: PileEnv = still) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) pile.step(balls, STEP, env);
};

const spec = PILE_HOPPER;
const pile = new Pile(spec, FUEL_R);
const restOnDisc = spec.disc!.y + FUEL_R;
/** The intake deployed: the hopper's front wall is out at its deployed position. */
const deployed = { intake0: 1 };

/**
 * Drop `n` balls in one at a time from spread-out points above the pile, letting each settle a little.
 * The stowed hopper holds about 45 (the turret support plate at the wall tops takes the top layer over the
 * middle), so the tests fill it about 80% (36).
 */
const FILL = 36;
function fill(n: number) {
  const balls: Carried[] = [];
  for (let i = 0; i < n; i++) {
    const at = new THREE.Vector3(-0.2 + 0.5 * ((i * 0.618) % 1), spec.top - FUEL_R, -0.25 + 0.5 * ((i * 0.382) % 1));
    const p = pile.place(at, balls, {});
    expect(p, `room for ball ${i}`).not.toBeNull();
    balls.push(carried({} as never, p!));
    run(pile, balls, 0.25);
  }
  return balls;
}

describe('physical FUEL: settling', () => {
  it('a ball dropped onto the rotor disc comes to rest on it', () => {
    // Dropped clear of the turret housing's side (it would be pushed out of it).
    const b = ball(-0.2, 0.3, 0.1);
    run(pile, [b], 2.5);
    expect(b.pos.y).toBeCloseTo(restOnDisc, 3);
  });

  it('a ball dropped onto the back funnel rolls down it toward the rotor', () => {
    // Off the centerline: the back wall keeps a ball's center one radius inside it (x ≥ −0.2425).
    const a = (145 * Math.PI) / 180;
    const b = ball(0.27 * Math.cos(a), 0.45, 0.27 * Math.sin(a));
    run(pile, [b], 3);
    expect(Math.hypot(b.pos.x, b.pos.z), 'rolled down the funnel to the rotor').toBeLessThan(spec.ramps[0].r0 + 0.01);
    expect(b.pos.y, 'and not through the deck').toBeGreaterThanOrEqual(spec.deck + FUEL_R - 1e-6);
  });

  it('the rotor drags balls on its disc to the kicker inlet', () => {
    const balls = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return ball(Math.cos(a) * 0.21, restOnDisc, Math.sin(a) * 0.21);
    });
    const spin: PileEnv = { ...still, rotorW: 7 };
    run(pile, balls, 4, spin);
    const meanR = balls.reduce((s, b) => s + Math.hypot(b.pos.x, b.pos.z), 0) / balls.length;
    expect(meanR, 'balls pulled in against the kicker tube').toBeLessThan(0.2);
    expect(pile.inletIndex(balls), 'a ball is at the inlet, ready for the feeder').toBeGreaterThanOrEqual(0);
  });
});

describe('physical FUEL: the pile', () => {
  it(`${FILL} balls pack into the hopper without interpenetrating or leaving it`, () => {
    const balls = fill(FILL);
    run(pile, balls, 3);
    const min = 2 * pile.rc;
    let worst = Infinity;
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) worst = Math.min(worst, balls[i].pos.distanceTo(balls[j].pos));
    }
    expect(worst, 'closest pair of ball centers').toBeGreaterThan(min * 0.96);
    for (const b of balls) {
      const p = b.pos;
      expect(p.x).toBeGreaterThanOrEqual(spec.back);
      expect(p.x).toBeLessThanOrEqual(spec.front + 1e-6);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(spec.halfW);
      expect(p.y).toBeGreaterThanOrEqual(pile.floorAt(p.x, p.z) + FUEL_R - 1e-6);
      expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    }
    const top = Math.max(...balls.map((b) => b.pos.y + FUEL_R));
    console.log(`pile: ${FILL} balls settle to ${(top * 1000).toFixed(0)} mm`);
    expect(top).toBeLessThan(spec.top);
  });

  it('braking throws the pile forward; accelerating throws it back', () => {
    const balls = fill(24);
    run(pile, balls, 2);
    const meanX = () => balls.reduce((s, b) => s + b.pos.x, 0) / balls.length;
    const x0 = meanX();
    run(pile, balls, 1, { ...still, ax: 4 }); // robot speeds up: FUEL is pushed back
    const back = meanX();
    expect(back, 'FUEL slides toward the back when the robot speeds up').toBeLessThan(x0 - 0.005);
    run(pile, balls, 1, { ...still, ax: -4 }); // robot brakes: FUEL slides forward
    expect(meanX(), 'and forward again when it brakes').toBeGreaterThan(back + 0.005);
  });

  it('the feeder takes only a ball that is at the inlet', () => {
    expect(pile.inletIndex([ball(-0.25, restOnDisc, 0.2)])).toBe(-1);
    expect(pile.inletIndex([ball(-0.25, restOnDisc, 0.2), ball(0.18, restOnDisc, 0)])).toBe(1);
  });
});

describe('Hopper pile mode', () => {
  const hopper = () => new Hopper({ bins: [], feed: [0, 0, 0], capacity: 79, flow: 2, pile: spec }, FUEL_R);

  it('a preloaded ball settles into the hopper; take only removes a ball at the inlet', () => {
    const h = hopper();
    expect(h.capacity, 'a physical pile has no set number').toBe(Infinity);
    const c = carried({} as never, h.spawnPoint(0));
    expect(h.settle(c, {})).toBe(true);
    expect(h.count).toBe(1);
    expect(c.pos.y, 'it has dropped onto the surface (no floating preload)').toBeLessThan(pile.floorAt(c.pos.x, c.pos.z) + FUEL_R + 0.01);
    c.pos.set(-0.2, pile.floorAt(-0.2, 0.2) + FUEL_R, 0.2);
    expect(h.take(), 'a ball away from the inlet stays').toBeUndefined();
    h.clear();
    expect(h.count).toBe(0);
  });

  it('an intake ball keeps its place and speed, and joins the pile even where a ball is; the pile pushes them apart', () => {
    const h = hopper();
    const at = new THREE.Vector3(0.25, 0.3, 0);
    const a = carried({} as never, at);
    expect(h.enter(a, at, {}, new THREE.Vector3(-3.5, 0, 0))).toBe(true);
    expect(a.pos.distanceTo(at), 'no jump into the hopper').toBeLessThan(1e-9);
    expect(a.vel!.x).toBeCloseTo(-3.5);
    const b = carried({} as never, at.clone());
    expect(h.enter(b, at, {}, new THREE.Vector3(-3.5, 0, 0)), 'the intake is not refused while the hopper has room').toBe(true);
    for (let i = 0; i < 120; i++) h.step(STEP, still);
    expect(a.pos.distanceTo(b.pos), 'the pile pushes the two apart').toBeGreaterThan(2 * pile.rc * 0.96);
  });

  it('the rotor feeds preloaded FUEL to the kicker inlet', () => {
    const h = hopper();
    for (let i = 0; i < 16; i++) expect(h.settle(carried({} as never, h.spawnPoint(0)), {})).toBe(true);
    let taken = 0;
    for (let s = 0; s < 8 * 120; s++) {
      h.step(STEP, { ...still, rotorW: 7 });
      if (h.take()) taken++;
    }
    expect(taken, 'preloaded FUEL the feeder took in 8 s').toBe(16);
  });

  it('a ball can rest on the rotor disc under the turret housing (the housing starts above the disc)', () => {
    // Intake out: stowed, its roller and motors sit over the front of the disc and funnels.
    expect(pile.fits(new THREE.Vector3(0.21, restOnDisc, 0), [], deployed)).toBe(true);
  });
});

/** Largest one-step move of any ball while `balls` run for `seconds` under `env(t)` (the continuity check). */
function largestStep(balls: Carried[], seconds: number, env: (t: number) => PileEnv) {
  let worst = 0;
  let t = 0;
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const before = balls.map((b) => b.pos.clone());
    pile.step(balls, STEP, env(t));
    t += STEP;
    balls.forEach((b, k) => (worst = Math.max(worst, b.pos.distanceTo(before[k]))));
  }
  return worst;
}

/** A ball just above the floor at (rr, deg) from the rotor's axis, moving radially (vr) and tangentially (vt). */
function restAt(rr: number, deg: number, vr = 0, vt = 0) {
  const a = (deg * Math.PI) / 180;
  const x = spec.disc!.x + rr * Math.cos(a);
  const z = spec.disc!.z + rr * Math.sin(a);
  const b = ball(x, pile.floorAt(x, z) + FUEL_R + 0.005, z);
  b.vel = new THREE.Vector3(vr * Math.cos(a) - vt * Math.sin(a), 0, vr * Math.sin(a) + vt * Math.cos(a));
  return b;
}

describe('physical FUEL: no teleporting (continuous surfaces, solid columns)', () => {
  it('a ball rolling inward across a funnel edge or sector end does not step up it', () => {
    // Front funnel: in from its outer edge (r 0.302 m), then along its sector end (38°). These used to step 34 mm and more.
    // Intake out (stowed, its roller motors sit over these funnels).
    const out = { ...still, values: deployed };
    pile.frontX(deployed);
    expect(largestStep([restAt(0.36, 50, -0.4)], 1.2, () => out), 'funnel outer edge').toBeLessThan(0.02);
    expect(largestStep([restAt(0.27, 30, 0, 0.3)], 1.2, () => out), 'funnel sector end').toBeLessThan(0.02);
    pile.frontX({});
  });

  it('a ball rising under the turret housing overhang is pushed down, not sideways (it used to snap 92 mm)', () => {
    const b = ball(0.18, 0.31, 0);
    b.vel = new THREE.Vector3(0, 0.4, 0);
    expect(largestStep([b], 1.0, () => still)).toBeLessThan(0.02);
  });

  it('sloshing a heap never moves a ball more than 6 cm in one step', () => {
    const balls = fill(FILL);
    const worst = largestStep(balls, 4, (t) => ({
      ...still,
      rotorW: 7,
      ax: 6 * Math.sin((2 * Math.PI * t) / 1.5),
      az: 4 * Math.cos((2 * Math.PI * t) / 1.1),
      omega: Math.sin(t * 2.1),
      alpha: 2.1 * Math.cos(t * 2.1),
    }));
    expect(worst).toBeLessThan(0.06);
  });
});

describe('physical FUEL: the intake queue and the entry', () => {
  it('a loose ball is pushed off a queued ball (a fixed obstacle) and never sits on top of it', () => {
    const queued = new THREE.Vector3(0.25, 0.3, -0.2);
    const b = ball(0.15, 0.25, -0.2); // closer than a ball spacing to the queued ball
    for (let i = 0; i < 120; i++) {
      pile.step([b], STEP, still, [queued]);
      expect(b.pos.distanceTo(queued), `step ${i}`).toBeGreaterThan(2 * pile.rc * 0.96);
    }
  });

  it('an entry a few mm past the wall is pushed in to the wall limit, not refused', () => {
    const h = new Hopper({ bins: [], feed: [0, 0, 0], capacity: 79, flow: 2, pile: spec }, FUEL_R);
    const at = new THREE.Vector3(0.25, 0.3, spec.halfW + 0.003);
    const c = carried({} as never, at);
    expect(h.enter(c, at, {}, new THREE.Vector3(-3.5, 0, 0))).toBe(true);
    expect(c.pos.z).toBeCloseTo(spec.halfW - FUEL_R, 6);
    expect(h.count).toBe(1);
  });

  it('a ball joins the heap only inside the walls, above the floor and clear of the columns', () => {
    expect(pile.joinable(new THREE.Vector3(0.25, 0.3, 0), deployed), 'in the heap').toBe(true);
    expect(pile.joinable(new THREE.Vector3(0.5, 0.13, 0.25), deployed), 'under the floor edge').toBe(false);
    expect(pile.joinable(new THREE.Vector3(0.25, 0.3, spec.halfW + 0.05), deployed), 'outside the side wall').toBe(false);
    expect(pile.joinable(new THREE.Vector3(0, 0.3, 0), deployed), 'inside the kicker tube').toBe(false);
  });

  it('an intake path ends where a ball may join the heap (inside the walls, above the floor)', () => {
    const intake = PILE_INTAKE;
    for (const z of [-0.3, -0.2, 0, 0.2, 0.3]) {
      const path = capturePath(intake, 1, new THREE.Vector3(0.75, FUEL_R, z), FUEL_R);
      expect(pile.joinable(path[path.length - 1], deployed), `path end for a ball at z ${z}`).toBe(true);
    }
  });

  it('a ball moving through the heap at the intake speed shoves the heap aside; no ball jumps faster than the speed cap', () => {
    const balls = fill(FILL);
    run(pile, balls, 1);
    const moving = new THREE.Vector3(0.45, 0.3, 0);
    let worst = 0;
    for (let i = 0; i < 12; i++) {
      const before = balls.map((b) => b.pos.clone());
      moving.x -= 3.5 * STEP;
      pile.step(balls, STEP, still, [moving]);
      balls.forEach((b, k) => (worst = Math.max(worst, b.pos.distanceTo(before[k]))));
    }
    expect(worst, 'largest step (m); the speed cap is 6 m/s, 0.05 m a step').toBeLessThan(0.05);
  });
});

describe('2056 physical FUEL: roller floor and singulator', () => {
  const d2056 = rebuilt2026.robots.find((r) => r.teamNumber === '2056')!;
  const s2056 = ((d2056.mech as RebuiltMech).hopper as HopperSpec).pile!;
  const p2056 = new Pile(s2056, FUEL_R);
  const belt: PileEnv = { values: deployed, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0, belt: 1 };

  it('a ball on the floor beside the turret is driven back and steered to the singulator inlet', () => {
    const b = ball(0.25, s2056.deck + FUEL_R, 0.2);
    let reached = false;
    for (let i = 0; i < 6 * 120 && !reached; i++) {
      p2056.step([b], STEP, belt);
      reached = p2056.inletIndex([b]) === 0;
    }
    expect(reached, `ended at (${b.pos.x.toFixed(3)}, ${b.pos.z.toFixed(3)})`).toBe(true);
  });

  it('no loose ball can sit where the singulator holds FUEL for the turret', () => {
    const v = new THREE.Vector3(s2056.inlet.x + 0.04, s2056.deck + FUEL_R, -0.01);
    expect(p2056.joinable(v, deployed)).toBe(false);
  });
});

describe('1690 physical FUEL: roller floor to the single channel', () => {
  const d1690 = rebuilt2026.robots.find((r) => r.teamNumber === '1690')!;
  const s1690 = ((d1690.mech as RebuiltMech).hopper as HopperSpec).pile!;
  const p1690 = new Pile(s1690, FUEL_R);
  const belt: PileEnv = { values: deployed, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0, belt: 1 };

  for (const z of [-0.25, 0.25]) {
    it(`a ball on the floor (z ${z}) is driven back to the channel mouth beside the turret`, () => {
      const b = ball(0.2, s1690.deck + FUEL_R, z);
      let reached = false;
      for (let i = 0; i < 6 * 120 && !reached; i++) {
        p1690.step([b], STEP, belt);
        reached = p1690.inletIndex([b]) === 0;
      }
      expect(reached, `ended at (${b.pos.x.toFixed(3)}, ${b.pos.z.toFixed(3)})`).toBe(true);
    });
  }
});

describe('7769 physical FUEL: belt floor to the two chambers', () => {
  const d7769 = rebuilt2026.robots.find((r) => r.teamNumber === '7769')!;
  const s7769 = ((d7769.mech as RebuiltMech).hopper as HopperSpec).pile!;
  const p7769 = new Pile(s7769, FUEL_R);
  const belt: PileEnv = { values: deployed, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0, belt: 1 };

  it('a ball on the belt floor is driven back to a chamber entry', () => {
    const b = ball(0.25, s7769.deck + FUEL_R, 0.05);
    let reached = false;
    for (let i = 0; i < 4 * 120 && !reached; i++) {
      p7769.step([b], STEP, belt);
      reached = p7769.inletIndex([b]) === 0;
    }
    expect(reached, `ended at (${b.pos.x.toFixed(3)}, ${b.pos.z.toFixed(3)})`).toBe(true);
  });
});

describe('5000 physical FUEL: both ends of the hopper ride out with their intakes', () => {
  const d5000 = rebuilt2026.robots.find((r) => r.teamNumber === '5000')!;
  const s5000 = ((d5000.mech as RebuiltMech).hopper as HopperSpec).pile!;
  const p5000 = new Pile(s5000, FUEL_R);

  it('the back wall moves back with the back intake, the front wall with the front one', () => {
    const stowed = { intake0: 0, intake1: 0 };
    const out = { intake0: 1, intake1: 1 };
    expect(p5000.backX(out)).toBeLessThan(p5000.backX(stowed) - 0.2);
    expect(p5000.frontX(out)).toBeGreaterThan(p5000.frontX(stowed) + 0.2);
    expect(p5000.backX(stowed)).toBeCloseTo(-p5000.frontX(stowed), 6);
  });

  it('a ball ahead of either end of the frame rests on the bumper (the back ledge is mirrored)', () => {
    const out = { intake0: 1, intake1: 1 };
    p5000.frontX(out);
    for (const side of [1, -1]) {
      const b = ball(side * 0.37, 0.4, 0);
      const env: PileEnv = { values: out, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0 };
      run(p5000, [b], 1, env);
      expect(b.pos.y, `side ${side}`).toBeGreaterThan(0.13 + FUEL_R - 0.005);
    }
  });

  it('no ball moves more than the speed cap in one step, even shoved by an obstacle into a full heap', () => {
    const out = { intake0: 1, intake1: 1 };
    const env: PileEnv = { values: out, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0 };
    const balls = [ball(0.45, 0.2, 0), ball(0.45, 0.35, 0)];
    run(p5000, balls, 0.5, env);
    const before = balls.map((b) => b.pos.clone());
    p5000.step(balls, STEP, env, [balls[0].pos.clone().add(new THREE.Vector3(0, -0.02, 0))]);
    balls.forEach((b, i) => expect(b.pos.distanceTo(before[i])).toBeLessThanOrEqual(6 * STEP + 1e-9));
  });
});

describe('1323 physical FUEL: the front box rides out, the deck covers the back', () => {
  const d = rebuilt2026.robots.find((r) => r.teamNumber === '1323')!;
  const spec = ((d.mech as RebuiltMech).hopper as HopperSpec).pile!;
  const pile = new Pile(spec, FUEL_R);

  it('the front of the hopper moves out with the intake', () => {
    expect(pile.frontX({ intake0: 1 })).toBeGreaterThan(pile.frontX({ intake0: 0 }) + 0.2);
  });

  it('a ball under the deck stays below it', () => {
    const roof = spec.roofs![0];
    const b = ball((roof.x0 + roof.x1) / 2 + 0.1, roof.y + 0.05, 0.2);
    const env: PileEnv = { values: { intake0: 1 }, rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0 };
    run(pile, [b], 1, env);
    expect(b.pos.y).toBeLessThanOrEqual(roof.y - FUEL_R + 1e-6);
  });
});
