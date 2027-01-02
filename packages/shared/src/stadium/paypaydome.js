import * as THREE from 'three';
import { addBars } from './bars.js';
import { bowlWalls, roofHeight, roofTriangles, standsPoint, wallSegments } from '../parks/ballpark.js';
import { CONFIG, DEG } from '../config.js';
import { sprayDeg } from '../parks/field.js';
import { createSurfaces } from './surfaces.js';
import { glowTexture, paint } from '../scene/textures.js';

const LEVEL = 4.7; // height of one ring of suites
const LEVELS = 3;
const SCREEN = { low: 20.6, high: 31, out: -0.8 }; // out: from the wall behind the seats
const THIRD = (120 * DEG) / 2;

// What only Mizuho PayPay Dome has: the round roof that opens, the rings of
// suites, the long curved screen and the hotel tower outside.
export function addPayPayDome(parent, park, scoreTexture) {
  addTerraceFloor(parent, park);
  addSuites(parent, park);
  addScreens(parent, park, scoreTexture);
  addFloodlights(parent, park);
  addHotel(parent);
  return addRoof(parent, park);
}

// A wall that follows the seats round, with a picture wrapped along it.
// low and high are functions from a wall corner to a point. The picture is
// `repeat` metres long, or as long as the wall without it.
function ring(parent, segments, low, high, map, repeat) {
  const positions = [];
  const uvs = [];
  let along = 0;
  for (const { a, b } of segments) {
    const [p, q, r, s] = [low(a), low(b), high(b), high(a)];
    const next = along + Math.hypot(q.x - p.x, q.z - p.z);
    for (const v of [p, q, r, p, r, s]) positions.push(v.x, v.y, v.z);
    uvs.push(along, 0, next, 0, next, 1, along, 0, next, 1, along, 1);
    along = next;
  }
  const length = repeat ?? along;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.map((u, i) => (i % 2 ? u : u / length)), 2));
  map.wrapS = THREE.RepeatWrapping;
  parent.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false })));
}

// A point against the wall behind the seats, at a height.
const onBackWall = (park, y, out = 0) => (corner) => ({ ...standsPoint(park.stands[0], corner, 1, 0.5 + out), y });

function addTerraceFloor(parent, park) {
  const surfaces = createSurfaces();
  const [bowl] = park.stands;
  const nearer = wallSegments(park).filter(({ a, b, foul }) => !foul && [a, b].some((c) => Math.hypot(c.oldWall.x - c.x, c.oldWall.z - c.z) > 0.1));
  const fence = (c) => ({ x: c.x, y: 1.2, z: c.z });
  const wall = (c) => ({ ...standsPoint(bowl, c, 0), y: 1.2 });
  surfaces.strip(nearer, fence, wall, '#4b4f50');
  surfaces.addTo(parent);
}

// Three rings of lit rooms, each over a band of coloured lights, then dark up to the roof.
function addSuites(parent, park) {
  const segments = wallSegments(park);
  const floor = standsPoint(park.stands[0], segments[0].a, 1).y;
  const surfaces = createSurfaces();
  surfaces.strip(segments, bowlWalls(park).back[0], bowlWalls(park).back[1], '#394244', true); // evenly dim, whichever way it faces
  surfaces.addTo(parent);
  const bands = ['#1f4f9c', '#e8e9e4', '#1b7a48'];
  for (let level = 0; level < LEVELS; level++) {
    const rooms = paint(1024, 128, (ctx, w, h) => {
      ctx.fillStyle = '#2b2f31';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = ['#a9824f', '#8f6b40', '#c39a63', '#5c4a35'][Math.floor(Math.random() * 4)];
        ctx.fillRect(x + 5, 22, 54, 58);
        ctx.fillStyle = '#1b1d1f';
        ctx.fillRect(x + 5 + Math.random() * 36, 52, 12, 28); // someone at the window
      }
      ctx.fillStyle = '#7f8684';
      ctx.fillRect(0, 84, w, 6);
      ctx.fillStyle = bands[level];
      ctx.fillRect(0, 94, w, 26);
    });
    const y = floor + 0.4 + level * LEVEL;
    ring(parent, segments, onBackWall(park, y, -0.1), onBackWall(park, y + LEVEL - 0.3, -0.1), rooms, 38);
  }
}

// One long screen round the outfield, with the score in the middle.
function addScreens(parent, park, scoreTexture) {
  const { low, high, out } = SCREEN;
  const fair = wallSegments(park).filter((seg) => !seg.foul && Math.abs(sprayDeg(seg)) < 41);
  const [bottom, top] = [onBackWall(park, low, out), onBackWall(park, high, out)];
  const picture = (mirrored) => paint(2048, 208, (ctx, w, h) => {
    ctx.fillStyle = '#0b0c10';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    if (mirrored) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    // Yellow bands sweeping in toward the score.
    [['#f5c800', 0, 260], ['#8a7200', 300, 60], ['#3a3208', 400, 200]].forEach(([color, x, width]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + width, 0);
      ctx.lineTo(x + width + 110, h);
      ctx.lineTo(x + 110, h);
      ctx.fill();
    });
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f1e6';
    ctx.font = '700 92px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif';
    ctx.fillText(park.localName, w * (mirrored ? 0.36 : 0.64), 136, 1180);
  });
  ring(parent, fair.filter((seg) => !seg.battersEye && seg.x < 0), bottom, top, picture(false));
  ring(parent, fair.filter((seg) => !seg.battersEye && seg.x > 0), bottom, top, picture(true));
  ring(parent, fair.filter((seg) => seg.battersEye), bottom, top, paint(8, 8, (ctx) => {
    ctx.fillStyle = '#07140f'; // as the score's own background
    ctx.fillRect(0, 0, 8, 8);
  }));
  const height = high - low - 0.4;
  const score = new THREE.Mesh(
    new THREE.PlaneGeometry((height * 1024) / 384, height),
    new THREE.MeshBasicMaterial({ map: scoreTexture, toneMapped: false }),
  );
  const nearest = Math.max(...fair.filter((seg) => seg.battersEye).flatMap(({ a, b }) => [a, b]).map((c) => bottom(c).z));
  score.position.set(0, (low + high) / 2, nearest + 0.2);
  parent.add(score);
}

// Curved rows of lamps under the edge of the roof.
function addFloodlights(parent, park) {
  const { z: middle, radius } = park.roof;
  const lamps = [];
  const glow = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 });
  const spot = new THREE.Object3D();
  const r = radius - 20;
  // Degrees from centre field, seen from the middle of the building.
  for (const [from, to] of [[-68, -44], [-33, -11], [11, 33], [44, 68], [100, 124], [-124, -100]]) {
    for (let deg = from; deg <= to; deg += 0.75) {
      for (let row = 0; row < 3; row++) {
        const [x, z] = [r * Math.sin(deg * DEG), middle - r * Math.cos(deg * DEG)];
        spot.position.set(x, 34.4 + row * 0.95, z);
        spot.lookAt(0, 0, -30);
        spot.scale.setScalar(0.42);
        spot.updateMatrix();
        lamps.push(spot.matrix.clone());
      }
    }
    for (const f of [0.2, 0.5, 0.8]) {
      const angle = (from + (to - from) * f) * DEG;
      const halo = new THREE.Sprite(glow);
      halo.scale.set(26, 15, 1);
      halo.position.set((r - 1.5) * Math.sin(angle), 35.4, middle - (r - 1.5) * Math.cos(angle));
      parent.add(halo);
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial({ color: '#fbfdff', toneMapped: false }), lamps.length);
  lamps.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// The tall hotel next door, which shows over the rim when the roof is open.
function addHotel(parent) {
  const windows = paint(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1c2434';
    ctx.fillRect(0, 0, w, h);
    for (let y = 10; y < h; y += 14) {
      for (let x = 6; x < w; x += 16) {
        ctx.fillStyle = Math.random() < 0.3 ? ['#ffdf9e', '#ffeccb', '#e7c98d'][Math.floor(Math.random() * 3)] : '#131a28';
        ctx.fillRect(x, y, 11, 7);
      }
    }
  });
  const side = new THREE.MeshBasicMaterial({ color: '#141b29' });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(76, 143, 22), [side, side, side, side, new THREE.MeshBasicMaterial({ map: windows }), side]);
  const [deg, distance] = [17, 265];
  tower.position.set(distance * Math.sin(deg * DEG), 71.5, -distance * Math.cos(deg * DEG));
  tower.rotation.y = -deg * DEG;
  parent.add(tower);
}

// Three equal panels on steel trusses. The one behind home plate stays put, and
// the other two turn until they are stacked on it.
function addRoof(parent, park) {
  const { z: middle, radius } = park.roof;
  const skin = new THREE.MeshLambertMaterial({ color: '#4a514b', emissive: '#2b302b', side: THREE.DoubleSide });
  const steel = new THREE.MeshLambertMaterial({ color: '#8b9289', emissive: '#474d45' });
  const edge = new THREE.MeshLambertMaterial({ color: '#9aa197', emissive: '#555c53' });
  const panels = [0, -1, 1].map((turn, i) => {
    const panel = new THREE.Group(); // turns about the middle of the building
    panel.position.set(0, i * 1.1, middle);
    panel.rotation.y = turn * 2 * THIRD;
    parent.add(panel);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(roofTriangles(park, -THIRD, THIRD), 3));
    shape.translate(0, 0, -middle);
    shape.computeVertexNormals();
    panel.add(new THREE.Mesh(shape, skin));

    // Hung a little below the skin.
    const [spokes, rings] = [12, 9];
    const at = (s, r, drop = 1.2) => {
      const angle = -THIRD + (2 * THIRD * s) / spokes;
      const [x, z] = [((radius * r) / rings) * Math.sin(angle), ((radius * r) / rings) * Math.cos(angle)];
      return new THREE.Vector3(x, roofHeight(park, x, z + middle) - drop, z);
    };
    const bars = [];
    const edges = [];
    for (let r = 1; r <= rings; r++) {
      for (let s = 0; s <= spokes; s++) {
        // Fewer spokes near the middle, where they crowd together.
        if (r > 3 || s % 3 === 0) (s % spokes ? bars : edges).push([at(s, r - 1), at(s, r)]);
        if (s === spokes) continue;
        bars.push([at(s, r), at(s + 1, r)]);
        if (r > 3) bars.push((s + r) % 2 ? [at(s, r - 1), at(s + 1, r)] : [at(s + 1, r - 1), at(s, r)]);
      }
    }
    addBars(panel, steel, 0.2, bars);
    addBars(panel, edge, 0.6, edges);
    return { panel, turn };
  });

  let open = 0; // from 0 to 1
  let opening = false;
  const place = () => {
    const eased = open * open * (3 - 2 * open);
    for (const { panel, turn } of panels) panel.rotation.y = turn * 2 * THIRD * (1 - eased);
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
