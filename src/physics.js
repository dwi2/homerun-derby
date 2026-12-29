import RAPIER from '@dimforge/rapier3d-compat';
import { CONFIG } from './config.js';
import { aeroAccel } from './aero.js';
import { dugouts, standsPoint, wallSegments } from './ballpark.js';
import { polePosition } from './field.js';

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
  const { poleHeight } = CONFIG.fence;
  const add = (desc) => world.createCollider(desc);

  add(RAPIER.ColliderDesc.cuboid(300, 1, 300).setTranslation(0, -1, 0));

  const segments = wallSegments();
  for (const seg of segments) {
    const offset = WALL_THICKNESS / 2;
    add(
      RAPIER.ColliderDesc.cuboid(seg.length / 2 + 0.05, seg.height / 2, WALL_THICKNESS / 2)
        .setTranslation(seg.x + seg.out.x * offset, seg.height / 2, seg.z + seg.out.z * offset)
        .setRotation(turn(seg.yaw)),
    );
  }

  // The stands: one sloping surface, from the front row to the back wall.
  const points = [];
  const triangles = [];
  for (const seg of segments) {
    const first = points.length / 3;
    const corners = [standsPoint(seg.a, 0), standsPoint(seg.b, 0), standsPoint(seg.b, 1), standsPoint(seg.a, 1)];
    for (const p of corners) points.push(p.x, p.y, p.z);
    triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  add(RAPIER.ColliderDesc.trimesh(new Float32Array(points), new Uint32Array(triangles)).setRestitution(0.1));

  // Dugouts count as solid, as if there were a net across the front.
  for (const d of dugouts()) {
    add(
      RAPIER.ColliderDesc.cuboid(d.length / 2, d.height / 2, d.depth / 2)
        .setTranslation(d.x, d.height / 2, d.z)
        .setRotation(turn(d.yaw)),
    );
  }

  for (const side of [-1, 1]) {
    const { x, z } = polePosition(side);
    add(RAPIER.ColliderDesc.cylinder(poleHeight / 2, 0.1).setTranslation(x, poleHeight / 2, z));
  }
}

// Quaternion for a turn about the vertical axis.
function turn(yaw) {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}
