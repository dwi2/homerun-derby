import * as THREE from 'three';
import { behind, canopyBays, domeBall, fieldBoxes, foulSegments } from './ballpark.js';
import { createSurfaces } from './surfaces.js';
import { paint } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const RED = new THREE.MeshLambertMaterial({ color: '#cc4436', emissive: '#6a1c15' });
const WHITE = new THREE.MeshLambertMaterial({ color: '#e9edf0' });
const YELLOW = '#e2ab2b';

// What only Taichung has: the red arches, the dome that looks like a baseball,
// the shopping plaza behind right field and the raised road behind left.
export function addTaichung(parent, park) {
  addArches(parent, park);
  addForks(parent, park);
  addLounges(parent, park);
  addDome(parent, park);
  addPlaza(parent, park);
  addRoad(parent, park);
}

// Round bars between pairs of points, all in one draw call. bars: [[p, q], ...]
function addBars(parent, material, radius, bars) {
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), material, bars.length);
  const spot = new THREE.Object3D();
  const along = new THREE.Vector3();
  bars.forEach(([p, q], i) => {
    along.subVectors(q, p);
    spot.scale.set(radius, along.length(), radius);
    spot.quaternion.setFromUnitVectors(UP, along.normalize());
    spot.position.addVectors(p, q).multiplyScalar(0.5);
    spot.updateMatrix();
    mesh.setMatrixAt(i, spot.matrix);
  });
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// The bars of a square lattice beam. middle and width are functions of t from 0
// to 1; side is the level direction across the beam.
function lattice(middle, width, side, count) {
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const at = middle(t);
    const along = middle(Math.min(1, t + 0.01)).sub(middle(Math.max(0, t - 0.01))).normalize();
    const up = new THREE.Vector3().crossVectors(side, along).normalize();
    const half = width(t) / 2;
    return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => at.clone().addScaledVector(side, a * half).addScaledVector(up, b * half));
  });
  const chords = [];
  const braces = [];
  rings.slice(1).forEach((ring, i) => {
    for (let n = 0; n < 4; n++) {
      const next = (n + 1) % 4;
      chords.push([rings[i][n], ring[n]]);
      braces.push(i % 2 ? [rings[i][n], ring[next]] : [rings[i][next], ring[n]]);
      braces.push([ring[n], ring[next]]);
    }
  });
  return { chords, braces };
}

// An arch each side, from behind home plate over the stands to the far end of
// the seats, joined by a level beam behind home.
function addArches(parent, park) {
  const { back, front, height, beamAt } = park.arch;
  const chords = [];
  const braces = [];
  const cables = [];
  const collect = (beam) => {
    chords.push(...beam.chords);
    braces.push(...beam.braces);
  };
  // Steep behind home plate, long and gentle down the line.
  const lift = (t) => (1 - Math.abs(2 * t ** 0.62 - 1) ** 2.3) ** (1 / 2.1);
  const point = (side, t) => new THREE.Vector3(
    side * (back.x + (front.x - back.x) * t),
    1 + height * lift(t),
    back.z + (front.z - back.z) * t,
  );
  const roof = canopyBays(park);
  const foot = new THREE.CylinderGeometry(2.6, 3.8, 5, 20);
  const paintwork = new THREE.MeshLambertMaterial({ color: YELLOW });
  for (const side of [-1, 1]) {
    const across = new THREE.Vector3(front.z - back.z, 0, -side * (front.x - back.x)).normalize();
    collect(lattice((t) => point(side, t), (t) => 2 + 3 * Math.sin(Math.PI * t), across, 44));
    for (const t of [0, 1]) {
      const { x, z } = point(side, t);
      const mesh = new THREE.Mesh(foot, paintwork);
      mesh.position.set(x, 2.5, z);
      parent.add(mesh);
    }
    // Thin cables down to the roof.
    const near = roof.map((bay) => bay.at(0, park.canopy.to, park.canopy.height)).filter((p) => p.x * side > 4);
    for (let i = 0; i < 9; i++) {
      const top = point(side, 0.16 + i * 0.065);
      const end = near.reduce((a, b) => (Math.hypot(b.x - top.x, b.z - top.z) < Math.hypot(a.x - top.x, a.z - top.z) ? b : a));
      cables.push(top.x, top.y, top.z, end.x, end.y, end.z);
    }
  }
  const [left, right] = [point(-1, beamAt), point(1, beamAt)];
  const level = new THREE.Vector3(0, 0, 1);
  collect(lattice((t) => left.clone().lerp(right, t), () => 3.4, level, 24));
  // A lighter arch under the beam.
  const joinAt = beamAt * 0.3;
  const [from, to] = [point(-1, joinAt), point(1, joinAt)];
  collect(lattice((t) => {
    const bow = Math.sin(Math.PI * t);
    const at = from.clone().lerp(to, t);
    at.y += (left.y - 3 - from.y) * bow;
    at.z += (left.z - from.z) * bow;
    return at;
  }, () => 1.4, level, 24));

  addBars(parent, RED, 0.28, chords);
  addBars(parent, RED, 0.13, braces);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
  parent.add(new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#8d98a5', transparent: true, opacity: 0.6 })));
}

// The white forked struts that hold the roof up.
function addForks(parent, park) {
  const upper = park.stands[2];
  const { height, tilt, from, to } = park.canopy;
  const bars = [];
  const point = ({ x, y, z }) => new THREE.Vector3(x, y, z);
  for (const bay of canopyBays(park)) {
    const crotch = point(bay.at(0.5, upper.foul.gap + upper.depth + 0.4, height - 5));
    for (const u of [0, 1]) {
      bars.push([crotch, point(bay.at(u, to, height))]);
      bars.push([crotch, point(bay.at(u, from + 4, height + tilt * 0.7))]);
    }
  }
  addBars(parent, WHITE, 0.22, bars);
}

// The yellow blocks at the ends of the upper deck, with a sign on top.
function addLounges(parent, park) {
  const [, lower, upper] = park.stands;
  const surfaces = createSurfaces();
  const front = lower.foul.gap + lower.depth + 0.3;
  const back = front + 7;
  const height = lower.foul.startHeight + lower.rise + 5;
  const far = (seg) => Math.min(-seg.a.z, -seg.b.z);
  const beyond = foulSegments(park, lower.upTo).filter(({ a, b }) => !foulSegments(park, upper.upTo).some((s) => s.a.x === a.x && s.b.x === b.x));
  for (const side of [-1, 1]) {
    const seg = beyond.filter((s) => s.x * side > 0).reduce((a, b) => (far(b) < far(a) ? b : a));
    const p = (f, out, y) => {
      const [m, n] = [behind(seg.a, out, y), behind(seg.b, out, y)];
      return { x: m.x + (n.x - m.x) * f, y, z: m.z + (n.z - m.z) * f };
    };
    const face = (f, g, out, low, high, color, glowing) => surfaces.quad(p(f, out, low), p(g, out, low), p(g, out, high), p(f, out, high), color, glowing);
    const [f, g] = [0.06, 0.94];
    face(f, g, front, 0, height, YELLOW);
    face(f, g, back, 0, height, YELLOW);
    for (const end of [f, g]) surfaces.quad(p(end, front, 0), p(end, back, 0), p(end, back, height), p(end, front, height), YELLOW);
    surfaces.quad(p(f, front, height), p(g, front, height), p(g, back, height), p(f, back, height), '#8a6a22');
    for (let i = 0; i < 4; i++) face(0.1 + i * 0.205, 0.265 + i * 0.205, front - 0.08, height - 4, height - 1.4, '#f3e3bb', true);

    const board = paint(1024, 256, (ctx, w, h) => {
      ctx.fillStyle = '#16244c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f5b92e';
      ctx.font = '700 150px "Avenir Next Condensed", "PingFang TC", "Noto Sans TC", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('臺中  TAICHUNG', w / 2, 180, w - 60);
    });
    const middle = p(0.5, front + 0.5, height + 2.4);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), new THREE.MeshBasicMaterial({ map: board, toneMapped: false }));
    sign.position.set(middle.x, middle.y, middle.z);
    sign.rotation.y = seg.yaw;
    parent.add(sign);
  }
  surfaces.addTo(parent);
}

// The sports hall next door: a white dome with a baseball's red stitches.
function addDome(parent, park) {
  const { x, y, z, radius } = domeBall(park);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshLambertMaterial({ color: '#c9cdd2', emissive: '#30343c' }),
  );
  dome.position.set(x, y, z);
  parent.add(dome);

  const stitches = [];
  const center = new THREE.Vector3(x, y, z);
  const home = new THREE.Vector3(-x, 0, -z).normalize();
  const across = new THREE.Vector3().crossVectors(UP, home);
  for (const side of [-1, 1]) {
    // Each seam is a circle cut off the side of the ball.
    for (let angle = 0; angle < Math.PI * 2; angle += 0.085) {
      const at = (turn, shift) => across.clone().multiplyScalar(side * (0.62 + shift))
        .addScaledVector(home, 0.78 * Math.cos(turn)).addScaledVector(UP, 0.78 * Math.sin(turn))
        .normalize().multiplyScalar(radius + 0.05).add(center);
      const tip = at(angle, 0);
      if (tip.y < 1) continue;
      stitches.push([tip, at(angle + 0.05, 0.05)], [tip, at(angle + 0.05, -0.05)]);
    }
  }
  addBars(parent, new THREE.MeshLambertMaterial({ color: '#c22a35', emissive: '#4d0c12' }), 0.3, stitches);
}

function addPlaza(parent, park) {
  const fronts = [0, 1, 2].map((pattern) => new THREE.MeshBasicMaterial({ map: plazaFront(pattern) }));
  const walls = new THREE.MeshBasicMaterial({ color: '#1f2940' });
  fieldBoxes(park).plaza.forEach((box, i) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(box.width, box.height, box.depth),
      [walls, walls, walls, walls, fronts[i % 3], walls],
    );
    mesh.position.set(box.x, box.y, box.z);
    mesh.rotation.y = box.yaw;
    parent.add(mesh);
  });
}

// Dark blue film over pale panels, some brown ones, and lit terraces.
function plazaFront(pattern) {
  return paint(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#26324f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6b4a2c';
    if (pattern === 1) ctx.fillRect(0, 60, w, 120);
    if (pattern === 2) ctx.fillRect(0, 300, w * 0.6, 100);
    ctx.strokeStyle = '#1a2338';
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) ctx.strokeRect(x, 0, 64, h);
    for (let y = 0; y <= h; y += 60) ctx.strokeRect(0, y, w, 60);
    ctx.fillStyle = '#c9a567';
    for (const y of pattern === 0 ? [118, 238, 358] : [238]) ctx.fillRect(0, y, w, 9);
    ctx.fillStyle = '#0e1626';
    ctx.fillRect(0, h - 100, w, 100);
    for (let x = 8; x < w; x += 32) {
      ctx.fillStyle = Math.random() < 0.5 ? '#e7c98d' : '#33456b';
      ctx.fillRect(x, h - 84, 22, 40);
    }
  });
}

function addRoad(parent, park) {
  const { x, z, yaw, length, height } = park.road;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = yaw;
  parent.add(group);
  const concrete = new THREE.MeshBasicMaterial({ color: '#39424f' });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 2.4, 14), concrete);
  deck.position.y = height;
  group.add(deck);
  const [piers, posts, lamps] = [[], [], []];
  for (let along = -length / 2 + 15; along < length / 2; along += 30) {
    piers.push([new THREE.Vector3(along, 0, 0), new THREE.Vector3(along, height, 0)]);
    posts.push([new THREE.Vector3(along, height, 0), new THREE.Vector3(along, height + 9, 0)]);
    lamps.push([new THREE.Vector3(along - 1.4, height + 9, 0), new THREE.Vector3(along + 1.4, height + 9, 0)]);
  }
  addBars(group, concrete, 1.3, piers);
  addBars(group, concrete, 0.12, posts);
  addBars(group, new THREE.MeshBasicMaterial({ color: '#ffd796', toneMapped: false }), 0.25, lamps);
}
