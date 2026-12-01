import * as THREE from 'three';
import { inches, LB } from '../../../util/units';
import { RobotModel } from '../../../robot/RobotModel';
import { M } from '../../../robot/parts';
import { bumpers, climberTubes, electronics, elevator, frame, groundIntake, swerveConfig, swerveModules } from '../../../robot/kit';
import { sidePanels } from '../../../robot/graphics';
import type { Alliance } from '../../types';
import { algaeWheels, BUMPER_BOTTOM, BUMPER_T, BUMPER_TOP, coralEffector, def2025, frontIntake, modeledOn } from './common';

/*
 * Team 5026 Iron Panthers, 2025 (Championship winner, Newton). From the TBA match photo:
 * silver drilled structure, a black side panel with the team's red-and-white emblem, and red
 * anodized end-effector plates on the lift. Capabilities beyond what the photo shows are
 * approximated (see the reference record).
 */
const FRAME = inches(27);
const RED = 0xc8202a;
const SILVER = 0xc4c9cf;
const COLORS = { primary: RED, accent: 0x16181b, frame: SILVER };
const drivetrain = swerveConfig(FRAME, FRAME);

function buildModel(alliance: Alliance): RobotModel {
  const m = new RobotModel();
  const deck = frame(m, { length: FRAME, width: FRAME, color: SILVER, cross: [inches(4), -inches(6)], pan: 0x15171b });
  bumpers(m, { length: FRAME, width: FRAME, thickness: BUMPER_T, bottom: BUMPER_BOTTOM, top: BUMPER_TOP, number: '5026', numbers: ['left', 'right', 'front', 'back'] });
  swerveModules(m, drivetrain.modules, { style: 'mk4i', wheelR: drivetrain.wheelRadius, hub: RED, housing: 0x1b1d21 });
  electronics(m, { deck, battery: [-inches(9), 0, Math.PI / 2], pdh: [inches(8), inches(7)], rio: [inches(8), -inches(7)], radio: [inches(1), inches(8)], wire: RED });
  groundIntake(m, { x: FRAME / 2, deck, width: FRAME - inches(1), style: 'under', plateColor: RED, rollerColors: [0x1e1e1e, RED, 0x1e1e1e] });
  // Tall black side panel with the round emblem
  sidePanels(
    m.root,
    [
      [-FRAME / 2 + inches(1), deck],
      [inches(2), deck],
      [inches(2), deck + inches(12)],
      [-inches(4), deck + inches(20)],
      [-FRAME / 2 + inches(1), deck + inches(20)],
    ],
    FRAME / 2 - inches(1),
    M.plastic(0x101114, 0.45),
    { text: 'IRON PANTHERS', textBox: [-inches(6), deck + inches(6), inches(11), inches(1.8)] },
  );
  for (const side of [1, -1]) {
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(inches(3.2), 28), M.plastic(RED, 0.5));
    emblem.position.set(-inches(6), deck + inches(13), side * (FRAME / 2 - inches(0.8)));
    if (side < 0) emblem.rotation.y = Math.PI;
    const ring = new THREE.Mesh(new THREE.RingGeometry(inches(2), inches(2.6), 28), M.plastic(0xf2f2f2, 0.5));
    ring.position.copy(emblem.position).add(new THREE.Vector3(0, 0, side * 0.002));
    if (side < 0) ring.rotation.y = Math.PI;
    m.root.add(emblem, ring);
  }
  const carriage = elevator(m, { x: inches(2), deck, height: 0.74, width: inches(14), stages: 2, travel: 1.05, color: SILVER, stageColor: 0xb4bac1 });
  coralEffector(m, carriage, { x: inches(2), y: inches(5), width: inches(11), plate: RED, roller: 0x1e1e1e, tilt: -0.3 });
  algaeWheels(m, carriage, { x: inches(1), y: -inches(1), width: inches(10), color: RED, ballX: inches(7), ballY: -inches(3) });
  climberTubes(m, { x: -inches(10), deck, zs: [FRAME / 2 - inches(2.6), -FRAME / 2 + inches(2.6)], height: inches(16), travel: inches(12), color: RED });
  m.setAlliance(alliance);
  m.finalize();
  return m;
}

export const panthers5026 = def2025({
  id: 'panthers-5026',
  teamNumber: '5026',
  teamName: 'Iron Panthers',
  robotName: '2025 robot',
  location: 'Burlingame, CA',
  archetype: 'Elevator all-rounder',
  summary: 'Silver lift with red end-effector plates for CORAL and ALGAE, a ground intake and a shallow climb. Championship winner.',
  inspiredBy: modeledOn('5026'),
  mechanisms: [
    { name: 'Swerve drive', description: 'Inverted modules' },
    { name: 'Ground CORAL intake', description: 'Under the bumper' },
    { name: 'Elevator', description: 'L1–L4, REEF ALGAE' },
    { name: 'Shallow climber', description: 'Telescoping tubes' },
  ],
  ratings: { speed: 8, scoring: 8, auto: 8, endgame: 7, defense: 7 },
  drivetrain,
  frameLength: FRAME,
  frameWidth: FRAME,
  height: inches(36),
  mass: 120 * LB + 15 * LB,
  colors: COLORS,
  buildModel,
  mech: {
    intake: frontIntake(FRAME, FRAME, 0.26),
    coralGround: true,
    algaeGround: false,
    algaeReef: true,
    levels: [1, 2, 3, 4],
    processor: true,
    net: false,
    elevator: { stow: 0.5, max: 1.92, speed: 2.6 },
    climb: 'shallow',
    climbTime: 1.8,
    placeTime: 0.15,
  },
});
