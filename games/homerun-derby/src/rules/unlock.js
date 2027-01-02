import { ES_CON } from '@baseball/shared/parks/parks.js';

// Stadiums that have to be earned, by id: how many homers one round takes, by mode and difficulty.
const NEEDED = {
  [ES_CON.id]: {
    timing: { normal: 6, hard: 4, professional: 2 },
    aim: { normal: 3, hard: 2, professional: 1 },
  },
};

export const mustBeEarned = (park) => park.id in NEEDED;

export function earns(park, { mode, difficulty, homers }) {
  const needed = NEEDED[park.id]?.[mode]?.[difficulty];
  return needed !== undefined && homers >= needed;
}

// Whether a best score from before would have earned it, at any stadium.
// getBest(mode, difficulty, parkId) -> {homers}
export function earnedByBests(park, parks, getBest) {
  return Object.entries(NEEDED[park.id] ?? {}).some(([mode, levels]) => Object.keys(levels).some((difficulty) => (
    parks.some(({ id }) => earns(park, { mode, difficulty, homers: getBest(mode, difficulty, id).homers }))
  )));
}
