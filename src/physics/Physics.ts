import RAPIER from '@dimforge/rapier3d-compat';

export { RAPIER };

/** Collision groups: high 16 bits = membership, low 16 bits = filter. */
export const GROUP = {
  FIELD: 0x0001,
  ROBOT: 0x0002,
  PIECE: 0x0004,
} as const;

export const groups = (member: number, filter: number) => ((member & 0xffff) << 16) | (filter & 0xffff);

let ready: Promise<void> | null = null;
export function initPhysics(): Promise<void> {
  if (!ready) ready = RAPIER.init();
  return ready;
}

export const PHYSICS_HZ = 120;
export const PHYSICS_DT = 1 / PHYSICS_HZ;

export function createWorld(): RAPIER.World {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = PHYSICS_DT;
  world.integrationParameters.numSolverIterations = 8;
  return world;
}
