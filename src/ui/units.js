import { FT, MPH } from '../config.js';

const KMH = 1 / 3.6; // metres per second

function isUS(locale) {
  try {
    return new Intl.Locale(locale).region === 'US';
  } catch {
    return false;
  }
}

// share: from 0 to 1, or null for nothing to show yet.
export const percent = (share) => (share === null ? '–' : `${Math.round(share * 100)}%`);

// How to show speeds and distances. The game itself keeps mph and feet.
export function unitsFor(locale) {
  const us = isUS(locale);
  const lengthName = us ? 'ft' : 'm';
  const length = (ft) => Math.round(us ? ft : ft * FT);
  return {
    lengthName,
    length,
    distance: (ft) => `${length(ft)} ${lengthName}`,
    speed: (mph) => (us ? `${Math.round(mph)} mph` : `${Math.round((mph * MPH) / KMH)} km/h`),
  };
}
