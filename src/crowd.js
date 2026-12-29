import * as THREE from 'three';
import { CONFIG } from './config.js';
import { fenceSegments } from './field.js';

const ROWS = 15;
const SHIRTS = ['#c8453b', '#e8e6dc', '#2f5fae', '#e0b13a', '#3c4a63', '#7d8796', '#d9d3c2', '#9c2f2a'];
const SKIN = ['#e3b592', '#c68a64', '#9a6242', '#6b4129'];

// Thousands of fans in two draw calls. Jumping happens on the graphics card.
export function createCrowd(scene) {
  const { gap, startHeight, depth, rise } = CONFIG.stands;
  const seats = [];
  for (const seg of fenceSegments()) {
    const along = { x: Math.cos(seg.yaw), z: -Math.sin(seg.yaw) };
    for (let row = 0; row < ROWS; row++) {
      const f = (row + 0.7) / ROWS;
      const out = gap + depth * f;
      const width = seg.length * (1 + 0.25 * f);
      const count = Math.floor(width / 0.85);
      for (let i = 0; i < count; i++) {
        if (Math.random() < 0.12) continue; // empty seats
        const s = ((i + 0.5) / count - 0.5) * width + (Math.random() - 0.5) * 0.2;
        seats.push({
          x: seg.x + seg.out.x * out + along.x * s,
          y: startHeight + rise * f + 0.15,
          z: seg.z + seg.out.z * out + along.z * s,
          yaw: seg.yaw,
        });
      }
    }
  }

  const uniforms = { uTime: { value: 0 }, uCheer: { value: 0 } };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function instanced(geometry, colors) {
    const material = new THREE.MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = `uniform float uTime;\nuniform float uCheer;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float seat = fract(float(gl_InstanceID) * 0.618);
        transformed.y += abs(sin(uTime * (5.0 + 3.0 * seat) + seat * 40.0)) * uCheer * (0.25 + 0.4 * seat);
        transformed.x += sin(uTime * 0.8 + seat * 60.0) * 0.03;`,
      );
    };
    const mesh = new THREE.InstancedMesh(geometry, material, seats.length);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    seats.forEach((seat, i) => {
      matrix.makeRotationY(seat.yaw).setPosition(seat.x, seat.y, seat.z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.set(pick(colors)));
    });
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  instanced(new THREE.BoxGeometry(0.46, 0.75, 0.3).translate(0, 0.4, 0), SHIRTS);
  instanced(new THREE.SphereGeometry(0.15, 8, 6).translate(0, 0.94, 0), SKIN);

  return {
    cheer() {
      uniforms.uCheer.value = 1.6;
    },
    update(dt) {
      uniforms.uTime.value += dt;
      uniforms.uCheer.value *= Math.exp(-0.45 * dt);
    },
  };
}
