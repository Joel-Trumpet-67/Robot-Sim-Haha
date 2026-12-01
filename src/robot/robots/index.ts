import type { RobotDefinition } from '../types';
import { kestrel } from './kestrel';

export const ROBOTS: RobotDefinition[] = [kestrel];
export const getRobot = (id: string) => ROBOTS.find((r) => r.id === id) ?? ROBOTS[0];
