import type { SeasonDefinition } from './types';
import { crescendo2024 } from './crescendo2024';

/** All playable seasons. Add a new season by implementing SeasonDefinition and listing it here. */
export const SEASONS: SeasonDefinition[] = [crescendo2024];
export const getSeason = (id: string) => SEASONS.find((s) => s.id === id) ?? SEASONS[0];
