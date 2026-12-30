// Every number worth tinkering with lives here.
// Metres, seconds and radians unless a name says otherwise.

export const MPH = 0.44704;
export const FT = 0.3048;
export const DEG = Math.PI / 180;
export const RPM = (2 * Math.PI) / 60;

export const CONFIG = {
  outsPerRound: 10,
  step: 1 / 240,
  gravity: 9.81,
  // The camera while batting, for a right-hander. Lower makes breaking balls
  // stand out more, but flattens every pitch. fov is in degrees.
  battingView: { pos: { x: 0.25, y: 1.15, z: 4.5 }, look: { x: 0, y: 0.95, z: -12 }, fov: 42 },
  // Fitting the batting view to phones. halfWidth: metres either side of the
  // camera, at the plate, that an upright phone must show. Windows shorter than
  // shortHeight pixels are phones on their side, and use shortFov.
  phoneView: { halfWidth: 1.5, shortHeight: 480, shortFov: 36 },
  // sensitivity: how far the bat moves for a finger. 1 is exactly as far.
  // margin: metres outside the strike zone the bat can be dragged.
  touch: { sensitivity: 1, margin: 0.3 },
  // Seconds.
  timing: {
    maxFrame: 0.1,
    windup: 1.6,
    cameraReturn: 1.2, // added before the windup after a hit, while the camera comes back
    swing: 0.15, // click to contact
    afterPlate: 0.4,
    maxFlight: 12,
    result: { homer: 4, inPlay: 2.5, foul: 2.5, miss: 1.6, take: 1 },
    missReview: 2.6, // Aim mode: longer, to compare the bat with the ball
  },

  ball: { mass: 0.145, radius: 0.0366 },
  // Lower cd = longer homers.
  air: { density: 1.2, cd: 0.39 },

  fence: { centreFt: 400, lineFt: 330, height: 3, poleHeight: 12, poleHitRadius: 0.3 },
  // Foul territory: how far the side walls are from the foul lines, and the
  // backstop from home plate.
  foulGround: { width: 17, backstop: 18, wallHeight: 1.3 },
  // along: distance from home plate, measured down the foul line.
  dugout: { along: 21, length: 20, depth: 2.8, height: 2.3 },
  // gap: from the wall to the first row.
  stands: {
    fair: { gap: 4, startHeight: 3 },
    foul: { gap: 0.8, startHeight: 1.6 },
    depth: 26,
    rise: 13,
    rows: 15,
  },
  // The plain dark section in centre field that the pitch is seen against.
  // Wall panels whose middle is within halfWidth of centre belong to it.
  battersEye: { halfWidth: 16 },
  bounce: { ball: 0.5, rollingDamping: 0.6 },
  zone: { halfWidth: 0.216, bottom: 0.5, top: 1.05 },

  // window: seconds early or late before you miss. Also stretches the sweet spot in time.
  // pitchSpeed: multiplies every pitch's speed.
  // scatter: how much luck there is in Timing mode's bat height. 0 is none.
  // breaking: share of curves and sliders in Aim mode. The rest are fastballs.
  difficulty: {
    easy: { window: 0.14, pitchSpeed: 0.85, scatter: 0.6, breaking: 0.1 },
    normal: { window: 0.105, pitchSpeed: 0.92, scatter: 0.85, breaking: 0.3 },
    hard: { window: 0.09, pitchSpeed: 1, scatter: 1, breaking: 2 / 3 },
  },

  bat: {
    length: 0.86, // 34 inches
    sweetSpotFromEnd: 0.14, // 5.5 inches
    // How far the barrel drops for a pitch at the bottom of the zone.
    lowInsideDeg: 20,
    lowAwayDeg: 35,
  },

  contact: {
    maxExitMph: 112,
    reachY: 0.0696, // ball radius + bat radius
    reachEnd: 0.18, // sweet spot to the end of the bat, plus the ball
    reachHands: 0.25, // sweet spot back toward the hands
    timingPenalty: 0.5, // exit velocity lost at the edge of the window
    barrelPenalty: 0.5, // exit velocity lost at the end of the barrel
    baseLaunchDeg: 8,
    launchPerNormal: 0.75,
    maxSprayDeg: 60,
    spin: { base: 600, perMetre: 55000, min: -2000, max: 3200 },
  },
  // A hit this good might well go out, so it earns the burst and the comet.
  // Balls that fall short get them too; only the fence settles it.
  crushed: {
    minExitMph: 98,
    launchDeg: [20, 42],
    maxSprayDeg: 45,
    // Seconds.
    freeze: 0.08, // the game stops with the bat on the ball
    burst: 0.5,
    fade: 0.5, // the comet going out when the ball stays in
  },
  // Timing mode picks the bat height for you, less accurately when mistimed.
  autoAim: { dy: 0.03, dySd: 0.006, dySdMistimed: 0.0225, dxSd: 0.034 },
  // Aim mode: your aiming error is multiplied by this. Lower is more forgiving.
  aimForgiveness: 0.35,

  // Where a right-hander lets go of the ball. A left-hander is mirrored.
  release: { x: -0.5, y: 1.8, z: -16.8 },
  pitches: {
    timing: { speedMph: [60, 70], breaking: [], outside: 0 },
    aim: { speedMph: [68, 82], breaking: ['curve', 'slider'], outside: 0.1 },
  },
  // Spin in rpm around each axis, for a ball travelling toward the plate
  // from a right-hander. y and z flip for a left-hander.
  pitchSpin: {
    fastball: { x: -1500, y: 0, z: 0 },
    curve: { x: 2200, y: 0, z: 0 },
    slider: { x: 0, y: 2000, z: 0 },
  },
};
