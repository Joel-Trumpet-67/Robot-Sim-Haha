import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M, plate, roundedRect, tube } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, led, panel, rollerSet, shooter, swerveModules } from '../../../robot/kit';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { CrescendoMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, heldNote, swerveConfig } from './common';

/*
 * Inspired by Team 254 The Cheesy Poofs' 2024 robot (Einstein finalist), publicly described
 * as: under-bumper full-width intake, turreted adjustable shooter, elevator for AMP/TRAP, and
 * winch-down climber arms. Fan interpretation for this simulator, not a replica.
 */
const FRAME = inches(26.5);
const TURRET = { x: -inches(3), h: inches(12.5) };
const COLORS = { primary: 0x1d6fe0, accent: 0xd7dde4, frame: 0x26292e };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: COLORS.frame, cross: [inches(4), -inches(8)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '254', numbers: ['left', 'right', 'back', 'front'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: COLORS.primary, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(8.5), -inches(6), Math.PI / 2], pdh: [inches(2), inches(8)], rio: [-inches(10), inches(8)], radio: [-inches(10), -inches(8)], wire: 0x2f74ff });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: COLORS.frame, rollerColors: [0x1e1e1e, 0x1d6fe0, 0x1e1e1e] });
  // Turret tower: four posts + top plate carrying the turret bearing
  for (const [x, z] of [
    [TURRET.x + inches(4), inches(5)],
    [TURRET.x + inches(4), -inches(5)],
    [TURRET.x - inches(4), inches(5)],
    [TURRET.x - inches(4), -inches(5)],
  ]) {
    const post = tube(TURRET.h - deck - inches(4), inches(1), inches(1), COLORS.frame);
    post.rotation.z = Math.PI / 2;
    post.position.set(x, deck + (TURRET.h - deck - inches(4)) / 2, z);
    m.root.add(post);
  }
  const deckPlate = plate(roundedRect(0, 0, inches(11), inches(12), inches(1)), [], inches(0.25), M.anodized(COLORS.accent));
  deckPlate.rotation.x = -Math.PI / 2;
  deckPlate.position.set(TURRET.x, TURRET.h - inches(4.2), 0);
  m.root.add(deckPlate);
  heldNote(m, TURRET.x + inches(2), deck + inches(3.2), 0);
  shooter(m, { pivotX: TURRET.x, pivotH: TURRET.h, length: inches(12), width: inches(14), yaw: Math.PI, plateColor: COLORS.primary, wheelColors: [0x1d6fe0, 0x1e1e1e], rows: 2, turret: true });
  // AMP/TRAP elevator at the back with a small roller end effector
  const carriage = elevator(m, { x: -FRAME / 2 + inches(3), deck, height: inches(18), width: inches(9), stages: 1, travel: 0.32, color: COLORS.frame, stageColor: COLORS.accent });
  const ee = new THREE.Group();
  ee.position.set(-inches(1.5), inches(1), 0);
  carriage.add(ee);
  rollerSet(m, ee, 'flywheel', [[-inches(1.5), 0]], inches(8), [0x1d6fe0]);
  climberTubes(m, { x: inches(5), deck, zs: [FRAME / 2 - inches(2.3), -FRAME / 2 + inches(2.3)], height: inches(17), travel: inches(16), color: COLORS.primary });
  panel(m, m.root, inches(9), inches(5), inches(8), deck + inches(5), FRAME / 2 - inches(1), 0, COLORS.frame);
  panel(m, m.root, inches(9), inches(5), inches(8), deck + inches(5), -FRAME / 2 + inches(1), 0, COLORS.frame);
  for (const z of [FRAME / 2 + inches(0.05), -FRAME / 2 - inches(0.05)]) led(m, 0, BUMPER_TOP + inches(0.4), z, FRAME - inches(6), COLORS.primary);
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const vortex254: RobotDefinition<CrescendoMech> = {
  id: 'vortex-254',
  season: 'crescendo-2024',
  teamNumber: '254',
  teamName: 'The Cheesy Poofs',
  robotName: 'Vortex',
  location: 'San Jose, CA',
  archetype: 'Mechanism-heavy',
  summary: 'Turreted shooter tracks the SPEAKER while the chassis does anything else; a back elevator handles the AMP and TRAP.',
  inspiredBy: "Inspired by Team 254's 2024 Championship finalist robot. Fan-made interpretation, not a replica.",
  mechanisms: [
    { name: 'Swerve drive', description: 'Flat inverted modules, L3 gearing' },
    { name: 'Under-bumper intake', description: 'Full-width touch-it-own-it intake' },
    { name: 'Turret shooter', description: 'Aims independently of the drivetrain; shoot on the move' },
    { name: 'AMP/TRAP elevator', description: 'Raises the shot for AMP and TRAP' },
    { name: 'Winch climber', description: 'Twin hooks, TRAP from the chain' },
  ],
  ratings: { speed: 8, scoring: 9, auto: 9, endgame: 9, defense: 5 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  bumperThickness: BUMPER_T,
  bumperBottom: BUMPER_BOTTOM,
  bumperTop: BUMPER_TOP,
  height: inches(26.5),
  mass: 125 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: { xMin: FRAME / 2 + BUMPER_T - 0.07, xMax: FRAME / 2 + BUMPER_T + 0.24, halfWidth: FRAME / 2 - inches(1.5), maxHeight: 0.12 },
    shooter: { mount: 'turret', yaw: Math.PI, pivotX: TURRET.x, pivotH: TURRET.h, length: inches(12), minAngle: 0.3, maxAngle: 1.3, exitSpeed: 14.5, pivotRate: 4, spinUpTime: 0.45, range: 7.5, turretRate: 8, turretLimit: 3.4 },
    amp: true,
    trap: true,
    pass: true,
    climber: { extendTime: 1.0, liftTime: 1.4, liftHeight: 0.42 },
    elevator: true,
  },
};
