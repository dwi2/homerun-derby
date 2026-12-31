import * as THREE from 'three';
import { bankSegments, standsPoint } from '../parks/ballpark.js';
import { createCheer, instancedPeople } from './cheer.js';

const SKIN = ['#e3b592', '#c68a64', '#9a6242', '#6b4129'];

// Thousands of fans in two draw calls.
export function createCrowd(scene, park) {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const bodies = [];
  const heads = [];
  for (const bank of park.stands) {
    const { rows } = bank;
    for (const seg of bankSegments(park, bank)) {
      if (seg.battersEye) continue;
      for (let row = 0; row < rows; row++) {
        // Half way back on each step, standing on it.
        const drop = (-0.5 * bank.rise) / rows;
        const a = standsPoint(bank, seg.a, (row + 0.5) / rows, 0, drop);
        const b = standsPoint(bank, seg.b, (row + 0.5) / rows, 0, drop);
        const count = Math.floor(Math.hypot(b.x - a.x, b.z - a.z) / 0.85);
        for (let i = 0; i < count; i++) {
          if (Math.random() < bank.empty) continue;
          const f = (i + 0.35 + Math.random() * 0.3) / count;
          const seat = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, yaw: seg.yaw };
          bodies.push({ ...seat, color: pick(park.colors.shirts) });
          heads.push({ ...seat, color: pick(SKIN) });
        }
      }
    }
  }

  const cheer = createCheer();
  instancedPeople(scene, new THREE.BoxGeometry(0.46, 0.75, 0.3).translate(0, 0.4, 0), cheer.material(), bodies);
  instancedPeople(scene, new THREE.SphereGeometry(0.15, 8, 6).translate(0, 0.94, 0), cheer.material(), heads);
  return cheer;
}
