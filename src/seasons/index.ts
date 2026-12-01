import type { SeasonDefinition } from './types';

/**
 * Season registry. Menus read this lightweight metadata; the season module itself (field,
 * rules, robots) is loaded on demand with a dynamic import so only the chosen season loads.
 */
export interface SeasonInfo {
  id: string;
  year: number;
  name: string;
  tagline: string;
  /** Brand colors for menus/artwork (CSS). */
  colors: [string, string];
  /** Short description of the scoring objective. */
  objective: string[];
  load(): Promise<SeasonDefinition>;
}

export const SEASONS: SeasonInfo[] = [
  {
    id: 'crescendo-2024',
    year: 2024,
    name: 'CRESCENDO',
    tagline: 'Score NOTES in the SPEAKER and AMP, then get ONSTAGE.',
    colors: ['#ff7a1a', '#8a3ffc'],
    objective: ['SPEAKER and AMP scoring with foam-ring NOTES', 'AMPLIFY to boost SPEAKER points', 'Climb the STAGE chains, score the TRAP'],
    load: () => import('./crescendo2024').then((m) => m.crescendo2024),
  },
  {
    id: 'reefscape-2025',
    year: 2025,
    name: 'REEFSCAPE',
    tagline: 'Build the REEF with CORAL, clear the ALGAE, and climb the BARGE.',
    colors: ['#7b3fe4', '#14b8a6'],
    objective: ['Score CORAL on REEF levels L1–L4', 'ALGAE into the PROCESSOR and NET', 'Climb a DEEP or SHALLOW CAGE'],
    load: () => import('./reefscape2025').then((m) => m.reefscape2025),
  },
  {
    id: 'rebuilt-2026',
    year: 2026,
    name: 'REBUILT',
    tagline: 'Feed FUEL into your HUB while it is ACTIVE, then climb the TOWER.',
    colors: ['#ffd21a', '#5b6472'],
    objective: ['Shoot FUEL into your HUB while it is ACTIVE', 'HUBS alternate by SHIFT after AUTO', 'Climb the TOWER to LEVEL 1–3'],
    load: () => import('./rebuilt2026').then((m) => m.rebuilt2026),
  },
];

const cache = new Map<string, Promise<SeasonDefinition>>();
export function loadSeason(id: string): Promise<SeasonDefinition> {
  const info = SEASONS.find((s) => s.id === id) ?? SEASONS[0];
  if (!cache.has(info.id)) cache.set(info.id, info.load());
  return cache.get(info.id)!;
}
export const seasonInfo = (id: string) => SEASONS.find((s) => s.id === id) ?? SEASONS[0];
