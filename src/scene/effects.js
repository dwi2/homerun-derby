import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { fenceDistance } from '../parks/field.js';
import { glowTexture } from './textures.js';

const TRAIL_POINTS = 60;
const SPARKS = 160;
const HIT_SPARKS = 110;
const COMET = { points: 520, spacing: 1 / 480, width: 26, head: 85 }; // seconds apart, pixels wide
const COLORS = ['#ffc93c', '#ff6b57', '#7fc4ff', '#ffffff'];

export function createEffects(scene) {
  const trail = createTrail(scene);
  const fireworks = createFireworks(scene);
  const burst = createBurst(scene);
  const comet = createComet(scene);
  return {
    // Call with the ball's position while it flies, or null to clear everything
    // left from the last hit.
    trail(pos) {
      if (!pos) {
        burst.clear();
        comet.clear();
      }
      trail(comet.lit ? null : pos);
    },
    // A crushed hit: sparks off the bat, and the ball catches fire.
    crush(pos, { flash }) {
      burst.launch(pos, flash);
      comet.light(pos);
    },
    fade: comet.fade,
    celebrate: fireworks.launch,
    update(dt, ballPos) {
      fireworks.update(dt);
      burst.update(dt);
      comet.update(dt, ballPos);
    },
  };
}

const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };

function createBurst(scene) {
  const texture = glowTexture();
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(HIT_SPARKS * 3);
  const velocity = new Float32Array(HIT_SPARKS * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sparks = new THREE.Points(geometry, new THREE.PointsMaterial({ map: texture, color: '#ffc45c', size: 0.13, ...additive }));
  sparks.frustumCulled = false;
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: '#ffe9b0', ...additive }));
  scene.add(sparks, flash);
  let age = Infinity;
  let flashing = false;

  function clear() {
    age = Infinity;
    sparks.visible = flash.visible = false;
  }
  clear();

  return {
    clear,

    launch(pos, withFlash) {
      age = 0;
      flashing = withFlash;
      sparks.position.copy(pos);
      flash.position.copy(pos);
      positions.fill(0);
      const v = new THREE.Vector3();
      for (let i = 0; i < HIT_SPARKS; i++) {
        v.randomDirection().multiplyScalar(2 + Math.random() * 6);
        velocity.set([v.x, v.y + 1, v.z - 2], i * 3); // mostly out toward the field
      }
    },

    update(dt) {
      if (age === Infinity) return;
      age += dt;
      const f = age / CONFIG.crushed.burst;
      if (f >= 1) {
        clear();
        return;
      }
      const slow = Math.exp(-3 * dt);
      for (let i = 0; i < positions.length; i++) {
        velocity[i] *= slow;
        if (i % 3 === 1) velocity[i] -= 9.8 * dt;
        positions[i] += velocity[i] * dt;
      }
      geometry.attributes.position.needsUpdate = true;
      sparks.material.opacity = 1 - f * f;
      sparks.visible = true;
      flash.visible = flashing;
      flash.scale.setScalar(0.8 + 2.6 * Math.sqrt(f));
      flash.material.opacity = (1 - f) ** 3;
    },
  };
}

// A burning ball. Sized in pixels, so it's as easy to see at the wall as at the
// plate. It must look the same whether or not the ball is going out.
function createComet(scene) {
  const texture = glowTexture();
  const { points: count, spacing } = COMET;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const hot = new THREE.Color('#ffa63d');
  const cool = new THREE.Color('#ff4a1a');
  for (let i = 0; i < count; i++) {
    const f = i / count;
    const color = hot.clone().lerp(cool, f).multiplyScalar(0.28 * (1 - f) ** 1.5);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const tail = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ map: texture, size: COMET.width, sizeAttenuation: false, vertexColors: true, ...additive }),
  );
  const headGeometry = new THREE.BufferGeometry();
  headGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  const head = new THREE.Points(
    headGeometry,
    new THREE.PointsMaterial({ map: texture, color: '#ff9d3c', size: COMET.head, sizeAttenuation: false, ...additive }),
  );
  tail.frustumCulled = head.frustumCulled = false;
  scene.add(tail, head);

  const last = new THREE.Vector3();
  const at = new THREE.Vector3();
  let lit = false;
  let fading = false;
  let glow = 0;
  let length = 0;
  let sinceLast = 0; // seconds since the newest point

  function clear() {
    lit = fading = false;
    tail.visible = head.visible = false;
  }
  clear();

  return {
    clear,
    get lit() { return lit; },

    light(pos) {
      lit = true;
      fading = false;
      glow = 1;
      length = 0;
      sinceLast = 0;
      last.copy(pos);
    },

    fade() {
      fading = true;
    },

    update(dt, ballPos) {
      if (!lit) return;
      if (fading) glow -= dt / CONFIG.crushed.fade;
      if (glow <= 0) {
        clear();
        return;
      }
      // Evenly spaced in time, so the tail is as long on any display.
      const before = sinceLast;
      sinceLast += dt;
      for (let n = 1; sinceLast >= spacing; n++) {
        sinceLast -= spacing;
        at.lerpVectors(last, ballPos, Math.min(1, (n * spacing - before) / dt));
        positions.copyWithin(3, 0, (count - 1) * 3);
        positions.set([at.x, at.y, at.z], 0);
        length = Math.min(count, length + 1);
      }
      last.copy(ballPos);
      geometry.setDrawRange(0, length);
      geometry.attributes.position.needsUpdate = true;
      head.position.copy(ballPos);
      tail.material.opacity = head.material.opacity = glow;
      tail.visible = head.visible = true;
    },
  };
}

function createTrail(scene) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(TRAIL_POINTS * 3);
  const colors = new Float32Array(TRAIL_POINTS * 3);
  for (let i = 0; i < TRAIL_POINTS; i++) colors.fill((1 - i / TRAIL_POINTS) ** 2 * 0.7, i * 3, i * 3 + 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const line = new THREE.Line(
    geometry,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  line.frustumCulled = false;
  scene.add(line);
  let length = 0;

  return (pos) => {
    if (!pos) {
      length = 0;
      line.visible = false;
      return;
    }
    positions.copyWithin(3, 0, (TRAIL_POINTS - 1) * 3);
    positions.set([pos.x, pos.y, pos.z], 0);
    length = Math.min(TRAIL_POINTS, length + 1);
    geometry.setDrawRange(0, length);
    geometry.attributes.position.needsUpdate = true;
    line.visible = true;
  };
}

function createFireworks(scene) {
  const texture = glowTexture();
  const bursts = Array.from({ length: 7 }, () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ map: texture, size: 2.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    return { points, velocity: new Float32Array(SPARKS * 3), age: Infinity };
  });

  function fire(burst, park, n) {
    const angle = (Math.random() - 0.5) * 1.3;
    const { distance: d, low, high } = park.fireworks ?? { distance: fenceDistance(park, 0) + 45, low: 34, high: 50 };
    burst.points.position.set(d * Math.sin(angle), low + Math.random() * (high - low), -d * Math.cos(angle));
    burst.points.material.color.set(COLORS[n % COLORS.length]);
    burst.points.geometry.attributes.position.array.fill(0);
    for (let i = 0; i < SPARKS; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 8);
      burst.velocity.set([v.x, v.y, v.z], i * 3);
    }
  }

  return {
    // waves: how many times over
    launch(park, waves = 1) {
      bursts.forEach((burst, n) => {
        burst.age = -n * 0.38; // negative: still waiting to go off
        burst.wavesLeft = waves - 1;
        burst.fire = () => fire(burst, park, n);
        burst.fire();
      });
    },

    update(dt) {
      for (const burst of bursts) {
        if (burst.age === Infinity) continue;
        burst.age += dt;
        burst.points.visible = burst.age > 0;
        if (burst.age <= 0) continue;
        if (burst.age > 2.2) {
          if (burst.wavesLeft > 0) {
            burst.wavesLeft--;
            burst.age = 0;
            burst.fire();
            continue;
          }
          burst.age = Infinity;
          burst.points.visible = false;
          continue;
        }
        const { array } = burst.points.geometry.attributes.position;
        const slow = Math.exp(-1.3 * dt);
        for (let i = 0; i < array.length; i++) {
          burst.velocity[i] *= slow;
          if (i % 3 === 1) burst.velocity[i] -= 5 * dt;
          array[i] += burst.velocity[i] * dt;
        }
        burst.points.geometry.attributes.position.needsUpdate = true;
        burst.points.material.opacity = Math.max(0, 1 - burst.age / 2.2);
      }
    },
  };
}
