import { CONFIG, FT } from '../config.js';

const MAX_FLIGHT_TIME = 15;

// Drag plus spin lift. Gravity is not included, because Rapier adds its own.
export function aeroAccel(vel, spin) {
  const speed = Math.hypot(vel.x, vel.y, vel.z);
  if (speed < 1e-6) return { x: 0, y: 0, z: 0 };

  const { mass, radius } = CONFIG.ball;
  const area = Math.PI * radius * radius;
  const k = (0.5 * CONFIG.air.density * area) / mass;
  const drag = -k * CONFIG.air.cd * speed;
  const accel = { x: drag * vel.x, y: drag * vel.y, z: drag * vel.z };

  // Lift acts along spin x velocity.
  const cx = spin.y * vel.z - spin.z * vel.y;
  const cy = spin.z * vel.x - spin.x * vel.z;
  const cz = spin.x * vel.y - spin.y * vel.x;
  const cross = Math.hypot(cx, cy, cz);
  if (cross > 1e-6) {
    const spinFactor = (Math.hypot(spin.x, spin.y, spin.z) * radius) / speed;
    const cl = 1 / (2.32 + 0.4 / spinFactor);
    const lift = (k * cl * speed * speed) / cross;
    accel.x += lift * cx;
    accel.y += lift * cy;
    accel.z += lift * cz;
  }
  return accel;
}

export function stepFlight({ pos, vel, spin }, dt) {
  const a = aeroAccel(vel, spin);
  const v = {
    x: vel.x + a.x * dt,
    y: vel.y + (a.y - CONFIG.gravity) * dt,
    z: vel.z + a.z * dt,
  };
  return {
    pos: { x: pos.x + v.x * dt, y: pos.y + v.y * dt, z: pos.z + v.z * dt },
    vel: v,
    spin,
  };
}

// Flies the ball down to field level, ignoring walls and stands.
export function simulateFlight(state) {
  let current = state;
  let time = 0;
  while (time < MAX_FLIGHT_TIME) {
    current = stepFlight(current, CONFIG.step);
    time += CONFIG.step;
    if (current.pos.y <= CONFIG.ball.radius && current.vel.y < 0) break;
  }
  const { pos } = current;
  return { pos, time, distanceFt: Math.hypot(pos.x, pos.z) / FT };
}
