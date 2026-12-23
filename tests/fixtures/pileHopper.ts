import type { IntakeSpec } from '../../src/robot/mech/intake';
import type { PileSpec } from '../../src/robot/mech/pile';

/*
 * Test bed for the shared physical pile (src/robot/mech/pile.ts): a hopper with a dye rotor, funnels, a
 * sloped floor, ledges and a front wall that rides out with a compression intake. (These were the numbers of
 * the hand-built 4414 before it switched to the owner's model.)
 */
export const PILE_HOPPER: PileSpec = {
  back: -0.3175,
  front: 0.36011980291411666,
  frontRide: { key: 'intake0', dx: 0.3049351970858833 },
  halfW: 0.362,
  deck: 0.1,
  top: 0.61,
  disc: { x: 0, z: 0, r: 0.242, y: 0.106, pitch: 0.44 },
  ramps: [
    { x: 0, z: 0, r0: 0.242, y0: 0.1, r1: 0.3135, y1: 0.186, a0: 2.4085543677521746, a1: 3.8746309394274117 },
    { x: 0, z: 0, r0: 0.242, y0: 0.1, r1: 0.302, y1: 0.138, a0: 0.6632251157578453, a1: 1.2566370614359172 },
    { x: 0, z: 0, r0: 0.242, y0: 0.1, r1: 0.302, y1: 0.138, a0: 5.026548245743669, a1: 5.619960191421741 },
  ],
  floor: { x: 0, z: 0, r0: 0.242, slope: 0.2 },
  blocks: [
    {
      x0: 0.25166480291411675,
      x1: 0.3116648029141167,
      y0: 0.23477837285505812,
      y1: 0.29477837285505815,
      z0: 0.3025,
      z1: 0.3685,
      ride: { key: 'intake0', dx: 0.3049351970858833, dy: -0.02667837285505817 },
    },
    {
      x0: 0.25166480291411675,
      x1: 0.3116648029141167,
      y0: 0.23477837285505812,
      y1: 0.29477837285505815,
      z0: -0.3685,
      z1: -0.3025,
      ride: { key: 'intake0', dx: 0.3049351970858833, dy: -0.02667837285505817 },
    },
    {
      x0: 0.2587548029141167,
      x1: 0.3073748029141167,
      y0: 0.17736837285505816,
      y1: 0.22598837285505816,
      z0: -0.3685,
      z1: 0.3685,
      ride: { key: 'intake0', dx: 0.3049351970858833, dy: -0.02667837285505817 },
    },
    { x0: -0.3175, x1: -0.251, y0: 0.54865, y1: 0.555, z0: -0.362, z1: 0.362 },
    { x0: -0.251, x1: -0.226, y0: 0.54865, y1: 0.555, z0: -0.15, z1: 0.15 },
  ],
  ledges: [
    { x0: 0.3175, y: 0.156, run: 0.06 },
    {
      x0: 0.23446480291411667,
      y: 0.23027837285505817,
      run: 0.05,
      from: 0.3175,
      ride: { key: 'intake0', dx: 0.3049351970858833, dy: -0.02667837285505817 },
    },
  ],
  columns: [{ x: 0, z: 0, r: 0.098, y0: 0.106, y1: 0.41 }, { x: 0, z: 0, r: 0.19, y0: 0.41, y1: 0.555 }, { x: 0, z: 0, r: 0.246, y0: 0.54865, y1: 0.555 }],
  inlet: { x: 0, z: 0, r: 0.098 },
  spawn: [0.2, 0.3, 0],
  pack: 0.93,
};

export const PILE_INTAKE: IntakeSpec = {
  side: 1,
  motion: { kind: 'slide', roller: [0.2830648029141167, 0.20167837285505816], dir: -0.08726646259971649, travel: 0.3061 },
  width: 0.731,
  rollerR: 0.0286,
  deployTime: 0.6,
  speed: 3.5,
  under: true,
  entry: [[-0.078, 0.03], [-0.158, 0.09], [-0.288, 0.125]],
  stayOut: true,
  holdTime: 0.5,
  front: 0.0555,
};
