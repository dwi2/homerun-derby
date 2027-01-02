// Every number worth tinkering with lives here, except the stadiums' (see parks/parks.js)
// and each game's own (see its config.js).
// Metres, seconds and radians unless a name says otherwise.

export const MPH = 0.44704;
export const FT = 0.3048;
export const DEG = Math.PI / 180;
export const RPM = (2 * Math.PI) / 60;

export const CONFIG = {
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
  // tap: a touch no longer (seconds) and no further (pixels) than this isn't a drag.
  touch: { sensitivity: 1, tap: { seconds: 0.25, pixels: 10 } },
  // Seconds.
  timing: {
    maxFrame: 0.1,
    windup: 1.6,
    cameraReturn: 0.6, // added before the windup after a hit, while the camera comes back
    swing: 0.15, // click to contact
    afterPlate: 0.4,
    maxFlight: 12,
    result: { homer: 4, inPlay: 1.5, foul: 1.5, miss: 1.6, take: 1, check: 1 },
    roofOpening: 7.5, // a domed park's roof, after a new best
    missReview: 2.6, // Aim mode: longer, to compare the bat with the ball
  },

  // Holding up a swing, in seconds after it starts. Before halfway it's free.
  // From then until commit it's a miss. After that it's a full swing.
  checkSwing: { halfway: 0.1, commit: 0.125 },
  // Seconds until the bat is back on the shoulder and the batter can swing again,
  // from where a swing was held up, or from where a full one meets the ball.
  recovery: { heldUp: 0.6, full: 0.8 },

  ball: { mass: 0.145, radius: 0.0366 },
  // Lower cd = longer homers.
  air: { density: 1.2, cd: 0.39 },

  bounce: { ball: 0.5, rollingDamping: 0.6 },
  zone: { halfWidth: 0.216, bottom: 0.5, top: 1.05 },

  // window: seconds early or late before you miss. Also stretches the sweet spot in time.
  // pitchSpeed: multiplies the speeds in pitches, below.
  // speedMph: speeds for each type of pitch instead, the same in both modes.
  // scatter: how much luck there is in Timing mode's bat height. 0 is none.
  // breaking: share of curves, sliders and changeups in each mode. The rest are fastballs.
  difficulty: {
    easy: { window: 0.14, pitchSpeed: 0.85, scatter: 0.6, breaking: { timing: 0, aim: 0.1 } },
    normal: { window: 0.105, pitchSpeed: 0.92, scatter: 0.85, breaking: { timing: 0, aim: 0.2 } },
    hard: {
      window: 0.09, scatter: 1, breaking: { timing: 0.45, aim: 0.3 },
      speedMph: { fastball: [83, 87], twoSeam: [79, 83], curve: [70, 74], slider: [76, 80], changeup: [73, 77] },
    },
    professional: {
      window: 0.08, scatter: 1, breaking: { timing: 0.55, aim: 0.4 },
      speedMph: { fastball: [93, 97], twoSeam: [87, 91], curve: [78, 82], slider: [85, 88], changeup: [83, 87] },
    },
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
  // Aim mode: metres outside the strike zone the sweet spot can go. Sideways is as
  // far as the widest pitch (pitches.aim.outside); much more and the arms can't reach.
  aimMargin: { sideways: 0.1, upDown: 0.2 },

  // Where a right-hander lets go of the ball. A left-hander is mirrored.
  release: { x: -0.5, y: 1.8, z: -16.8 },
  catcherZ: 1.2, // how far behind the plate the unseen catcher's glove is
  // The unseen catcher's throw back after a pitch that isn't hit.
  // from: out of sight, below the camera. to: a right-hander's glove, mirrored
  // for a left-hander. seconds: has to fit in timing.result.take and check.
  returnThrow: { from: { x: 0, y: 0.1, z: 3.3 }, to: { x: 0.05, y: 1.5, z: -18.02 }, seconds: 0.9 },
  pitches: {
    timing: { speedMph: [60, 70], outside: 0 },
    aim: { speedMph: [68, 82], outside: 0.1 },
  },
  // Share of fastballs that are two-seamers, except where every pitch is a plain fastball.
  twoSeamShare: 1 / 3,
  // Speeds next to a fastball's, on levels without their own speedMph. Others are as fast.
  speedShare: { twoSeam: 0.94, changeup: 0.88 },
  // Spin in rpm around each axis, for a ball travelling toward the plate
  // from a right-hander. y and z flip for a left-hander.
  pitchSpin: {
    fastball: { x: -1500, y: 0, z: 0 },
    twoSeam: { x: -950, y: -1250, z: 0 },
    curve: { x: 2200, y: 0, z: 0 },
    slider: { x: 0, y: 2000, z: 0 },
    changeup: { x: -700, y: -1000, z: 0 },
  },
  // How the ball's seams are drawn. None of it changes where a pitch goes.
  // width: of the seam, in ball radiuses. About twice a real one, to show up.
  // slow: share of the real spin that is drawn. At full speed it's only a flicker.
  // spin: for pitches that look different from pitchSpin, in the same units.
  seams: { width: 0.24, slow: 0.1, spin: { slider: { x: 0, y: 1000, z: 2200 } } },
};
