import * as THREE from 'three';
import { CONFIG } from './config.js';
import { standsPoint, wallSegments } from './ballpark.js';
import { createCheer, instancedPeople } from './cheer.js';

const SHIRTS = ['#c8453b', '#e8e6dc', '#2f5fae', '#e0b13a', '#3c4a63', '#7d8796', '#d9d3c2', '#9c2f2a'];
const SKIN = ['#e3b592', '#c68a64', '#9a6242', '#6b4129'];

// Thousands of fans in two draw calls.
export function createCrowd(scene) {
  const { rows } = CONFIG.stands;
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const bodies = [];
  const heads = [];
  for (const seg of wallSegments()) {
    if (seg.battersEye) continue;
    for (let row = 0; row < rows; row++) {
      // Half way back on each step, standing on it.
      const drop = (-0.5 * CONFIG.stands.rise) / rows;
      const a = standsPoint(seg.a, (row + 0.5) / rows, 0, drop);
      const b = standsPoint(seg.b, (row + 0.5) / rows, 0, drop);
      const count = Math.floor(Math.hypot(b.x - a.x, b.z - a.z) / 0.85);
      for (let i = 0; i < count; i++) {
        if (Math.random() < 0.12) continue; // empty seats
        const f = (i + 0.35 + Math.random() * 0.3) / count;
        const seat = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, yaw: seg.yaw };
        bodies.push({ ...seat, color: pick(SHIRTS) });
        heads.push({ ...seat, color: pick(SKIN) });
      }
    }
  }

  const cheer = createCheer();
  instancedPeople(scene, new THREE.BoxGeometry(0.46, 0.75, 0.3).translate(0, 0.4, 0), cheer.material(), bodies);
  instancedPeople(scene, new THREE.SphereGeometry(0.15, 8, 6).translate(0, 0.94, 0), cheer.material(), heads);
  return cheer;
}
