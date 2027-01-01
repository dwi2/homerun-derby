import * as RAPIER from '#rapier';
import { CONFIG } from '../config.js';
import { aeroAccel } from './aero.js';
import { bankSegments, bowlWalls, canopyTriangles, domeBall, dugouts, fieldBoxes, roofTriangles, standsPoint, walkwayTriangles, wallSegments } from '../parks/ballpark.js';
import { polePosition } from '../parks/field.js';
import { DERBY } from '../parks/parks.js';

const WALL_THICKNESS = 0.6;
const ZERO = { x: 0, y: 0, z: 0 };

export async function createPhysics(firstPark = DERBY) {
  const { init } = { ...RAPIER };
  await init?.(); // only the copy the tests use has this
  const world = new RAPIER.World({ x: 0, y: -CONFIG.gravity, z: 0 });
  world.timestep = CONFIG.step;
  const events = new RAPIER.EventQueue(true);
  world.createCollider(RAPIER.ColliderDesc.cuboid(300, 1, 300).setTranslation(0, -1, 0));
  let park = firstPark;
  let walls = buildBallpark(world, park);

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
    // Swaps the walls and stands for another park's.
    setPark(next) {
      if (next === park) return;
      for (const collider of walls) world.removeCollider(collider, false);
      park = next;
      walls = buildBallpark(world, park);
    },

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

// Returns everything it adds.
function buildBallpark(world, park) {
  const { poleHeight } = park.fence;
  const added = [];
  const add = (desc) => added.push(world.createCollider(desc));

  const segments = wallSegments(park);
  for (const seg of segments) {
    const offset = WALL_THICKNESS / 2;
    add(
      RAPIER.ColliderDesc.cuboid(seg.length / 2 + 0.05, seg.height / 2, WALL_THICKNESS / 2)
        .setTranslation(seg.x + seg.out.x * offset, seg.height / 2, seg.z + seg.out.z * offset)
        .setRotation(turn(seg.yaw)),
    );
  }

  // Each bank of seats: one sloping surface, from the front row to the back.
  const surface = (points) => {
    const corners = new Uint32Array(points.length / 3).map((_, i) => i);
    add(RAPIER.ColliderDesc.trimesh(new Float32Array(points), corners).setRestitution(0.1));
  };
  for (const bank of park.stands) {
    const points = [];
    for (const { a, b } of bankSegments(park, bank)) {
      const [p, q, r, s] = [standsPoint(bank, a, 0), standsPoint(bank, b, 0), standsPoint(bank, b, 1), standsPoint(bank, a, 1)];
      for (const v of [p, q, r, p, r, s]) points.push(v.x, v.y, v.z);
    }
    surface(points);
  }
  if (park.canopy) surface(canopyTriangles(park));
  if (park.outerWall) surface(walkwayTriangles(park));
  if (park.roof) surface(roofTriangles(park));
  if (park.roof && !park.building) {
    for (const [low, high] of Object.values(bowlWalls(park))) {
      surface(segments.flatMap(({ a, b }) => [low(a), low(b), high(b), low(a), high(b), high(a)].flatMap(({ x, y, z }) => [x, y, z])));
    }
  }
  for (const box of Object.values(fieldBoxes(park)).flat()) {
    add(
      RAPIER.ColliderDesc.cuboid(box.width / 2, box.height / 2, box.depth / 2)
        .setTranslation(box.x, box.y, box.z)
        .setRotation(turn(box.yaw)),
    );
  }

  if (park.dome) {
    const { x, y, z, radius } = domeBall(park);
    add(RAPIER.ColliderDesc.ball(radius).setTranslation(x, y, z));
  }

  // Dugouts count as solid, as if there were a net across the front.
  for (const d of dugouts(park)) {
    add(
      RAPIER.ColliderDesc.cuboid(d.length / 2, d.height / 2, d.depth / 2)
        .setTranslation(d.x, d.height / 2, d.z)
        .setRotation(turn(d.yaw)),
    );
  }

  for (const side of [-1, 1]) {
    const { x, z } = polePosition(park, side);
    add(RAPIER.ColliderDesc.cylinder(poleHeight / 2, 0.1).setTranslation(x, poleHeight / 2, z));
  }
  return added;
}

// Quaternion for a turn about the vertical axis.
function turn(yaw) {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}
