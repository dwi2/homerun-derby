import { battingStats } from '../rules/game.js';
import { percent } from '@baseball/shared/ui/units.js';

// What the stadium's big screen shows for a round, or before there is one.
export function boardFor(round, units, text) {
  const counts = round?.practice
    ? [[text.swings, round.swings], [text.contact, percent(battingStats(round).contactRate)]]
    : [[text.homers, round?.homers ?? 0], [text.outs, round?.outs ?? 0]];
  return {
    title: text.title,
    cells: [...counts, [text.longest(units.lengthName), units.length(round?.longestFt ?? 0)]],
  };
}
