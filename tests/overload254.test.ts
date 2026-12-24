import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { rollerAt } from '../src/robot/mech/intake';
import { carried, Hopper } from '../src/robot/mech/storage';
import type { GamePiece } from '../src/game/GamePiece';
import { FUEL_R } from '../src/seasons/rebuilt2026/constants';
import { RebuiltMechanisms, type DrumShooter, type RebuiltMech } from '../src/seasons/rebuilt2026/mechanisms';
import { overload254 } from '../src/seasons/rebuilt2026/robots/overload254';
import { loadModels } from './fixtures/models';

await loadModels();

/*
 * 254 Overload is the owner's .glb: the numbers its mechanisms use must stay the model's own, in every
 * position of the intake, and FUEL must fit between the drawn parts.
 */
const mech = overload254.mech as RebuiltMech;
const pile = (mech.hopper as { pile: import('../src/robot/mech/pile').PileSpec }).pile;
const sh = mech.shooter as DrumShooter;
const model = overload254.buildModel('blue');
const at = (name: string) => {
  model.root.updateMatrixWorld(true);
  return model.root.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
};
/** Side-view gap between a FUEL centered at p and a roller. */
const gap = (p: number[], c: THREE.Vector3, r: number) => Math.hypot(p[0] - c.x, p[1] - c.y) - r - FUEL_R;

describe('254 Overload follows the owner’s model', () => {
  for (const u of [0, 0.25, 0.5, 0.75, 1]) {
    it(`intake and floor where the model has them (intake ${u * 100}% out)`, () => {
      model.drive('intake0', u);
      const roller = at('intake_roller');
      const [rx, ry] = rollerAt(mech.intakes[0], u);
      expect(rx).toBeCloseTo(roller.x, 3);
      expect(ry).toBeCloseTo(roller.y, 3);
      const [floor, upper] = pile.profile!({ intake0: u });
      expect(upper[0]).toBeCloseTo(at('intake_upper_roller').x, 3);
      expect(upper[1]).toBeCloseTo(at('intake_upper_roller').y, 3);
      // The belts' highest and farthest points against the drawn floor.
      const box = new THREE.Box3().setFromObject(model.root.getObjectByName('hopper_floor')!, true);
      expect(Math.abs(floor[2] + floor[4] - box.max.x)).toBeLessThan(0.004);
      expect(Math.abs(floor[3] + floor[4] - box.max.y)).toBeLessThan(0.004);
    });
  }
  it('FUEL fits up the feeder, squeezed no more than foam gives', () => {
    for (const u of [0, 1]) {
      model.drive('intake0', u);
      const pts = (sh.feedIn as (v: Record<string, number>) => [number, number][])({ intake0: u });
      for (const n of ['top', 'middle', 'bottom']) {
        const c = at(`feeder_roller_${n}`);
        const worst = Math.min(...pts.map((p) => gap(p, c, 0.0175)));
        console.log(`254 feeder ${n}, intake ${u ? 'out' : 'in'}: ${(worst * 1000).toFixed(0)} mm`);
        expect(worst).toBeGreaterThan(-0.035);
      }
    }
  });
  it('FUEL going in clears the rollers and the front of the floor', () => {
    model.drive('intake0', 1);
    const floor = pile.profile!({ intake0: 1 })[0];
    for (const p of mech.intakes[0].route!) {
      expect(gap(p, at('intake_roller'), 0.0395)).toBeGreaterThan(-0.012);
      expect(gap(p, at('intake_upper_roller'), 0.026)).toBeGreaterThan(-0.012);
      expect(gap(p, new THREE.Vector3(floor[2], floor[3], 0), floor[4])).toBeGreaterThan(-0.012);
    }
  });
  it('the hood turns with the launch angle and FUEL leaves square to its last roller', () => {
    const m = new RebuiltMechanisms(mech, 0.4, overload254.height);
    const hood = sh as unknown as { hood: { min: number; max: number } };
    for (const f of [0, 0.5, 1]) {
      const elev = hood.hood.min + f * (hood.hood.max - hood.hood.min);
      model.drive('hood', f);
      const r = at('hood_roller_upper');
      expect(Math.PI / 2 - Math.atan2(r.y - sh.drum[1], r.x - sh.drum[0])).toBeCloseTo(elev, 2);
      m.hood!.reset(elev);
      const exit = m.exitPoint();
      expect(Math.atan2(exit.y - sh.drum[1], exit.x - sh.drum[0])).toBeCloseTo(Math.PI / 2 - elev, 2);
    }
  });
});

describe('254 lifting floor', () => {
  const still = { rotorW: 0, ax: 0, az: 0, omega: 0, alpha: 0 };
  it('loose FUEL stays on top of the floor while it lifts, and rolls to the feeder', () => {
    const h = new Hopper(mech.hopper as never, FUEL_R);
    for (let i = 0; i < 20; i++) h.settle(carried({} as GamePiece, h.spawnPoint(i)), { intake0: 1 });
    expect(h.count).toBe(20);
    let taken = 0;
    for (let k = 0; k < 600; k++) {
      const values = { intake0: Math.max(0, 1 - k / 200) };
      const before = h.items.map((b) => b.pos.clone());
      h.step(1 / 120, { values, ...still, belt: 1 });
      h.items.forEach((b, i) => {
        expect(b.pos.distanceTo(before[i])).toBeLessThan(0.0501);
        expect(Number.isFinite(b.pos.x + b.pos.y + b.pos.z)).toBe(true);
        const slope = h.pile!.floorAt(b.pos.x, 0);
        expect(b.pos.y).toBeGreaterThan(slope + FUEL_R * 0.8);
      });
      if (k % 5 === 0 && h.take(((taken % 4) - 1.5) * 0.15)) taken++;
    }
    expect(taken).toBe(20);
  });
});
