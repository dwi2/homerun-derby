// Which club is visiting: the road uniform of any of these parks but this one.
// last: who visited before, so that the next round brings someone else.
export function pickVisitors(park, parks, rng, last) {
  const kits = parks.filter((other) => other !== park && other.away).map((other) => other.away);
  const others = kits.filter((kit) => kit !== last);
  const from = others.length ? others : kits;
  return from[Math.floor(rng() * from.length)];
}
