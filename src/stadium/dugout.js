import * as THREE from 'three';
import { dugouts } from '../parks/ballpark.js';
import { createCheer, instancedPeople } from './cheer.js';

const SKIN = ['#e3b592', '#c68a64', '#9a6242', '#6b4129'];

// visitors: what the team in the left-field dugout wears, until dressVisitors.
export function createDugouts(scene, park, visitors) {
  // The batter's team has the right-field side.
  const uniforms = { left: visitors, right: park.batter };
  const shelters = {};
  const teams = {};
  for (const dugout of dugouts(park)) {
    const name = dugout.side < 0 ? 'left' : 'right';
    shelters[name] = addShelter(scene, dugout, uniforms[name].trim);
    teams[name] = addTeam(scene, dugout, uniforms[name]);
  }
  return {
    dressVisitors(uniform) {
      shelters.left.color.set(uniform.trim);
      teams.left.wear(uniform);
    },
    celebrate: () => teams.right.cheer.cheer(),
    update(dt) {
      teams.left.cheer.update(dt);
      teams.right.cheer.update(dt);
    },
  };
}

// Built facing local +z, then turned toward the field. Returns the trim's material.
function addShelter(scene, { x, z, yaw, length, depth, height }, trim) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = yaw;
  scene.add(group);

  const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const box = (w, h, d, material, px, py, pz) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(px, py, pz);
    group.add(mesh);
    return mesh;
  };
  const inside = matte('#55627d');
  const roof = matte('#34425e');
  const wood = matte('#8a5f38');
  const steel = matte('#c9ced6');
  const front = depth / 2;

  box(length, 0.04, depth, matte('#59606d'), 0, 0.03, 0);
  box(length, height, 0.15, inside, 0, height / 2, -front + 0.08);
  for (const end of [-1, 1]) box(0.2, height, depth, roof, (end * length) / 2, height / 2, 0);
  box(length + 0.6, 0.18, depth + 0.5, roof, 0, height + 0.09, 0.1);
  const edge = matte(trim);
  box(length + 0.6, 0.3, 0.06, edge, 0, height + 0.05, front + 0.38);
  box(length - 1, 0.08, 0.45, wood, 0, 0.46, -front + 0.55);
  box(length - 1, 0.35, 0.06, wood, 0, 0.85, -front + 0.3);

  // Railing along the front, with a gap at each end to run out through.
  const rail = length - 3;
  box(rail, 0.07, 0.07, steel, 0, 1.05, front);
  box(rail, 0.05, 0.05, steel, 0, 0.6, front);
  for (let post = 0; post <= 8; post++) box(0.06, 1.05, 0.06, steel, (post / 8 - 0.5) * rail, 0.52, front);
  return edge;
}

function addTeam(scene, { x, z, yaw, length, depth }, team) {
  const parts = { shirts: [], heads: [], caps: [], thighs: [], shins: [] };
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // Local position in the dugout to a position in the park.
  const place = (list, lx, y, lz, color) =>
    list.push({ x: x + lx * cos + lz * sin, y, z: z - lx * sin + lz * cos, yaw, color });

  const spots = 11;
  for (let i = 0; i < spots; i++) {
    const lx = ((i + 0.5) / spots - 0.5) * (length - 2.5) + (Math.random() - 0.5) * 0.5;
    const skin = SKIN[Math.floor(Math.random() * SKIN.length)];
    const standing = i % 3 === 1;
    // Standing players lean on the rail, the others sit on the bench.
    const lz = standing ? depth / 2 - 0.35 : -depth / 2 + 0.6;
    const waist = standing ? 0.88 : 0.5;
    place(parts.shirts, lx, waist, lz, team.jersey);
    place(parts.heads, lx, waist + 0.74, lz, skin);
    place(parts.caps, lx, waist + 0.8, lz, team.cap);
    if (standing) {
      for (const leg of [-0.11, 0.11]) place(parts.shins, lx + leg, 0.44, lz, team.trousers);
    } else {
      for (const leg of [-0.12, 0.12]) {
        place(parts.thighs, lx + leg, 0.54, lz + 0.24, team.trousers);
        place(parts.shins, lx + leg, 0.05, lz + 0.46, team.trousers);
      }
    }
  }

  const cheer = createCheer();
  const add = (geometry, items) => instancedPeople(scene, geometry, cheer.material(), items);
  const recolor = {};
  recolor.shirts = add(new THREE.CapsuleGeometry(0.17, 0.28, 4, 12).scale(1.15, 1, 0.75).translate(0, 0.3, 0), parts.shirts);
  add(new THREE.SphereGeometry(0.12, 14, 10), parts.heads);
  recolor.caps = add(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), parts.caps);
  recolor.thighs = add(new THREE.BoxGeometry(0.15, 0.15, 0.5), parts.thighs);
  recolor.shins = add(new THREE.CylinderGeometry(0.075, 0.06, 0.88, 10), parts.shins);
  return {
    cheer,
    wear(uniform) {
      recolor.shirts(() => uniform.jersey);
      recolor.caps(() => uniform.cap);
      for (const part of ['thighs', 'shins']) recolor[part](() => uniform.trousers);
    },
  };
}
