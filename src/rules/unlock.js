// Stadiums that have to be earned. park.unlock says how many homers one round takes.

export function earns(park, { mode, difficulty, homers }) {
  const needed = park.unlock?.[mode]?.[difficulty];
  return needed !== undefined && homers >= needed;
}

// Whether a best score from before would have earned it, at any stadium.
// getBest(mode, difficulty, parkId) -> {homers}
export function earnedByBests(park, parks, getBest) {
  return Object.entries(park.unlock).some(([mode, levels]) => Object.keys(levels).some((difficulty) => (
    parks.some(({ id }) => earns(park, { mode, difficulty, homers: getBest(mode, difficulty, id).homers }))
  )));
}
