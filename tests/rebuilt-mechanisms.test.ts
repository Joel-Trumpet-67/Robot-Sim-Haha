import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { capturePath, rollerAt, rollerGap, touchesRoller } from '../src/robot/mech/intake';
import { Axis, aimTurret, Polyline } from '../src/robot/mech/motion';
import { BowlHopper } from '../src/robot/mech/bowlHopper';
import { Hopper } from '../src/robot/mech/storage';
import { rebuilt2026 } from '../src/seasons/rebuilt2026';
import { FUEL_R, TRENCH_CLEAR } from '../src/seasons/rebuilt2026/constants';
import { RebuiltMechanisms, type RebuiltMech } from '../src/seasons/rebuilt2026/mechanisms';
import { loadModels } from './fixtures/models';

await loadModels();

/*
 * Geometry checks for every REBUILT robot's mechanism spec: the intake really reaches the carpet
 * in front of the bumper when deployed and stows inside the robot, captured FUEL is carried into
 * the hopper, the hopper can hold the stated capacity, and motion never jumps.
 */
const IN = 0.0254;

describe('mechanism primitives', () => {
  it('Axis moves with limited speed and stops on target', () => {
    const a = new Axis(0, 1, 2, 20);
    a.set(1);
    let prev = 0;
    for (let i = 0; i < 120; i++) {
      a.step(1 / 120);
      expect(a.pos - prev).toBeLessThanOrEqual(2 / 120 + 1e-9);
      prev = a.pos;
    }
    expect(a.pos).toBe(1);
  });
  it('aimTurret picks the in-range equivalent angle', () => {
    const t = new Axis(-Math.PI * 1.75, Math.PI * 1.75, 6);
    t.pos = 3;
    aimTurret(t, -3); // -3 rad ≡ 3.28 rad: nearer the current yaw
    expect(t.target).toBeCloseTo(-3 + 2 * Math.PI, 5);
    const lim = new Axis(-1, 1, 6);
    expect(aimTurret(lim, 2.5)).toBe(false);
  });
  it('Polyline samples by distance', () => {
    const p = new Polyline([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 1, 0)]);
    expect(p.length).toBeCloseTo(2);
    expect(p.at(1.5, new THREE.Vector3()).y).toBeCloseTo(0.5);
  });
});

describe('HighTide intake scoop (shared, here on 1323): drops against the bumper and pushes FUEL into the roller', () => {
  const def = rebuilt2026.robots.find((r) => r.teamNumber === '1323')!;
  const spec = (def.mech as RebuiltMech).intakes[0];
  const face = def.frameLength / 2 + def.bumperThickness;
  it('rests against the bumper face, low, when the slide is out', () => {
    const bars = spec.bars!(1);
    const gap = Math.min(...bars.map((b) => b.at[0] - b.r - face));
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(0.005);
    for (const b of bars) expect(b.at[1] + b.r).toBeLessThan(def.bumperTop);
  });
  it('a FUEL coming in under the roller is pushed up into it', () => {
    // The ball (on the carpet) stops on the first bar it meets.
    const hits = spec.bars!(1).map((b) => ({ b, x: b.at[0] + Math.sqrt((FUEL_R + b.r) ** 2 - (FUEL_R - b.at[1]) ** 2) }));
    const first = hits.reduce((p, q) => (q.x > p.x ? q : p));
    expect(first.b.at[1], 'bar below the ball center: pushes it up').toBeLessThan(FUEL_R);
    expect(rollerGap(spec, 1, new THREE.Vector3(first.x, FUEL_R, 0), FUEL_R), 'ball against the roller').toBeLessThan(0.006);
  });
  it('is folded up above the bumper when the slide is in', () => {
    for (const b of spec.bars!(0)) expect(b.at[1] - b.r).toBeGreaterThan(def.bumperTop);
  });
});

describe('4414 hood: raised for a shot, the robot is taller than the TRENCH arm', () => {
  const def = rebuilt2026.robots.find((r) => r.teamNumber === '4414')!;
  const m = def.mech as RebuiltMech;
  const hood = m.shooter!.hood as { min: number; stow?: number };
  const mech = new RebuiltMechanisms(m, def.frameLength / 2 + def.bumperThickness + 0.02, def.height);
  const top = (angle: number) => {
    mech.hood!.reset(angle);
    return def.height + mech.extraHeight;
  };
  it('stowed, the robot still drives under the TRENCH', () => {
    expect(top(hood.stow ?? hood.min)).toBeLessThan(TRENCH_CLEAR);
  });
  it('at the lowest shooting angle, the hood reaches into the TRENCH arm', () => {
    console.log(`4414 hood top: stowed ${(top(hood.stow ?? hood.min) * 1000).toFixed(0)} mm, shooting ${(top(hood.min) * 1000).toFixed(0)} mm, TRENCH ${(TRENCH_CLEAR * 1000).toFixed(0)} mm`);
    expect(top(hood.min)).toBeGreaterThan(TRENCH_CLEAR);
  });
  it('the robot grows smoothly as the hood rises', () => {
    let prev = top(hood.stow ?? hood.min);
    for (let a = hood.stow ?? hood.min; a >= hood.min; a -= 0.02) {
      const t = top(a);
      expect(t).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = t;
    }
  });
});

describe('REBUILT robots', () => {
  for (const def of rebuilt2026.robots) {
    const m = def.mech as RebuiltMech;
    const face = def.frameLength / 2 + (def.bumperFront ?? def.bumperThickness);
    describe(`${def.teamNumber} ${def.robotName}`, () => {
      it('hopper holds the stated capacity (lattice slots, or a physical pile)', () => {
        const h = 'bowl' in m.hopper ? new BowlHopper(m.hopper, FUEL_R) : new Hopper(m.hopper, FUEL_R);
        expect(h.capacity + m.feeder.lanes, `${def.teamNumber} capacity + staged`).toBeGreaterThanOrEqual(m.hopper.capacity);
        console.log(`${def.teamNumber}: ${h.capacity} ${'bowl' in m.hopper || m.hopper.pile ? 'physical' : 'lattice'} slots for capacity ${m.hopper.capacity}`);
      });
      for (const spec of m.intakes) {
        it(`intake (${spec.side > 0 ? 'front' : 'back'}, ${spec.motion.kind}) deploys over the bumper to the carpet`, () => {
          const [rx, ry] = rollerAt(spec, 1);
          expect(rx - spec.rollerR, 'roller clears the bumper face').toBeGreaterThan(face - 0.005);
          // Low enough to meet a FUEL: the roller's underside is below the top of a ball.
          expect(ry - spec.rollerR, 'roller low enough to meet a FUEL').toBeLessThan(FUEL_R * 2);
          expect(ry - spec.rollerR, 'roller above the carpet').toBeGreaterThan(0);
        });
        if (spec.bars) {
          it("the intake's bars never pass through the bumper", () => {
            // Side view (intake frame): the bumper is the box frame edge → face, bottom → top.
            let minClear = Infinity;
            for (let k = 0; k <= 400; k++) {
              for (const b of spec.bars!(k / 400)) {
                // (254's kicker rides 2 mm over its bumper, so there the 1" round of the edge counts.)
                const round = def.teamNumber === '254' ? IN : 0;
                const dx = Math.max(def.frameLength / 2 - b.at[0], 0, b.at[0] - (face - round));
                const dy = Math.max(def.bumperBottom - b.at[1], 0, b.at[1] - (def.bumperTop - round));
                minClear = Math.min(minClear, Math.hypot(dx, dy) - round - b.r);
              }
            }
            expect(minClear, 'bar clearance from the bumper').toBeGreaterThan(0);
            console.log(`${def.teamNumber}: intake bars stay ${(minClear * 1000).toFixed(1)} mm clear of the bumper`);
          });
        }
        it('intake stows inside the robot', () => {
          const [sx, sy] = rollerAt(spec, 0);
          expect(sx, 'stowed roller inside the bumpers').toBeLessThan(face);
          expect(sy + spec.rollerR, 'stowed roller under the robot height').toBeLessThan(def.height + IN * 0.75);
        });
        it.skipIf(m.hopper.capacity === 0)('a FUEL in front of the deployed roller is captured and carried inside', () => {
          const [rx, ry] = rollerAt(spec, 1);
          // A FUEL on the carpet just touching the roller (a compression roller sits above it).
          const reach = spec.rollerR + FUEL_R + 0.005;
          const dy = Math.min(reach * 0.95, Math.max(0, ry - FUEL_R));
          const ball = new THREE.Vector3(spec.side * (rx + Math.sqrt(reach * reach - dy * dy)), FUEL_R, 0);
          expect(touchesRoller(spec, 1, ball, FUEL_R)).toBe(true);
          expect(rollerGap(spec, 1, ball, FUEL_R)).toBeLessThan(0.02);
          // Not when stowed.
          expect(touchesRoller(spec, 0, ball, FUEL_R)).toBe(false);
          void ry;
          const path = capturePath(spec, 1, ball, FUEL_R);
          const end = path[path.length - 1];
          // The ball is pulled over the roller into the robot side (an extending hopper may sit
          // beyond the frame), and ends above the bumpers.
          expect(spec.side * end.x, 'path ends behind the roller').toBeLessThan(rx - spec.rollerR - FUEL_R * 0.5);
          expect(end.y - FUEL_R, 'path ends above the bumper top').toBeGreaterThan(def.bumperTop - 0.01);
          // Continuous path: no segment longer than 25 cm.
          for (let i = 1; i < path.length; i++) expect(path[i].distanceTo(path[i - 1])).toBeLessThan(0.25);
        });
      }
    });
  }
});
