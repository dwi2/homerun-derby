import { FT } from '../config.js';

// The stadiums. Each one is only a description: the rules, the physics and the
// graphics all build from it, so what you see is what the ball hits.
// Metres unless a name says otherwise.
//
// fence: height is the wall's. Distances follow a smooth curve from line to centre.
//   gaps: a nearer fence between centre and the lines, starting fromDeg either side
//   of centre. The seats stay behind where the wall would have been.
//   corners: instead of the curve, [degrees from centre, metres] where straight walls meet.
//   padding: the height of the solid part, with a net above it.
// foulGround: how far the side walls are from the foul lines, and the backstop
//   from home plate.
// dugout.along: distance from home plate, measured down the foul line.
// stands: banks of seats. on: 'all', 'fair' or 'foul' ground,
//   or the 'terrace' behind the gaps. upTo: how far down
//   the foul lines. fromCentre: for 'fair', the degrees either side of centre it
//   runs between. gap: from the wall to the first row. empty: share of empty seats.
// battersEye: the plain dark section in centre field that the pitch is seen
//   against. Wall panels whose middle is within halfWidth of centre belong to it.
//   With a top, it is a screen that tall standing `out` behind the wall.
//   Without, it is a cover over the seats.
// outerWall: what closes the outfield off: its distance behind the fence, and its height,
//   which is also the height of the walkway behind the seats.
// canopy: the roof over the upper deck. from and to are distances behind the wall.
//   arch: how far each scallop rises, or 0 for a plain roof. color: its cloth or steel.
// seats: one colour, or a list that the blocks take in turn. far: another colour
//   from some way down the lines.
// batter: what the batter and the team in the right-field dugout wear. Pinstripes,
//   cuffs, piping (down the trousers) and a number are optional. trim is for the dugout.
// away: what the same club wears as the visitors, at the other stadiums.
// roof: a closed one. z: its middle. rim and top: heights at the edge and the middle.
//   Or a gable running out to centre field: ridge: its x. leftDeg and rightDeg: the slopes.
//   Beyond z = split it is `lift` higher, and slides back over the rest.
// building: the upright walls under a gable. The front one is glass.
// tower: a block of rooms beyond the outfield.
// unlock: hidden until one round has this many homers, by mode and difficulty.
// turf: artificial, with dirt only round the bases.
// fireworks: where they go off, if not behind the outfield.
// name is in English, names in the other languages, and localName as the park itself writes it.
// tour: two camera positions that the stadium picker drifts between.

const POLE = { poleHeight: 12, poleHitRadius: 0.3 };

export const DERBY = {
  id: 'derby',
  name: 'Derby Park',
  names: { ja: 'ダービーパーク', 'zh-TW': '大賽球場' },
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
  names: { ja: '新荘野球場', 'zh-TW': '新莊棒球場' },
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
  battersEye: { halfWidth: 16, out: 1.5, width: 31, base: 5, top: 13, color: '#0b1713', baseColor: '#12352b' },
  // White scalloped roof over the upper deck.
  canopy: { upTo: 76, from: 9.5, to: 24, height: 20.5, arch: 2.6, tilt: 1.6, bay: 9, glow: '#7d858c' },
  // The big screen, just to the right of the batter's eye.
  screen: { x: 32, z: -127, y: 15.5, width: 26, height: 9.75, name: 'XINZHUANG' },
  // Directions from home plate, in degrees.
  masts: [-115, -72, -30, 30, 72, 115],
  flags: { at: [21.5, 24.1, 26.7, 29.3, 31.9, 34.5, 37.1, 39.7], color: '#3f78cf', glow: '#16305c' },
  colors: {
    wall: '#14234a',
    wallTop: '#e3b233',
    signs: '#ffd13b',
    pole: '#f2b01e',
    grass: '#35803a',
    stripes: '#7cc466',
    dirt: '#a8623c',
    outside: '#1a2a20',
    ribbon: '#3d8bea',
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
  // After the Fubon Guardians' blue road jersey.
  away: {
    jersey: '#1f52cf', trousers: '#f4f5f7', cap: '#1f52cf', shoes: '#141a2b', trim: '#1f52cf',
    cuffs: '#f4f5f7', number: { text: '18', color: '#ffffff', outline: '#14234a' },
  },
  signs: { at: [-43, -23, 0, 23, 43], width: 3.2, y: 1.15, linesAtPoles: true },
  tour: {
    from: { pos: [24, 13, -22], look: [-40, 9, -26] },
    to: { pos: [10, 15, 8], look: [16, 8, -90] },
  },
};

// Taichung Intercontinental Baseball Stadium. The distances are published, the
// plaza and the dome stand where the map has them, and the rest is judged from photos.
export const TAICHUNG = {
  id: 'taichung',
  name: 'Taichung Stadium',
  names: { ja: '台中洲際野球場', 'zh-TW': '臺中洲際棒球場' },
  localName: '臺中洲際棒球場',
  fence: { centreFt: 400, lineFt: 325, height: 2.5, ...POLE },
  foulGround: { width: 17, backstop: 18, wallHeight: 1.4 },
  dugout: { along: 21, length: 20, depth: 2.8, height: 2.2 },
  stands: [
    {
      on: 'fair',
      fair: { gap: 1.5, startHeight: 3.6 },
      depth: 11,
      rise: 4,
      rows: 11,
      empty: 0.35,
      seats: ['#2b62b8', '#a83a3c', '#2f7d55'],
      steps: '#717b88',
    },
    {
      on: 'foul',
      upTo: 91,
      foul: { gap: 0.8, startHeight: 1.7 },
      depth: 15,
      rise: 6,
      rows: 15,
      empty: 0.22,
      seats: '#2352b4',
      far: { from: 54, seats: '#2f7d55' },
      band: { rows: [7], color: '#e6ac2c' },
      steps: '#6d7684',
    },
    {
      on: 'foul',
      upTo: 56,
      foul: { gap: 11, startHeight: 10 },
      depth: 11,
      rise: 6,
      rows: 11,
      empty: 0.3,
      seats: '#2a5cc0',
      band: { rows: [0], color: '#e6ac2c' },
      steps: '#6d7684',
      deck: true,
    },
  ],
  battersEye: { halfWidth: 16, out: 1.5, width: 32, base: 4, top: 13, color: '#0c1322', baseColor: '#141f3d' },
  canopy: { upTo: 56, from: 8.5, to: 24, height: 21, arch: 2.4, tilt: 3, bay: 10, glow: '#8a7f70', lamps: true },
  screen: { x: -54, z: -120, y: 16.5, width: 28, height: 10.5, name: 'TAICHUNG' },
  masts: [-35, -14, 14, 35],
  flags: { at: [-13, -11.6, -10.2, -8.8, 8.8, 10.2, 11.6, 13], color: '#f0b429', glow: '#5c4210' },
  // The red arches over the stands: the feet on the right-hand side, how high they
  // go, and how far along them the beam behind home joins.
  arch: { back: { x: 31, z: 56 }, front: { x: 96, z: -40 }, height: 46, beamAt: 0.14 },
  // The hall shaped like a baseball, behind the first-base side.
  dome: { x: 107, z: 31, width: 70, height: 28 },
  // The shopping plaza that curves round right field. fronts: [degrees, metres from home].
  plaza: {
    fronts: [[-8, 180], [-2, 180], [7, 178], [17, 173], [26, 167], [37, 154], [49, 142], [58, 132], [65, 123]],
    height: 32,
    depth: 25,
  },
  // The raised road past left field.
  road: { x: -152, z: -87, yaw: Math.PI / 3, length: 520, height: 9 },
  colors: {
    wall: '#141c3a',
    wallTop: '#e8b62c',
    signs: '#ffd13b',
    pole: '#f2b01e',
    grass: '#35803a',
    stripes: '#7cc466',
    dirt: '#a9603a',
    outside: '#1a2a20',
    ribbon: '#2ea7a0',
    shirts: ['#f2b632', '#f5c445', '#e9a71f', '#f2b632', '#1d2a52', '#f1f3f5', '#3c4a63', '#f7cf5a'],
  },
  // After the CTBC Brothers' home uniform, without its logos and wordmarks.
  batter: {
    jersey: '#f6b01c',
    trousers: '#f6b01c',
    cap: '#18244a',
    shoes: '#141a2b',
    trim: '#e8b62c',
    cuffs: '#18244a',
    piping: '#18244a',
    number: { text: '10', color: '#18244a' },
  },
  // After the CTBC Brothers' navy road jersey.
  away: {
    jersey: '#1c264a', trousers: '#f1f1ec', cap: '#18244a', shoes: '#141a2b', trim: '#e8b62c',
    cuffs: '#f6b01c', piping: '#f6b01c', number: { text: '17', color: '#f6b01c', outline: '#141a2b' },
  },
  signs: { at: [-43, -23, 0, 23, 43], width: 3.2, y: 1.2, linesAtPoles: true },
  tour: {
    from: { pos: [14, 15, -88], look: [-6, 19, 10] },
    to: { pos: [8, 18, 12], look: [-2, 9, -90] },
  },
};

// Asia-Pacific Stadium, Tainan. The distances to the lines and centre are published;
// the rest is judged from photos.
export const TAINAN = {
  id: 'tainan',
  name: 'Asia-Pacific Stadium',
  names: { ja: '台南アジア太平洋野球場', 'zh-TW': '亞太棒球場' },
  localName: '亞太棒球場',
  fence: { centreFt: 400, lineFt: 330, height: 2.5, ...POLE },
  foulGround: { width: 17, backstop: 18, wallHeight: 1.4 },
  dugout: { along: 21, length: 20, depth: 2.8, height: 2.2 },
  stands: [
    {
      on: 'fair',
      fair: { gap: 1.5, startHeight: 3.4 },
      depth: 12,
      rise: 5,
      rows: 12,
      empty: 0.42,
      seats: '#1c8a5a',
      steps: '#7d868a',
    },
    {
      on: 'foul',
      upTo: 92,
      foul: { gap: 0.8, startHeight: 1.7 },
      depth: 17,
      rise: 6.5,
      rows: 17,
      empty: 0.35,
      seats: '#7b8388',
      far: { from: 5, seats: '#1c8a5a' },
      steps: '#8b9396',
    },
    {
      on: 'foul',
      upTo: 77,
      foul: { gap: 12, startHeight: 10.5 },
      depth: 14,
      rise: 8,
      rows: 14,
      empty: 0.42,
      seats: '#7b8388',
      far: { from: 5, seats: '#1f9360' },
      steps: '#8b9396',
      deck: true,
    },
  ],
  battersEye: { halfWidth: 16, out: 1.5, width: 32, base: 4, top: 13, color: '#0b1713', baseColor: '#12352b' },
  // One smooth steel roof, highest at the front.
  canopy: { upTo: 77, from: 9, to: 30, height: 24, arch: 0, tilt: 3, bay: 9, color: '#5c656c', glow: '#22272b', lamps: true },
  screen: { x: -35, z: -139, y: 17, width: 30, height: 10, name: 'TAINAN' },
  masts: [-25, 25],
  flags: { at: [15, 16.5, 18], color: '#f07a22', glow: '#5a2708' },
  outerWall: { out: 18, height: 8.4 },
  colors: {
    wall: '#123f31',
    wallTop: '#e8b62c',
    signs: '#ffffff',
    pole: '#f5cf1e',
    grass: '#35803a',
    stripes: '#7cc466',
    dirt: '#a9552f',
    outside: '#2a3033',
    ribbon: '#f07a22',
    shirts: ['#f07a22', '#f28c3a', '#e56a18', '#f1f3f5', '#1b1b1e', '#f07a22', '#3c4a63', '#f1f3f5'],
  },
  // After the Uni-Lions' 2026 home uniform, without its logos and wordmarks.
  batter: {
    jersey: '#fafbfc',
    trousers: '#f5f6f7',
    cap: '#17181b',
    shoes: '#17181b',
    trim: '#f07a22',
    cuffs: '#17181b',
    piping: '#f07a22',
    number: { text: '24', color: '#17181b', outline: '#f07a22' },
  },
  // After the Uni-Lions' orange 2026 road jersey.
  away: {
    jersey: '#f07a22', trousers: '#f5f6f7', cap: '#17181b', shoes: '#17181b', trim: '#f07a22',
    cuffs: '#17181b', piping: '#f07a22', number: { text: '32', color: '#ffffff', outline: '#17181b' },
  },
  signs: { at: [-43, -23, 0, 23, 43], width: 3.2, y: 1.2, linesAtPoles: true },
  tour: {
    from: { pos: [-20, 15, -86], look: [4, 16, 10] },
    to: { pos: [-10, 19, 12], look: [-8, 10, -90] },
  },
};

// Mizuho PayPay Dome Fukuoka. The distances and the heights of the fence and roof
// are published; the rest is judged from photos.
export const PAYPAY_DOME = {
  id: 'paypay-dome',
  name: 'Mizuho PayPay Dome',
  names: { ja: 'みずほPayPayドーム', 'zh-TW': '瑞穗PayPay巨蛋' },
  localName: 'みずほPayPayドーム福岡',
  language: 'ja',
  fence: { centreFt: 122 / FT, lineFt: 100 / FT, gaps: { ft: 110 / FT, fromDeg: 7.5 }, height: 4.2, padding: 2.7, ...POLE },
  foulGround: { width: 16, backstop: 17, wallHeight: 1.6 },
  dugout: { along: 21, length: 20, depth: 2.8, height: 2.2 },
  stands: [
    {
      on: 'all',
      fair: { gap: 0.8, startHeight: 5.84 },
      foul: { gap: 0.8, startHeight: 1.8, rise: 14.04 },
      depth: 26,
      rise: 10,
      rows: 19,
      empty: 0.2,
      seats: '#2b3354',
      far: { from: 22, seats: '#1c8a4d' },
      steps: '#5f6a68',
      front: '#0f2f25',
    },
    {
      // The Home Run Terrace.
      on: 'terrace',
      fair: { gap: 0.9, startHeight: 1.9 },
      depth: 2.4,
      rise: 0.8,
      rows: 2,
      empty: 0.25,
      seats: '#8a6a45',
      steps: '#6b7072',
    },
  ],
  battersEye: { halfWidth: 16 },
  roof: { z: -55, radius: 110, rim: 30, top: 68 },
  turf: true,
  fireworks: { distance: 100, low: 28, high: 38 },
  colors: {
    wall: '#12382b',
    wallTop: '#e59a2b',
    signs: '#ffffff',
    pole: '#f39a1f',
    grass: '#7fa336',
    dirt: '#b4532f',
    outside: '#2a3330',
    shirts: ['#f4f4f0', '#f7d321', '#1c1d20', '#f4f4f0', '#f7d321', '#e8e6dc', '#3c4a63', '#8b929c'],
  },
  // After the SoftBank Hawks' home uniform, without its logos and wordmarks.
  batter: {
    jersey: '#fafaf7',
    trousers: '#f6f6f2',
    cap: '#17181b',
    shoes: '#17181b',
    trim: '#f5c800',
    cuffs: '#f5c800',
    piping: '#17181b',
    number: { text: '24', color: '#17181b' },
  },
  // After the SoftBank Hawks' black road jersey.
  away: {
    jersey: '#34363c', trousers: '#f6f6f2', cap: '#17181b', shoes: '#17181b', trim: '#f5c800',
    cuffs: '#f6f6f2', piping: '#8d9196', number: { text: '41', color: '#ffffff', outline: '#8d9196' },
  },
  signs: { at: [-43, -22.5, 0, 22.5, 43], width: 3.2, y: 1.3, linesAtPoles: true },
  tour: {
    from: { pos: [-34, 21, 8], look: [16, 21, -110] },
    to: { pos: [34, 21, 8], look: [-16, 21, -110] },
  },
};

// ES CON Field Hokkaido. The distances to the lines, centre and backstop, the
// fence, the roof's height and slopes, and the size of the screens are published;
// the rest is judged from photos.
export const ES_CON = {
  id: 'es-con',
  name: 'ES CON Field',
  names: { ja: 'エスコンフィールド', 'zh-TW': 'ES CON Field 北海道' },
  localName: 'エスコンフィールドHOKKAIDO',
  language: 'ja',
  unlock: {
    timing: { normal: 6, hard: 4, professional: 2 },
    aim: { normal: 3, hard: 2, professional: 1 },
  },
  fence: { corners: [[-45, 97], [-22.5, 115], [0, 121], [22.5, 115], [45, 99]], height: 2.8, ...POLE },
  foulGround: { width: 15.5, backstop: 15, wallHeight: 1.3 },
  dugout: { along: 21, length: 20, depth: 2.8, height: 2.2 },
  stands: [
    {
      on: 'fair',
      fromCentre: [0, 28],
      fair: { gap: 1, startHeight: 3.2 },
      depth: 11,
      rise: 4.5,
      rows: 11,
      empty: 0.2,
      seats: '#26423f',
      steps: '#565c5c',
      front: '#131516',
    },
    {
      // Above the bullpens, which are just behind the fence by the poles.
      on: 'fair',
      fromCentre: [28, 45],
      fair: { gap: 8, startHeight: 5 },
      depth: 9,
      rise: 4,
      rows: 9,
      empty: 0.2,
      seats: '#26423f',
      steps: '#565c5c',
      front: '#131516',
    },
    {
      on: 'foul',
      upTo: 91,
      foul: { gap: 0.8, startHeight: 1.6 },
      depth: 15,
      rise: 5,
      rows: 15,
      empty: 0.15,
      seats: '#2a4a47',
      steps: '#626969',
      front: '#131516',
    },
    {
      on: 'foul',
      upTo: 91,
      foul: { gap: 10, startHeight: 9.5 },
      depth: 10,
      rise: 5,
      rows: 10,
      empty: 0.2,
      seats: '#2a4a47',
      steps: '#626969',
      deck: true,
    },
    {
      on: 'foul',
      upTo: 56,
      foul: { gap: 15, startHeight: 17 },
      depth: 12,
      rise: 7.5,
      rows: 12,
      empty: 0.25,
      seats: '#2a4a47',
      steps: '#626969',
      deck: true,
    },
  ],
  battersEye: { halfWidth: 16, out: 1.5, width: 32, top: 13 },
  building: { left: -93, right: 93, front: -150, back: 50 },
  roof: { top: 70, ridge: -8, leftDeg: 20, rightDeg: 17, split: -50, lift: 3.5 },
  // TOWER 11, behind the seats in left field.
  tower: { x: -70, z: -116, width: 30, depth: 11, height: 27 },
  // The long screens over the first- and third-base sides.
  wings: { x: 87, z: -49, width: 86, height: 16, y: 30 },
  fireworks: { distance: 100, low: 28, high: 38 },
  colors: {
    wall: '#17191b',
    wallTop: '#4db3de',
    signs: '#ffffff',
    pole: '#5cc0ea',
    grass: '#35803a',
    stripes: '#7cc466',
    dirt: '#a65f40',
    outside: '#1d2021',
    shirts: ['#f4f5f5', '#f4f5f5', '#dfe6ea', '#2b7fc0', '#1d5b94', '#17191b', '#8b929c', '#5cc0ea'],
  },
  // After the Fighters' home uniform, without its logos and wordmarks.
  batter: {
    jersey: '#fafbfc',
    trousers: '#f5f6f7',
    cap: '#14589a',
    shoes: '#17191b',
    trim: '#4db3de',
    cuffs: '#14589a',
    piping: '#14589a',
    number: { text: '11', color: '#14589a' },
  },
  // After the Fighters' 2027 road uniform: black with blue trim, and grey trousers.
  away: {
    jersey: '#30343d', trousers: '#cfd5dc', cap: '#17191b', shoes: '#17191b', trim: '#4f8fe0',
    cuffs: '#4f8fe0', number: { text: '21', color: '#e4f1fb', outline: '#2f6fc4' },
  },
  signs: { at: [-43, -22.5, 0, 22.5, 43], width: 3.2, y: 1.3, linesAtPoles: true },
  tour: {
    from: { pos: [-21, 14, 4], look: [14, 25, -110] },
    to: { pos: [21, 14, 4], look: [-30, 25, -110] },
  },
};

export const PARKS = [DERBY, XINZHUANG, TAICHUNG, TAINAN, PAYPAY_DOME, ES_CON];
