// Every number worth tinkering with lives here.
// Metres, seconds and radians unless a name says otherwise.

export const MPH = 0.44704;
export const FT = 0.3048;
export const DEG = Math.PI / 180;
export const RPM = (2 * Math.PI) / 60;

export const CONFIG = {
  step: 1 / 240,
  gravity: 9.81,
  ball: { mass: 0.145, radius: 0.0366 },
  // Lower cd = longer homers.
  air: { density: 1.2, cd: 0.39 },
};
