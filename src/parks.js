// The stadiums. Each one is only a description: the rules, the physics and the
// graphics all build from it, so what you see is what the ball hits.
// Metres unless a name says otherwise.
//
// fence: height is the wall's. Distances follow a smooth curve from line to centre.
// foulGround: how far the side walls are from the foul lines, and the backstop
//   from home plate.
// dugout.along: distance from home plate, measured down the foul line.
// stands: banks of seats. on: 'all', 'fair' or 'foul' ground. upTo: how far down
//   the foul lines. gap: from the wall to the first row. empty: share of empty seats.
// battersEye: the plain dark section in centre field that the pitch is seen
//   against. Wall panels whose middle is within halfWidth of centre belong to it.
//   With a top, it is a screen that tall standing `out` behind the wall.
//   Without, it is a cover over the seats.
// batter: what the batter and the team in the right-field dugout wear. Pinstripes,
//   cuffs and a number are optional. trim is for the dugout.
// tour: two camera positions that the stadium picker drifts between.

const POLE = { poleHeight: 12, poleHitRadius: 0.3 };

export const DERBY = {
  id: 'derby',
  name: 'Derby Park',
  localName: '',
  fence: { centreFt: 400, lineFt: 330, height: 3, ...POLE },
  foulGround: { width: 17, backstop: 18, wallHeight: 1.3 },
  dugout: { along: 21, length: 20, depth: 2.8, height: 2.3 },
  stands: [
    {
      on: 'all',
      fair: { gap: 4, startHeight: 3 },
      foul: { gap: 0.8, startHeight: 1.6 },
      depth: 26,
      rise: 13,
      rows: 15,
      empty: 0.12,
      seats: '#3b5286',
      steps: '#5d6880',
    },
  ],
  battersEye: { halfWidth: 16 },
  colors: {
    wall: '#17503a',
    wallTop: '#e8b93a',
    signs: '#ffffff',
    pole: '#ffd23c',
    grass: '#2f7034',
    stripes: '#6db35a',
    dirt: '#94643e',
    shirts: ['#c8453b', '#e8e6dc', '#2f5fae', '#e0b13a', '#3c4a63', '#7d8796', '#d9d3c2', '#9c2f2a'],
  },
  batter: { jersey: '#f2f2ee', trousers: '#e6e6e0', cap: '#1d3b73', shoes: '#1d3b73', trim: '#3f74d6' },
  signs: { at: [-42, -22, 0, 22, 42], width: 4, y: 1.5 },
  tour: {
    from: { pos: [-24, 17, 16], look: [14, 6, -80] },
    to: { pos: [24, 17, 16], look: [-14, 6, -80] },
  },
};

// Xinzhuang Baseball Stadium, New Taipei. The distances are published; the rest
// is judged from photos.
export const XINZHUANG = {
  id: 'xinzhuang',
  name: 'Xinzhuang Stadium',
  localName: '新莊棒球場',
  fence: { centreFt: 400, lineFt: 325, height: 2.4, ...POLE },
  foulGround: { width: 16, backstop: 17, wallHeight: 1.4 },
  dugout: { along: 21, length: 20, depth: 2.8, height: 2.2 },
  stands: [
    {
      on: 'fair',
      fair: { gap: 1, startHeight: 2.7 },
      depth: 9,
      rise: 4,
      rows: 10,
      empty: 0.5,
      seats: '#1f6f63',
      band: { rows: [2, 3], color: '#e0733a' },
      steps: '#7f8a8c',
    },
    {
      on: 'foul',
      upTo: 76,
      foul: { gap: 0.8, startHeight: 1.7 },
      depth: 15,
      rise: 6,
      rows: 15,
      empty: 0.2,
      seats: '#2566a8',
      steps: '#7c8794',
    },
    {
      // The upper deck, hanging over the back of the lower one.
      on: 'foul',
      upTo: 76,
      foul: { gap: 11, startHeight: 10 },
      depth: 11,
      rise: 6,
      rows: 11,
      empty: 0.3,
      seats: '#2a5fb0',
      steps: '#7c8794',
      deck: true,
    },
  ],
  battersEye: { halfWidth: 16, out: 1.5, width: 31, base: 5, top: 13 },
  // White scalloped roof over the upper deck. from and to are distances behind the wall.
  canopy: { upTo: 76, from: 9.5, to: 24, height: 20.5, arch: 2.6, tilt: 1.6, bay: 9 },
  // The big screen, just to the right of the batter's eye.
  screen: { x: 32, z: -127, y: 15.5, width: 26, height: 9.75 },
  colors: {
    wall: '#14234a',
    wallTop: '#e3b233',
    signs: '#ffd13b',
    pole: '#f2b01e',
    grass: '#35803a',
    stripes: '#7cc466',
    dirt: '#a8623c',
    outside: '#1a2a20',
    shirts: ['#2f6fc4', '#f1f3f5', '#1c3f7d', '#e8ebee', '#57a5dd', '#c8453b', '#3c4a63', '#e0b13a'],
  },
  // After the Fubon Guardians' home uniform, without its logos and wordmarks.
  batter: {
    jersey: '#fafbfc',
    trousers: '#f4f5f7',
    cap: '#1f52cf',
    shoes: '#141a2b',
    trim: '#1f52cf',
    pinstripes: '#3f78d6',
    cuffs: '#1f52cf',
    number: { text: '26', color: '#14234a' },
  },
  signs: { at: [-43, -23, 0, 23, 43], width: 3.2, y: 1.15, linesAtPoles: true },
  tour: {
    from: { pos: [24, 13, -22], look: [-40, 9, -26] },
    to: { pos: [10, 15, 8], look: [16, 8, -90] },
  },
};

export const PARKS = [DERBY, XINZHUANG];
