import { Vector3 } from 'three';
import { foulOffset } from '../parks/ballpark.js';
import { CONFIG, DEG } from '../config.js';

const { pos, look: lookAt, fov: plateFov } = CONFIG.battingView;
const CHASE_FOV = 48;
// How quickly the camera closes in on where it should be. Higher is faster.
// Coming home fits in CONFIG.timing.cameraReturn.
const CHASE = { pos: 2.6, look: 9, fov: 3 };
const HOME = { pos: 10, look: 10, fov: 6 };
const PLATE = { pos: new Vector3(pos.x, pos.y, pos.z), look: new Vector3(lookAt.x, lookAt.y, lookAt.z) };

// The field of view while batting, in degrees, for a window size in pixels.
export function homeFov(width, height) {
  const { halfWidth, shortHeight, shortFov } = CONFIG.phoneView;
  const base = height < shortHeight && width > height ? shortFov : plateFov;
  const toFit = (2 * Math.atan((halfWidth * height) / width / pos.z)) / DEG;
  return Math.max(base, toFit);
}

// How far across the plate one pixel is.
export function metresPerPixel(width, height) {
  return (2 * pos.z * Math.tan((homeFov(width, height) * DEG) / 2)) / height;
}

const TOUR = { seconds: 26, fov: 50, widest: 72 }; // there and back
const ROOF_VIEW = { pos: [-6, 5, 10], look: [22, 62, -120], fov: 62 };
const KICK = { seconds: 0.3, size: 0.07 }; // metres

export function createCameraRig(camera) {
  const look = PLATE.look.clone();
  const wantPos = new Vector3();
  const wantLook = new Vector3();
  const rest = new Vector3(); // where the camera is, ignoring any kick
  let kickLeft = 0;
  let fovAtHome = plateFov;
  let aspect = 1;

  function snapHome() {
    kickLeft = 0;
    rest.copy(PLATE.pos);
    camera.position.copy(rest);
    look.copy(PLATE.look);
    camera.fov = fovAtHome;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
  }
  snapHome();

  return {
    snapHome,

    resize(width, height) {
      fovAtHome = homeFov(width, height);
      aspect = width / height;
      camera.aspect = aspect;
      camera.fov = fovAtHome;
      camera.updateProjectionMatrix();
    },

    // A jolt when the ball is crushed.
    kick() {
      kickLeft = 1;
    },

    // Drifts over a park, for the stadium picker. time in seconds.
    tour({ from, to }, time) {
      const f = 0.5 - 0.5 * Math.cos((time * 2 * Math.PI) / TOUR.seconds);
      rest.set(...from.pos).lerp(wantPos.set(...to.pos), f);
      look.set(...from.look).lerp(wantLook.set(...to.look), f);
      camera.position.copy(rest);
      // Wider on an upright phone, so there is something to see.
      camera.fov = Math.min(TOUR.widest, Math.max(TOUR.fov, TOUR.fov / Math.sqrt(aspect)));
      camera.lookAt(look);
      camera.updateProjectionMatrix();
    },

    // Looks up over the outfield, to see the roof open.
    watchRoof(dt) {
      const ease = 1 - Math.exp(-1.6 * dt);
      rest.lerp(wantPos.set(...ROOF_VIEW.pos), ease);
      look.lerp(wantLook.set(...ROOF_VIEW.look), ease);
      camera.position.copy(rest);
      camera.fov += (Math.max(ROOF_VIEW.fov, fovAtHome) - camera.fov) * ease;
      camera.lookAt(look);
      camera.updateProjectionMatrix();
    },

    update(session, ballPos, dt, bats) {
      const chasing =
        session?.phase === 'flight' ||
        ((session?.phase === 'result' || session?.phase === 'over') && session.swingInfo?.hit);
      let fov = fovAtHome;
      const speed = chasing ? CHASE : HOME;
      if (chasing) {
        // Ride out behind the ball, staying high enough to see it land.
        wantPos.set(ballPos.x * 0.55, 3 + ballPos.y * 0.55, 4 + ballPos.z * 0.55);
        // Stay out of the seats when following a foul ball.
        const over = foulOffset(wantPos) - 11;
        if (over > 0) {
          wantPos.x -= Math.sign(wantPos.x) * over * Math.SQRT1_2;
          wantPos.z -= over * Math.SQRT1_2;
        }
        wantLook.set(ballPos.x, ballPos.y, ballPos.z);
        if (session.phase === 'result' && session.result.kind === 'homer') wantLook.y += 12; // see the fireworks
        fov = Math.max(CHASE_FOV, fovAtHome);
      } else {
        wantPos.copy(PLATE.pos);
        if (bats === 'left') wantPos.x *= -1; // keep the batter from blocking the view
        wantLook.copy(PLATE.look);
      }
      rest.lerp(wantPos, 1 - Math.exp(-speed.pos * dt));
      camera.position.copy(rest);
      if (kickLeft > 0) {
        const push = KICK.size * kickLeft ** 2;
        const phase = (1 - kickLeft) * 16;
        camera.position.x += push * Math.sin(phase);
        camera.position.y += push * Math.cos(phase);
        kickLeft -= dt / KICK.seconds;
      }
      look.lerp(wantLook, 1 - Math.exp(-speed.look * dt));
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-speed.fov * dt));
      camera.lookAt(look);
      camera.updateProjectionMatrix();
    },
  };
}
