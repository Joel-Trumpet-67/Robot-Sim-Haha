import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, circle, plate } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, led, shooter, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { CrescendoMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, heldNote, swerveConfig } from './common';

/*
 * Inspired by Team 4522 Team SCREAM's 2024 robot "AXL" (Championship winner), publicly
 * described as able to do every game task with an under-the-bumper intake. Our interpretation:
 * the whole shooter rides an elevator so it can reach the AMP and TRAP; very fast climb.
 * Fan-made, not a replica.
 */
const FRAME = inches(26);
const ELEV_X = -inches(2);
const COLORS = { primary: 0xf5c400, accent: 0x111111, frame: 0x2b2b2b };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [inches(5), -inches(6)] });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '4522', numberColor: '#ffe14a' });
  swerveModules(m, drivetrain.modules, { style: 'x2', wheelR: drivetrain.wheelRadius, hub: COLORS.primary, housing: 0x2a3a5a });
  electronics(m, { deck, battery: [-inches(9.5), -inches(6), 0], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [-inches(9), inches(7)], wire: 0xf5c400 });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: COLORS.primary, rollerColors: [0xf5c400, 0x1e1e1e, 0x1e1e1e] });
  // Handoff funnel between intake and the elevator-mounted shooter
  for (const z of [inches(6.2), -inches(6.2)]) {
    const f = plate(
      [
        [inches(9), deck],
        [inches(9), deck + inches(2.5)],
        [ELEV_X + inches(3), deck + inches(6)],
        [ELEV_X + inches(3), deck],
      ],
      [circle(inches(5), deck + inches(1.8), inches(0.9), 12)],
      inches(0.19),
      M.polycarb(),
      0,
    );
    f.position.z = z;
    m.root.add(f);
  }
  const carriage = elevator(m, { x: ELEV_X, deck, height: inches(16), width: inches(15), stages: 2, travel: 0.25, color: COLORS.frame, stageColor: COLORS.primary });
  const mount = new THREE.Group();
  carriage.add(mount);
  shooter(m, { pivotX: 0, pivotH: inches(6), length: inches(13), width: inches(12), yaw: Math.PI, plateColor: COLORS.accent, wheelColors: [0xf5c400, 0x1e1e1e], rows: 2, parent: mount });
  heldNote(m, inches(2), deck + inches(4.2), -0.3);
  climberTubes(m, { x: inches(4), deck, zs: [FRAME / 2 - inches(2.2), -FRAME / 2 + inches(2.2)], height: inches(18), travel: inches(19), color: COLORS.primary });
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(6), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

const DECK = inches(2.25) + inches(0.5);

export const scream4522: RobotDefinition<CrescendoMech> = {
  id: 'axl-4522',
  season: 'crescendo-2024',
  teamNumber: '4522',
  teamName: 'Team SCREAM',
  robotName: 'AXL-Inspired',
  location: 'Sedalia, MO',
  archetype: 'Endgame specialist',
  summary: 'Every game task, with an elevator that lifts the whole shooter for the AMP and TRAP and the fastest climb in the roster.',
  inspiredBy: "Inspired by Team 4522 Team SCREAM's 2024 Championship-winning robot AXL. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'Compact X-style modules' },
    { name: 'Under-bumper intake', description: 'Hands NOTES up into the shooter' },
    { name: 'Elevator shooter', description: 'Two-stage elevator raises the whole shooter' },
    { name: 'Fast climber', description: 'Fastest climb; TRAP from the chain' },
  ],
  ratings: { speed: 7, scoring: 8, auto: 7, endgame: 10, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(26.5),
  mass: 124 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.07, xMax: FRAME / 2 + BUMPER_T + 0.24, halfWidth: FRAME / 2 - inches(1.5), maxHeight: 0.12 },
    shooter: { mount: 'pivot', yaw: Math.PI, pivotX: ELEV_X, pivotH: DECK + inches(3) + inches(6), length: inches(13), minAngle: 0.3, maxAngle: 1.3, exitSpeed: 13.5, pivotRate: 4, spinUpTime: 0.5, range: 6 },
    amp: true,
    trap: true,
    pass: false,
    climber: { extendTime: 0.75, liftTime: 1.05, liftHeight: 0.45 },
    elevator: true,
  },
};
