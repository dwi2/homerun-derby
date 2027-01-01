import * as THREE from 'three';
import { behind, canopyBays, canopyTriangles, fieldBoxes, foulSegments, standsPoint, wallOutline } from '../parks/ballpark.js';
import { DEG } from '../config.js';
import { fenceDistance } from '../parks/field.js';
import { createSurfaces } from './surfaces.js';
import { glowTexture, paint } from '../scene/textures.js';

const matte = (color) => new THREE.MeshLambertMaterial({ color });
const CONCRETE = '#a9b0b4';
const WHITE = '#e9edf0';

// A big ballpark, built from its description: two decks under a scalloped roof, a
// standing batter's eye, a big screen, masts, flags and the city around it.
// Expects park.stands to be [outfield, lower deck, upper deck].
// Returns an update function for what moves.
export function addGrandstand(parent, park, scoreTexture) {
  addUpperDeck(parent, park);
  addCanopy(parent, park);
  addBattersEye(parent, park);
  addScreen(parent, park, scoreTexture);
  addMasts(parent, park);
  addSurroundings(parent, park);
  return addFlags(parent, park);
}

// items: [{x, y, z, yaw, w, h, d, color}], unit shapes stretched to size.
function instances(parent, geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const spot = new THREE.Object3D();
  const color = new THREE.Color();
  items.forEach((item, i) => {
    spot.position.set(item.x, item.y, item.z);
    spot.rotation.y = item.yaw ?? 0;
    spot.scale.set(item.w, item.h, item.d);
    spot.updateMatrix();
    mesh.setMatrixAt(i, spot.matrix);
    if (item.color) mesh.setColorAt(i, color.set(item.color));
  });
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// The walls that hold the two infield decks up, and the lit ribbon between them.
function addUpperDeck(parent, park) {
  const [, lower, upper] = park.stands;
  const segments = foulSegments(park, upper.upTo);
  const lowerSegments = foulSegments(park, lower.upTo);
  const surfaces = createSurfaces();
  const at = (out, y) => (corner) => behind(corner, out, y);
  const { gap, startHeight } = upper.foul;
  const back = gap + upper.depth;
  const lowerBack = lower.foul.gap + lower.depth;
  const top = startHeight + upper.rise;

  surfaces.strip(segments, at(gap, startHeight - 1.3), at(gap, startHeight + 0.9), WHITE);
  surfaces.strip(segments, at(gap - 0.06, startHeight - 1), at(gap - 0.06, startHeight + 0.1), park.colors.ribbon, true);
  surfaces.strip(segments, at(gap, startHeight - 1.3), at(back, startHeight - 0.6), '#7f878c');
  surfaces.strip(segments, at(lowerBack, 0), at(lowerBack, startHeight - 0.8), '#5b646b');
  // The lower deck can reach further down the lines, in the open.
  const open = lowerSegments.filter(({ a, b }) => !segments.some((s) => s.a.x === a.x && s.b.x === b.x));
  surfaces.strip(open, at(lowerBack, 0), at(lowerBack, lower.foul.startHeight + lower.rise + 1.1), CONCRETE);
  surfaces.strip(segments, at(back, 0), at(back, top + 1.1), CONCRETE);

  // Close the ends of the stands.
  const ends = (list) => {
    const corners = list.flatMap(({ a, b }) => [a, b]);
    return corners.filter((c) => corners.filter((d) => d.x === c.x && d.z === c.z).length === 1);
  };
  for (const corner of ends(lowerSegments)) {
    const p = (out, y) => behind(corner, out, y);
    surfaces.quad(p(lower.foul.gap, 0), p(lowerBack, 0), standsPoint(lower, corner, 1), standsPoint(lower, corner, 0), CONCRETE);
  }
  for (const corner of ends(segments)) {
    const p = (out, y) => behind(corner, out, y);
    surfaces.quad(p(lowerBack, 0), p(back, 0), p(back, startHeight - 0.6), p(lowerBack, startHeight - 0.9), CONCRETE);
    surfaces.quad(p(gap, startHeight - 1.3), p(back, startHeight - 0.6), p(back, top), p(gap, startHeight), WHITE);
  }
  surfaces.addTo(parent);
}

function addCanopy(parent, park) {
  const { height, tilt, from, to, arch, color = '#c9ced2', glow, lamps } = park.canopy;
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(canopyTriangles(park), 3));
  roof.computeVertexNormals();
  // The floodlights shine through the cloth, so it glows a little on both sides.
  parent.add(new THREE.Mesh(roof, new THREE.MeshLambertMaterial({ color, emissive: glow, side: THREE.DoubleSide })));

  // A white column at the back of every arch, and a beam reaching forward.
  const upper = park.stands[2];
  const out = upper.foul.gap + upper.depth + 0.4;
  const columns = [];
  const beams = new THREE.BufferGeometry();
  const lines = [];
  for (const bay of canopyBays(park)) {
    const foot = bay.at(0, out, 0);
    columns.push({ ...foot, y: height / 2, w: 0.8, h: height, d: 0.8 });
    const [p, q] = [bay.at(0, from, height + tilt - 0.15), bay.at(0, to, height - 0.15)];
    lines.push(p.x, p.y, p.z, q.x, q.y, q.z);
  }
  instances(parent, new THREE.BoxGeometry(1, 1, 1), matte(WHITE), columns);
  beams.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  parent.add(new THREE.LineSegments(beams, new THREE.LineBasicMaterial({ color: '#c3cbd1' })));

  if (lamps) {
    // Floodlights along the front edge.
    const discs = canopyBays(park).flatMap((bay) => [0.2, 0.35, 0.5, 0.65, 0.8].map((u) => {
      const spot = bay.at(u, from - 0.2, height + tilt + arch * Math.sin(u * Math.PI) - 0.5);
      return { ...spot, yaw: Math.atan2(-spot.x, -20 - spot.z), w: 0.42, h: 0.42, d: 1 };
    }));
    instances(parent, new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({ color: '#fbfdff', toneMapped: false }), discs);
  }
}

function boxMesh({ x, y, z, yaw, width, height, depth }, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  return mesh;
}

function addBattersEye(parent, park) {
  const { eye } = fieldBoxes(park);
  const { base, color, baseColor } = park.battersEye;
  parent.add(boxMesh(eye, new THREE.MeshBasicMaterial({ color })));
  // The building it stands on, just proud of it.
  const front = { ...eye, y: base / 2, height: base, z: eye.z + 0.05, width: eye.width + 1 };
  parent.add(boxMesh(front, new THREE.MeshBasicMaterial({ color: baseColor })));
}

function addScreen(parent, park, texture) {
  const { screen } = fieldBoxes(park);
  const steel = matte('#1a2230');
  const group = new THREE.Group();
  group.position.set(screen.x, 0, screen.z);
  group.rotation.y = screen.yaw;
  const local = { ...screen, x: 0, z: 0, yaw: 0 };
  group.add(boxMesh({ ...local, width: screen.width + 1, height: screen.height + 1 }, steel));
  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(screen.width, screen.height),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  picture.position.set(0, screen.y, screen.depth / 2 + 0.05);
  group.add(picture);
  const bottom = screen.y - screen.height / 2;
  for (const side of [-1, 1]) group.add(boxMesh({ ...local, x: side * screen.width * 0.35, y: bottom / 2, width: 1, height: bottom, depth: 0.8 }, steel));

  const name = paint(1024, 96, (ctx) => {
    ctx.fillStyle = '#14234a';
    ctx.fillRect(0, 0, 1024, 96);
    ctx.fillStyle = '#eef3f8';
    ctx.font = '700 64px "Avenir Next Condensed", "PingFang TC", "Noto Sans TC", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${park.localName}  ${park.screen.name}`, 512, 70, 980);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(screen.width, 2.4), new THREE.MeshBasicMaterial({ map: name, toneMapped: false }));
  sign.position.set(0, bottom - 1.6, screen.depth / 2 + 0.05);
  group.add(sign);
  parent.add(group);
}

// Floodlights on single tall masts.
function addMasts(parent, park) {
  const steel = matte('#8b949c');
  const outline = wallOutline(park);
  const lamps = [];
  const glow = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 });
  for (const deg of park.masts) {
    const angle = deg * DEG;
    const direction = (c) => Math.atan2(c.x, -c.z);
    const corner = outline.reduce((a, b) => (Math.abs(direction(b) - angle) < Math.abs(direction(a) - angle) ? b : a));
    const { x, z } = behind(corner, corner.foul ? 28 : 15, 0);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 40, 12), steel);
    mast.position.set(x, 20, z);
    const yaw = Math.atan2(-x, -z);
    const rack = boxMesh({ x, y: 42, z, yaw, width: 8.5, height: 5, depth: 0.5 }, steel);
    parent.add(mast, rack);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const across = (col - 3) * 1.15;
        lamps.push({ x: x + across * Math.cos(yaw) + 0.3 * Math.sin(yaw), y: 42 + (row - 1.5) * 1.15, z: z - across * Math.sin(yaw) + 0.3 * Math.cos(yaw), yaw, w: 0.45, h: 0.45, d: 1 });
      }
    }
    const halo = new THREE.Sprite(glow);
    halo.scale.set(36, 28, 1);
    halo.position.set(x + 1.5 * Math.sin(yaw), 42, z + 1.5 * Math.cos(yaw));
    parent.add(halo);
  }
  instances(parent, new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({ color: '#fbfdff', toneMapped: false }), lamps);
}

// Whether a tree or building can stand here without being inside something else.
function isClear(park, x, z) {
  if (park.dome && Math.hypot(x - park.dome.x, z - park.dome.z) < park.dome.width / 2 + 6) return false;
  if (park.plaza) {
    const deg = Math.atan2(x, -z) / DEG;
    const { fronts, depth } = park.plaza;
    if (deg > fronts[0][0] - 3 && deg < fronts.at(-1)[0] + 8 && Math.hypot(x, z) < fronts[0][1] + depth + 15) return false;
  }
  if (park.outerWall) {
    const deg = Math.atan2(x, -z) / DEG;
    if (Math.abs(deg) < 55 && Math.hypot(x, z) < fenceDistance(park, deg) + park.outerWall.out + 8) return false;
  }
  if (park.road) {
    const { yaw } = park.road;
    if (Math.abs((x - park.road.x) * Math.sin(yaw) + (z - park.road.z) * Math.cos(yaw)) < 24) return false;
  }
  return true;
}

// Trees round the park, then the city.
function addSurroundings(parent, park) {
  const random = (min, max) => min + (max - min) * Math.random();
  const land = new THREE.Mesh(new THREE.CircleGeometry(490, 48), new THREE.MeshBasicMaterial({ color: '#101a1c' }));
  land.rotation.x = -Math.PI / 2;
  land.position.y = -0.15;
  parent.add(land);

  const trunks = [];
  const leaves = [];
  for (let i = 0; i < 420; i++) {
    const deg = random(-150, 150);
    // Behind the outfield seats, or well clear of the stands.
    const d = Math.abs(deg) < 48 ? fenceDistance(park, deg) + random(20, 45) : random(122, 165);
    const height = random(5, 9);
    const [x, z] = [d * Math.sin(deg * DEG), -d * Math.cos(deg * DEG)];
    if (!isClear(park, x, z)) continue;
    trunks.push({ x, y: height / 2, z, w: 0.3, h: height, d: 0.3 });
    const size = random(2.6, 4.4);
    leaves.push({ x, y: height + size * 0.3, z, yaw: random(0, 6), w: size, h: size * 0.8, d: size, color: ['#1d3f2a', '#25492c', '#183524', '#2d5233'][i % 4] });
  }
  instances(parent, new THREE.CylinderGeometry(1, 1, 1, 6), matte('#3a3128'), trunks);
  instances(parent, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ flatShading: true }), leaves);

  // Apartment blocks, with some windows lit. Three patterns, so they don't all match.
  for (let pattern = 0; pattern < 3; pattern++) {
    const windows = paint(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2b3547';
      ctx.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 6; y += 14) {
        for (let x = 6; x < w - 6; x += 15) {
          ctx.fillStyle = Math.random() < 0.34 ? ['#ffdf9e', '#ffeccb', '#cfe2ff'][Math.floor(Math.random() * 3)] : '#1a2231';
          ctx.fillRect(x, y, 9, 7);
        }
      }
    });
    const blocks = [];
    for (let i = 0; i < 62; i++) {
      const angle = random(0, Math.PI * 2);
      const d = random(235, 430);
      const [x, z] = [d * Math.sin(angle), -d * Math.cos(angle)];
      if (!isClear(park, x, z)) continue;
      const height = random(16, 34) + (Math.random() < 0.3 ? random(12, 30) : 0);
      const shade = random(0.55, 1);
      blocks.push({ x, y: height / 2, z, yaw: angle + random(-0.4, 0.4), w: random(14, 30), h: height, d: random(12, 18), color: new THREE.Color(shade, shade, shade) });
    }
    instances(parent, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: windows }), blocks);
  }
}

// Flags behind the outfield seats, stirring in the breeze.
function addFlags(parent, park) {
  const steel = new THREE.MeshLambertMaterial({ color: '#c9d1d8' });
  const cloth = new THREE.MeshLambertMaterial({ color: park.flags.color, emissive: park.flags.glow, side: THREE.DoubleSide });
  const flags = [];
  for (const deg of park.flags.at) {
    const d = fenceDistance(park, deg) + 13;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 15, 8), steel);
    pole.position.set(d * Math.sin(deg * DEG), 7.5, -d * Math.cos(deg * DEG));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2, 8, 1).translate(1.6, 0, 0), cloth);
    flag.position.set(0, 6.3, 0);
    pole.add(flag);
    parent.add(pole);
    flags.push(flag);
  }
  let time = 0;
  return (dt) => {
    time += dt;
    flags.forEach((flag, n) => {
      flag.rotation.y = -0.25 + 0.12 * Math.sin(time * 0.9 + n);
      const { position } = flag.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i);
        position.setZ(i, 0.11 * x * Math.sin(time * 5 - x * 2.4 + n * 1.7));
      }
      position.needsUpdate = true;
    });
  };
}
