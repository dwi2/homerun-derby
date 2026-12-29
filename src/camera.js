import { Vector3 } from 'three';
import { foulOffset } from './ballpark.js';

const PLATE = { pos: new Vector3(0.25, 1.95, 4.5), look: new Vector3(0, 0.75, -12), fov: 42 };

export function createCameraRig(camera) {
  const look = PLATE.look.clone();
  const wantPos = new Vector3();
  const wantLook = new Vector3();

  function snapHome() {
    camera.position.copy(PLATE.pos);
    look.copy(PLATE.look);
    camera.fov = PLATE.fov;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
  }
  snapHome();

  return {
    snapHome,

    update(session, ballPos, dt, bats) {
      const chasing =
        session?.phase === 'flight' ||
        ((session?.phase === 'result' || session?.phase === 'over') && session.swingInfo?.hit);
      let fov = PLATE.fov;
      let speed = 5;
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
        if (session.phase === 'result' && session.round.last.kind === 'homer') wantLook.y += 12; // see the fireworks
        fov = 48;
        speed = 2.6;
      } else {
        wantPos.copy(PLATE.pos);
        if (bats === 'left') wantPos.x *= -1; // keep the batter from blocking the view
        wantLook.copy(PLATE.look);
      }
      camera.position.lerp(wantPos, 1 - Math.exp(-speed * dt));
      look.lerp(wantLook, 1 - Math.exp(-(chasing ? 9 : 5) * dt));
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-3 * dt));
      camera.lookAt(look);
      camera.updateProjectionMatrix();
    },
  };
}
