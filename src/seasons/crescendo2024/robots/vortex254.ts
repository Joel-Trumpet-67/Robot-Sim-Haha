import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { circle, M, plate, triPocket, tube, zCylinder } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, shooter, swerveModules } from '../../../robot/kit';
import { sidePanels, smoked, strut } from '../../../robot/graphics';
import type { RobotDefinition } from '../../../robot/types';
import type { Alliance } from '../../types';
import type { CrescendoMech } from '../mechanisms';
import { BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, heldNote, modeledOn, swerveConfig, underIntake } from './common';

/*
 * Team 254 The Cheesy Poofs, 2024 "Vortex" (Einstein finalist). From the team's reveal photo and
 * write-up: black frame with blue anodized rails, under-bumper intake, a turreted shooter (big
 * black turret ring, pocketed black side plates, stacked black flywheels), a back elevator with a
 * pocketed truss top plate and rollers for AMP/TRAP, a tall black side panel and a smoked
 * polycarbonate back panel.
 */
const FRAME = inches(26.5);
const TURRET = { x: -inches(1), h: inches(13) };
const BLUE = 0x1d6fe0;
const BLACK = 0x1c1e22;
const COLORS = { primary: BLUE, accent: 0xd7dde4, frame: BLACK };
const drivetrain = swerveConfig(FRAME, FRAME, { driveRatio: 6.12 });

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: BLACK, cross: [inches(4), -inches(8)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '254', numbers: ['left', 'right', 'back', 'front'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: BLUE, housing: 0x15171b });
  electronics(m, { deck, battery: [inches(8.5), -inches(6), Math.PI / 2], pdh: [inches(2), inches(8)], rio: [-inches(10), inches(8)], radio: [-inches(10), -inches(8)], wire: 0x2f74ff });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: BLACK, rollerColors: [0x1e1e1e, BLUE, 0x1e1e1e] });
  // Blue anodized side rails with the hooked front ends, and blue back posts
  for (const z of [FRAME / 2 - inches(0.6), -FRAME / 2 + inches(0.6)]) {
    strut(m.root, [-FRAME / 2 + inches(1), deck + inches(3.5)], [FRAME / 2 - inches(3), deck + inches(3.5)], z, BLUE, inches(1), inches(1));
    strut(m.root, [FRAME / 2 - inches(3), deck + inches(3.5)], [FRAME / 2 - inches(1), deck + inches(1)], z, BLUE, inches(1), inches(1));
    strut(m.root, [-FRAME / 2 + inches(1), deck], [-FRAME / 2 + inches(1), deck + inches(21)], z, BLUE, inches(1), inches(1));
  }
  // Tall black side panel (left), sloping down toward the front
  sidePanels(
    m.root,
    [
      [-FRAME / 2 + inches(1), deck],
      [inches(2), deck],
      [inches(2), deck + inches(6)],
      [-FRAME / 2 + inches(6), deck + inches(21)],
      [-FRAME / 2 + inches(1), deck + inches(21)],
    ],
    -FRAME / 2 + inches(1.4),
    M.plastic(0x111215, 0.5),
    { mirror: false, text: 'CHEESY POOFS', textBox: [-inches(6), deck + inches(8), inches(9), inches(2)] },
  );
  heldNote(m, TURRET.x + inches(2), deck + inches(3.4), 0);
  const L = inches(13);
  shooter(m, {
    pivotX: TURRET.x,
    pivotH: TURRET.h,
    length: L,
    width: inches(12),
    yaw: Math.PI,
    plateColor: BLACK,
    wheelColors: [0x16181b, 0x26292e],
    turret: true,
    turretR: inches(8.5),
    turretDrop: TURRET.h - deck - inches(1.4),
    wheelR: inches(2.4),
    wheelWidth: inches(2),
    wheelsPerRow: 2,
    hood: false,
    rollers: [
      [L - inches(2.6), inches(3.6)],
      [L - inches(5.2), -inches(0.6)],
    ],
    outline: [
      [-inches(3), -inches(5)],
      [-inches(3), inches(3)],
      [inches(3), inches(7.5)],
      [L, inches(6.5)],
      [L + inches(1), inches(2)],
      [L - inches(1), -inches(4)],
      [inches(4), -inches(7)],
    ],
    holes: [circle(inches(1.5), inches(0.5), inches(2.2), 20), circle(inches(5.5), inches(4), inches(1.3)), circle(inches(6), -inches(3.5), inches(1.4)), circle(-inches(1), -inches(2.5), inches(0.9))],
  });
  // Back elevator for AMP/TRAP: pocketed truss top plate with two long rollers
  const carriage = elevator(m, { x: -FRAME / 2 + inches(3), deck, height: inches(18), width: inches(13), stages: 1, travel: 0.32, color: BLACK, stageColor: BLUE });
  const top = new THREE.Group();
  top.position.set(-inches(1), inches(15.5), 0);
  carriage.add(top);
  const truss = plate(
    [
      [-inches(1.5), -inches(1.6)],
      [inches(6), -inches(1.6)],
      [inches(6), inches(1.6)],
      [-inches(1.5), inches(1.6)],
    ],
    [0, 1, 2].map((k) => triPocket([inches(0.2 + k * 2), -inches(1)], [inches(1.2 + k * 2), inches(1)], [inches(2.2 + k * 2), -inches(1)])),
    inches(0.19),
    M.anodized(BLACK),
  );
  truss.rotation.x = -Math.PI / 2;
  top.add(truss);
  for (const x of [inches(0.5), inches(4.5)]) {
    const r = zCylinder(inches(0.75), inches(14), M.plastic(0x1b1b1b, 0.7), 16);
    r.position.set(x, inches(1.2), 0);
    top.add(r);
    m.addRoller('flywheel', r);
  }
  const back = plate(
    [
      [-inches(12), 0],
      [inches(12), 0],
      [inches(12), inches(17)],
      [-inches(12), inches(17)],
    ],
    [],
    inches(0.12),
    smoked(),
    0,
  );
  back.rotation.y = Math.PI / 2;
  back.position.set(-FRAME / 2 + inches(1.6), deck, 0);
  m.root.add(back);
  const shaft = tube(FRAME - inches(3), inches(1), inches(1), BLACK);
  shaft.rotation.y = Math.PI / 2;
  shaft.position.set(-FRAME / 2 + inches(1), deck + inches(21), 0);
  m.root.add(shaft);
  climberTubes(m, { x: inches(5), deck, zs: [FRAME / 2 - inches(2.3), -FRAME / 2 + inches(2.3)], height: inches(17), travel: inches(16), color: BLACK });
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
  archetype: 'Turret shooter',
  summary: 'A turreted shooter that tracks the SPEAKER while the chassis does anything else; the back elevator handles the AMP and TRAP.',
  inspiredBy: modeledOn('254', 'Vortex'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules, L3 gearing' },
    { name: 'Under-bumper intake', description: 'Full-width touch-it-own-it intake' },
    { name: 'Turret shooter', description: 'Aims independently of the drivetrain; shoots on the move' },
    { name: 'AMP/TRAP elevator', description: 'Back elevator with a roller end effector' },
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
    intake: underIntake(FRAME, FRAME),
    shooter: { mount: 'turret', yaw: Math.PI, pivotX: TURRET.x, pivotH: TURRET.h, length: inches(13), minAngle: 0.3, maxAngle: 1.3, exitSpeed: 14.5, pivotRate: 4, spinUpTime: 0.45, range: 7.5, turretRate: 8, turretLimit: 3.4 },
    amp: true,
    trap: true,
    pass: true,
    climber: { extendTime: 1.0, liftTime: 1.4, liftHeight: 0.42 },
    elevator: true,
  },
};
