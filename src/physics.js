import RAPIER from '../vendor/rapier/rapier.mjs';
import { CONFIG } from './config.js';
import { aeroAccel } from './aero.js';
import { fenceSegments, polePosition } from './field.js';

const WALL_THICKNESS = 0.6;
const ZERO = { x: 0, y: 0, z: 0 };

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -CONFIG.gravity, z: 0 });
  world.timestep = CONFIG.step;
  const events = new RAPIER.EventQueue(true);
  buildBallpark(world);

  const { mass, radius } = CONFIG.ball;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true));
  world.createCollider(
    RAPIER.ColliderDesc.ball(radius)
      .setMass(mass)
      .setRestitution(CONFIG.bounce.ball)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
    body,
  );

  let spin = ZERO;
  let hasTouched = false;

  function place(pos, vel) {
    body.setEnabled(true);
    body.resetForces(true);
    body.setLinearDamping(0);
    body.setTranslation(pos, true);
    body.setLinvel(vel, true);
    body.setAngvel(ZERO, true);
    hasTouched = false;
  }

  return {
    launch(state) {
      place(state.pos, state.vel);
      spin = state.spin;
    },

    // Parks the ball, for example in the pitcher's hand.
    hold(pos) {
      place(pos, ZERO);
      body.setEnabled(false);
    },

    step() {
      body.resetForces(true);
      if (!hasTouched && body.isEnabled()) {
        const a = aeroAccel(body.linvel(), spin);
        body.addForce({ x: a.x * mass, y: a.y * mass, z: a.z * mass }, true);
      }
      world.step(events);
      events.drainCollisionEvents((_a, _b, started) => {
        if (!started || hasTouched) return;
        hasTouched = true;
        body.setLinearDamping(CONFIG.bounce.rollingDamping);
      });
    },

    ball() {
      const p = body.translation();
      const v = body.linvel();
      return { pos: { x: p.x, y: p.y, z: p.z }, vel: { x: v.x, y: v.y, z: v.z } };
    },

    touched: () => hasTouched,
  };
}

function buildBallpark(world) {
  const { height, poleHeight } = CONFIG.fence;
  const add = (desc) => world.createCollider(desc);

  add(RAPIER.ColliderDesc.cuboid(300, 1, 300).setTranslation(0, -1, 0));

  for (const seg of fenceSegments()) {
    const turn = yawPitch(seg.yaw, 0);
    const offset = WALL_THICKNESS / 2;
    add(
      RAPIER.ColliderDesc.cuboid(seg.length / 2 + 0.05, height / 2, WALL_THICKNESS / 2)
        .setTranslation(seg.x + seg.out.x * offset, height / 2, seg.z + seg.out.z * offset)
        .setRotation(turn),
    );

    const { gap, startHeight, depth, rise } = CONFIG.stands;
    const middle = gap + depth / 2;
    add(
      RAPIER.ColliderDesc.cuboid(seg.length / 2 + 4, 0.25, Math.hypot(depth, rise) / 2)
        .setTranslation(
          seg.x + seg.out.x * middle,
          startHeight + rise / 2,
          seg.z + seg.out.z * middle,
        )
        .setRotation(yawPitch(seg.yaw, Math.atan2(rise, depth)))
        .setRestitution(0.1),
    );
  }

  for (const side of [-1, 1]) {
    const { x, z } = polePosition(side);
    add(RAPIER.ColliderDesc.cylinder(poleHeight / 2, 0.1).setTranslation(x, poleHeight / 2, z));
  }
}

// Quaternion for a turn about y, then a tilt about the turned x axis.
function yawPitch(yaw, pitch) {
  const cy = Math.cos(yaw / 2);
  const sy = Math.sin(yaw / 2);
  const cp = Math.cos(pitch / 2);
  const sp = Math.sin(pitch / 2);
  return { x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp };
}
