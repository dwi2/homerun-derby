import * as THREE from 'three';
import { fenceDistance } from './field.js';
import { glowTexture } from './textures.js';

const TRAIL_POINTS = 60;
const SPARKS = 160;
const COLORS = ['#ffc93c', '#ff6b57', '#7fc4ff', '#ffffff'];

export function createEffects(scene) {
  const trail = createTrail(scene);
  const fireworks = createFireworks(scene);
  return {
    // Call with the ball's position while it flies, or null to clear.
    trail,
    celebrate: fireworks.launch,
    update: fireworks.update,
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

  return {
    launch() {
      bursts.forEach((burst, n) => {
        burst.age = -n * 0.38; // negative: still waiting to go off
        const angle = (Math.random() - 0.5) * 1.3;
        const d = fenceDistance(0) + 45;
        burst.points.position.set(d * Math.sin(angle), 34 + Math.random() * 16, -d * Math.cos(angle));
        burst.points.material.color.set(COLORS[n % COLORS.length]);
        burst.points.geometry.attributes.position.array.fill(0);
        for (let i = 0; i < SPARKS; i++) {
          const v = new THREE.Vector3().randomDirection().multiplyScalar(14 + Math.random() * 8);
          burst.velocity.set([v.x, v.y, v.z], i * 3);
        }
      });
    },

    update(dt) {
      for (const burst of bursts) {
        if (burst.age === Infinity) continue;
        burst.age += dt;
        burst.points.visible = burst.age > 0;
        if (burst.age <= 0) continue;
        if (burst.age > 2.2) {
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
