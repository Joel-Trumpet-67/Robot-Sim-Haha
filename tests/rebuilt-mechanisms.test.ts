import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { capturePath, rollerAt, rollerGap, touchesRoller } from '../src/robot/mech/intake';
import { Axis, aimTurret, Polyline } from '../src/robot/mech/motion';
import { Hopper } from '../src/robot/mech/storage';
import { rebuilt2026 } from '../src/seasons/rebuilt2026';
import { FUEL_R } from '../src/seasons/rebuilt2026/constants';
import type { RebuiltMech } from '../src/seasons/rebuilt2026/mechanisms';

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

describe('REBUILT robots', () => {
  for (const def of rebuilt2026.robots) {
    const m = def.mech as RebuiltMech;
    const face = def.frameLength / 2 + def.bumperThickness;
    describe(`${def.teamNumber} ${def.robotName}`, () => {
      it('hopper lattice holds the stated capacity', () => {
        const h = new Hopper(m.hopper, FUEL_R);
        expect(h.slots.length + m.feeder.lanes, `${def.teamNumber} slots + staged`).toBeGreaterThanOrEqual(m.hopper.capacity);
        console.log(`${def.teamNumber}: ${h.slots.length} slots for capacity ${m.hopper.capacity}`);
      });
      for (const spec of m.intakes) {
        it(`intake (${spec.side > 0 ? 'front' : 'back'}, ${spec.motion.kind}) deploys over the bumper to the carpet`, () => {
          const [rx, ry] = rollerAt(spec, 1);
          expect(rx - spec.rollerR, 'roller clears the bumper face').toBeGreaterThan(face - 0.005);
          // Low enough to meet a FUEL: the roller's underside is below the top of a ball.
          expect(ry - spec.rollerR, 'roller low enough to meet a FUEL').toBeLessThan(FUEL_R * 2);
          expect(ry - spec.rollerR, 'roller above the carpet').toBeGreaterThan(0);
        });
        if (spec.bars && spec.motion.kind === 'slide') {
          it('the sliding scoop never passes through the bumper', () => {
            // Bars ride with the roller along the slide; over the bumper they must stay above it.
            const [dx1, dy1] = rollerAt(spec, 1);
            let minClear = Infinity;
            for (let k = 0; k <= 400; k++) {
              const u = k / 400;
              const [x, y] = rollerAt(spec, u);
              for (const b of spec.bars!) {
                const bx = b.at[0] + x - dx1;
                const by = b.at[1] + y - dy1;
                if (bx + b.r < def.frameLength / 2 || bx - b.r > face) continue;
                minClear = Math.min(minClear, by - b.r - def.bumperTop);
              }
            }
            expect(minClear, 'clearance over the bumper top').toBeGreaterThan(0);
            console.log(`${def.teamNumber}: scoop clears the bumper by ${(minClear * 1000).toFixed(1)} mm`);
          });
        }
        it('intake stows inside the robot', () => {
          const [sx, sy] = rollerAt(spec, 0);
          expect(sx, 'stowed roller inside the bumpers').toBeLessThan(face);
          expect(sy + spec.rollerR, 'stowed roller under the robot height').toBeLessThan(def.height + IN * 0.75);
        });
        it.skipIf(m.hopper.capacity === 0)('a FUEL in front of the deployed roller is captured and carried inside', () => {
          const [rx, ry] = rollerAt(spec, 1);
          const ball = new THREE.Vector3(spec.side * (rx + spec.rollerR + FUEL_R + 0.005), FUEL_R, 0);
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
