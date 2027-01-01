import * as THREE from 'three';
import { addBars } from './bars.js';
import { bankSegments, behind, fieldBoxes, gableTriangles, roofHeight, standsPoint } from '../parks/ballpark.js';
import { CONFIG } from '../config.js';
import { createSurfaces } from './surfaces.js';
import { glowTexture, paint } from '../scene/textures.js';

const DARK = '#1b1d1f';
const glowing = (color) => new THREE.MeshBasicMaterial({ color });

// What only ES CON Field has: the gabled roof whose outfield half slides back,
// the glass wall, the two long screens, TOWER 11 and the bullpens.
export function addEsCon(parent, park, scoreTexture) {
  addEye(parent, park);
  addBullpens(parent, park);
  addWalls(parent, park);
  addGlass(parent, park);
  addOutside(parent, park);
  addWings(parent, park, scoreTexture);
  addTower(parent, park);
  addFloodlights(parent, park);
  return addRoof(parent, park);
}

function addBox(parent, { x, y, z, width, height, depth, yaw }, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  parent.add(mesh);
  return mesh;
}

// The plain dark screen that pitches are seen against.
function addEye(parent, park) {
  addBox(parent, fieldBoxes(park).eye, glowing('#0b0f10'));
}

// A strip of turf just behind the fence at each pole, with a bench along the back.
function addBullpens(parent, park) {
  const { gap } = park.stands[1].fair;
  const surfaces = createSurfaces();
  const segments = bankSegments(park, park.stands[1]);
  const at = (out, y) => (corner) => behind(corner, out, y);
  surfaces.strip(segments, at(0.6, 0.05), at(gap, 0.05), '#3f8a46');
  surfaces.strip(segments, at(gap - 0.9, 0.5), at(gap - 0.3, 0.5), '#9a7248');
  surfaces.strip(segments, at(gap - 0.9, 0.05), at(gap - 0.9, 0.5), '#7d5b38');
  // Close the open ends of the raised stands and the lower ones beside them.
  const floor = (p) => ({ ...p, y: 0 });
  for (const stand of park.stands.slice(0, 2)) {
    const pieces = bankSegments(park, stand);
    const isEnd = (corner) => pieces.filter(({ a, b }) => [a, b].some((c) => c.x === corner.x && c.z === corner.z)).length === 1;
    for (const corner of pieces.flatMap(({ a, b }) => [a, b]).filter(isEnd)) {
      const [near, far] = [0, 1].map((f) => standsPoint(stand, corner, f));
      surfaces.quad(floor(near), floor(far), far, near, '#131516', true);
    }
  }
  surfaces.addTo(parent);
}

// Side walls up to the eaves, and the gable end behind home plate, with rows of lit rooms.
function addWalls(parent, park) {
  const { left, right, front, back } = park.building;
  const surfaces = createSurfaces();
  for (const x of [left, right]) {
    const top = (z) => roofHeight(park, x, z);
    for (const [from, to] of [[front, park.roof.split], [park.roof.split, back]]) {
      const middle = (from + to) / 2;
      surfaces.quad({ x, y: 0, z: from }, { x, y: 0, z: to }, { x, y: top(middle), z: to }, { x, y: top(middle), z: from }, '#25282a', true);
      // Daylight comes in between the pillars here; at night, a lit concourse.
      for (let z = from + 4; z < to - 9; z += 14) {
        const inside = x - Math.sign(x) * 0.3;
        surfaces.quad({ x: inside, y: 11, z }, { x: inside, y: 11, z: z + 9 }, { x: inside, y: 17, z: z + 9 }, { x: inside, y: 17, z }, '#6d6a5c', true);
      }
    }
  }
  const { ridge } = park.roof;
  const z = back;
  const corner = (x, y) => ({ x, y, z });
  surfaces.quad(corner(left, 0), corner(ridge, 0), corner(ridge, roofHeight(park, ridge, z)), corner(left, roofHeight(park, left, z)), '#2b2e30', true);
  surfaces.quad(corner(ridge, 0), corner(right, 0), corner(right, roofHeight(park, right, z)), corner(ridge, roofHeight(park, ridge, z)), '#2b2e30', true);
  for (const y of [29, 34]) {
    for (let x = -48; x < 46; x += 6) {
      const near = (px, py) => ({ x: px, y: py, z: z - 0.3 });
      surfaces.quad(near(x, y), near(x + 4.8, y), near(x + 4.8, y + 2.4), near(x, y + 2.4), (x / 6) % 3 ? '#b99d6a' : '#55503f', true);
    }
  }
  surfaces.addTo(parent);
}

// Glass from the concourse to the roof, in a dark frame.
function addGlass(parent, park) {
  const { left, right, front: z } = park.building;
  const { ridge } = park.roof;
  const top = (x) => roofHeight(park, x, z);
  const shape = new THREE.Shape([[left, 0], [right, 0], [right, top(right)], [ridge, top(ridge)], [left, top(left)]].map(([x, y]) => new THREE.Vector2(x, y)));
  const pane = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: '#7fa3c4', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  pane.position.z = z;
  parent.add(pane);

  const point = (x, y) => new THREE.Vector3(x, y, z + 0.3);
  const thin = [];
  const thick = [];
  const bays = 31;
  for (let i = 0; i <= bays; i++) {
    const x = left + ((right - left) * i) / bays;
    (i % 5 ? thin : thick).push([point(x, 0), point(x, top(x))]);
  }
  for (let y = 5; y < park.roof.top + park.roof.lift; y += 5) {
    // As wide as the gable is at this height.
    const reach = (edge) => (top(edge) >= y ? edge : edge + ((ridge - edge) * (y - top(edge))) / (top(ridge) - top(edge)));
    (y % 20 ? thin : thick).push([point(reach(left), y), point(reach(right), y)]);
  }
  addBars(parent, glowing('#2a3138'), 0.13, thin);
  addBars(parent, glowing('#20262b'), 0.35, thick);
}

// The floor behind the seats, then snow, a line of trees and the lights of the town.
function addOutside(parent, park) {
  const { left, right, front } = park.building;
  const flat = (width, depth, x, y, z, color) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), glowing(color));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };
  flat(right - left, 30, (left + right) / 2, 0.02, front + 15, '#1d2021');
  flat(900, 300, 0, -0.05, front - 150, '#5b6b85');

  const trees = paint(2048, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#101a24';
    for (let x = 0; x < w; x += 9) {
      const tall = 45 + Math.random() * 70;
      ctx.beginPath();
      ctx.moveTo(x - 9, h);
      ctx.lineTo(x + 4, h - tall);
      ctx.lineTo(x + 17, h);
      ctx.fill();
    }
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = ['#ffdf9e', '#ffeccb', '#bcd6ff'][i % 3];
      ctx.fillRect(Math.random() * w, h - 8 - Math.random() * 26, 3, 3);
    }
  });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(700, 26), new THREE.MeshBasicMaterial({ map: trees, transparent: true }));
  line.position.set(0, 13, front - 120);
  parent.add(line);
}

// A screen 86 m long over each side, with the score in the middle.
function addWings(parent, park, scoreTexture) {
  const { x, y, z, width, height } = park.wings;
  const picture = paint(2048, 381, (ctx, w, h) => {
    ctx.fillStyle = '#07140f'; // as the score's own background
    ctx.fillRect(0, 0, w, h);
    for (const side of [-1, 1]) {
      // Slanted bars of blue, leaning in toward the score like the roof.
      [['#14589a', 1000, 150], ['#4db3de', 830, 46], ['#0e3557', 760, 120]].forEach(([color, from, size]) => {
        const at = (d) => w / 2 + side * d;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(at(from), h);
        ctx.lineTo(at(from - size), h);
        ctx.lineTo(at(from - size - 90), 0);
        ctx.lineTo(at(from - 90), 0);
        ctx.fill();
      });
    }
  });
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(side * x, y, z);
    group.rotation.y = -side * (Math.PI / 2);
    parent.add(group);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, height + 1.2, 1), glowing(DARK));
    frame.position.z = -0.6;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: picture, toneMapped: false }));
    const score = new THREE.Mesh(
      new THREE.PlaneGeometry((height * 1024) / 384, height),
      new THREE.MeshBasicMaterial({ map: scoreTexture, toneMapped: false }),
    );
    score.position.z = 0.15;
    group.add(frame, back, score);
  }
}

// Five floors of hotel rooms and terraces that look onto the field.
function addTower(parent, park) {
  const front = paint(1024, 922, (ctx, w, h) => {
    ctx.fillStyle = '#2a2c2e';
    ctx.fillRect(0, 0, w, h);
    const floor = h / 5;
    for (let level = 0; level < 5; level++) {
      const y = level * floor;
      ctx.fillStyle = '#121415';
      ctx.fillRect(0, y + floor - 26, w, 26);
      for (let room = 0; room < 6; room++) {
        ctx.fillStyle = ['#e3bd7c', '#c79a5c', '#8d6f47', '#f0d6a0'][Math.floor(Math.random() * 4)];
        ctx.fillRect(room * (w / 6) + 14, y + 26, w / 6 - 28, floor - 66);
        ctx.fillStyle = '#2a2c2e';
        ctx.fillRect((room + 0.5) * (w / 6) - 3, y + 26, 6, floor - 66);
      }
    }
  });
  const side = glowing('#222426');
  const { tower } = fieldBoxes(park);
  addBox(parent, tower, [side, side, side, side, new THREE.MeshBasicMaterial({ map: front }), side]);

  const sign = paint(1024, 160, (ctx, w, h) => {
    ctx.fillStyle = '#121415';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4f5f5';
    ctx.font = '700 112px "Arial Narrow", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TOWER 11', w / 2, 120);
  });
  const board = addBox(parent, { ...tower, y: tower.height + 1.6, width: 20, height: 3.1, depth: 0.5 }, glowing('#121415'));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.1), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }));
  face.position.z = 0.3;
  board.add(face);
}

// Rows of lamps that follow the slopes, under the fixed half of the roof.
function addFloodlights(parent, park) {
  const { ridge } = park.roof;
  const spot = new THREE.Object3D();
  const lamps = [];
  const glow = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 });
  const walk = [];
  for (const z of [-46, -28]) {
    for (const side of [-1, 1]) {
      const at = (d, drop) => new THREE.Vector3(ridge + side * d, roofHeight(park, ridge + side * d, z) - drop, z);
      walk.push([at(0, 5), at(70, 5)]);
      for (let d = 20; d <= 66; d += 1.1) {
        if (d > 40 && d < 46) continue;
        spot.position.copy(at(d, 5.8));
        spot.lookAt(0, 0, -45);
        spot.scale.setScalar(0.5);
        spot.updateMatrix();
        lamps.push(spot.matrix.clone());
      }
      for (const d of [30, 56]) {
        const halo = new THREE.Sprite(glow);
        halo.scale.set(26, 13, 1);
        halo.position.copy(at(d, 6.5));
        parent.add(halo);
      }
    }
  }
  addBars(parent, glowing('#4b453c'), 0.3, walk);
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial({ color: '#fbfdff', toneMapped: false, side: THREE.DoubleSide }), lamps.length);
  lamps.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// Two halves on steel trusses. The one over the infield stays put, and the one
// over the outfield slides back above it.
function addRoof(parent, park) {
  const { front, back, left, right } = park.building;
  const { split, ridge } = park.roof;
  const skin = new THREE.MeshLambertMaterial({ color: '#4a4239', emissive: '#2b2621', side: THREE.DoubleSide });
  const steel = new THREE.MeshLambertMaterial({ color: '#6b6359', emissive: '#332e28' });
  const edge = new THREE.MeshLambertMaterial({ color: '#8d8478', emissive: '#4a443c' });

  const half = (from, to) => {
    const group = new THREE.Group();
    parent.add(group);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(gableTriangles(park, from, to), 3));
    shape.computeVertexNormals();
    group.add(new THREE.Mesh(shape, skin));

    const middle = (from + to) / 2;
    const at = (x, z, drop) => new THREE.Vector3(x, roofHeight(park, x, middle) - drop, z);
    const bars = [];
    const rims = [];
    const rows = Math.round((to - from) / 10);
    for (let row = 0; row <= rows; row++) {
      const z = from + ((to - from) * row) / rows;
      for (const end of [left, right]) {
        (row % rows ? bars : rims).push([at(ridge, z, 3), at(end, z, 3)]);
        const steps = 9;
        for (let i = 0; i < steps; i++) {
          const [p, q] = [i, i + 1].map((n) => ridge + ((end - ridge) * n) / steps);
          bars.push(i % 2 ? [at(p, z, 3), at(q, z, 0.3)] : [at(p, z, 0.3), at(q, z, 3)]);
          // Lengthways, from truss to truss.
          if (row < rows) bars.push([at(q, z, 1.6), at(q, z + (to - from) / rows, 1.6)]);
        }
      }
    }
    rims.push([at(ridge, from, 1.2), at(ridge, to, 1.2)]);
    addBars(group, steel, 0.2, bars);
    addBars(group, edge, 0.45, rims);
    return group;
  };
  half(split, back);
  const sliding = half(front, split);

  let open = 0; // from 0 to 1
  let opening = false;
  const place = () => {
    const eased = open * open * (3 - 2 * open);
    sliding.position.z = eased * (back - split);
  };
  return {
    isOpen: () => opening,
    open(atOnce) {
      opening = true;
      if (!atOnce) return;
      open = 1;
      place();
    },
    close() {
      opening = false;
      open = 0;
      place();
    },
    update(dt) {
      if (!opening || open === 1) return;
      open = Math.min(1, open + dt / (CONFIG.timing.roofOpening - 1.5));
      place();
    },
  };
}
