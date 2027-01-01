import * as THREE from 'three';
import { addBars } from './bars.js';
import { behind, canopyBays, fieldBoxes, walkwayTriangles, wallSegments } from '../parks/ballpark.js';
import { createSurfaces } from './surfaces.js';

const STEEL = new THREE.MeshLambertMaterial({ color: '#8a949c', emissive: '#1d2226' });
const WHITE = '#dfe4e6';
const RIM = '#8f999f';
const DARK = '#2b3338';
const ORANGE = '#dd5a26';

const point = ({ x, y, z }) => new THREE.Vector3(x, y, z);

// What only Asia-Pacific Stadium has: the steel frame round the roof, the white
// wall that closes the outfield off, and the lattice legs under the big screen.
export function addTainan(parent, park) {
  addRoofFrame(parent, park);
  addBack(parent, park);
  addOuterWall(parent, park);
  addScreenLegs(parent, park);
}

// A truss along the front edge of the roof, ribs on top of it, and a lattice
// that leans out from the building to the back edge.
function addRoofFrame(parent, park) {
  const { from, to, height, tilt } = park.canopy;
  const upper = park.stands[2];
  const foot = upper.foul.gap + upper.depth + 0.6;
  const chords = [];
  const braces = [];
  for (const bay of canopyBays(park)) {
    const at = (u, out, y) => point(bay.at(u, out, y));
    const front = height + tilt;
    // Two triangles of bracing in each bay.
    for (const [u, v] of [[0, 0.5], [0.5, 1]]) {
      const middle = (u + v) / 2;
      for (const y of [front + 0.1, front + 2.4]) chords.push([at(u, from, y), at(v, from, y)]);
      braces.push([at(u, from, front + 0.1), at(middle, from, front + 2.4)], [at(middle, from, front + 2.4), at(v, from, front + 0.1)]);
      chords.push([at(u, to, height), at(v, to, height)]);
      braces.push([at(u, foot, 9), at(middle, to, height)], [at(middle, to, height), at(v, foot, 9)]);
    }
    chords.push([at(0, from, front + 2.4), at(0, to, height + 1.2)], [at(0, to, height + 1.2), at(0, foot, 9)]);
    // Zigzag between each rib and the roof.
    for (let i = 0; i < 5; i++) {
      const along = (f, lift) => at(0, from + (to - from) * f, front - tilt * f + lift);
      braces.push([along(i / 5, 0), along((i + 0.5) / 5, 2 - (i + 0.5) / 6)], [along((i + 0.5) / 5, 2 - (i + 0.5) / 6), along((i + 1) / 5, 0)]);
    }
  }
  addBars(parent, STEEL, 0.24, chords);
  addBars(parent, STEEL, 0.12, braces);
}

// The orange band that shows between the last row and the roof, and the white
// fins that stand against the back of the building.
function addBack(parent, park) {
  const upper = park.stands[2];
  const back = upper.foul.gap + upper.depth;
  const top = upper.foul.startHeight + upper.rise;
  const surfaces = createSurfaces();
  canopyBays(park).forEach((bay, i) => {
    const wall = (low, high, color) => surfaces.quad(bay.at(0, back, low), bay.at(1, back, low), bay.at(1, back, high), bay.at(0, back, high), color);
    wall(top + 1.1, top + 3, ORANGE);
    if (i % 2) return;
    surfaces.quad(bay.at(0, back, 0), bay.at(0, back + 3.5, 0), bay.at(0, back + 2, 15), bay.at(0, back, 15), WHITE);
  });
  surfaces.addTo(parent);
}

function addOuterWall(parent, park) {
  const { out, height } = park.outerWall;
  const [outfield] = park.stands;
  const segments = wallSegments(park).filter((seg) => !seg.foul);
  const surfaces = createSurfaces();
  const at = (distance, y) => (corner) => behind(corner, distance, y);
  const seatsEnd = outfield.fair.gap + outfield.depth;
  surfaces.strip(segments, at(out, 3.2), at(out, height), WHITE);
  surfaces.strip(segments, at(out, 0), at(out, 3.2), DARK);
  // The rim hangs over the wall, with a low parapet.
  surfaces.strip(segments, at(out, height), at(out + 2.2, height + 0.5), RIM);
  surfaces.strip(segments, at(out, height - 0.9), at(out + 2.2, height + 0.5), RIM);
  surfaces.strip(segments, at(out, height), at(out, height + 0.9), RIM);
  // Close the ends by the poles.
  for (const corner of [segments[0].a, segments.at(-1).b]) {
    const p = (distance, y) => behind(corner, distance, y);
    surfaces.quad(p(outfield.fair.gap, 0), p(seatsEnd, 0), p(seatsEnd, height), p(outfield.fair.gap, outfield.fair.startHeight), WHITE);
    surfaces.quad(p(seatsEnd, 0), p(out, 0), p(out, height), p(seatsEnd, height), WHITE);
  }
  surfaces.addTo(parent);

  const walkway = new THREE.BufferGeometry();
  walkway.setAttribute('position', new THREE.Float32BufferAttribute(walkwayTriangles(park), 3));
  walkway.computeVertexNormals();
  parent.add(new THREE.Mesh(walkway, new THREE.MeshLambertMaterial({ color: RIM, side: THREE.DoubleSide })));
}

// Two ladders of steel, just behind the plain posts.
function addScreenLegs(parent, park) {
  const { screen } = fieldBoxes(park);
  const group = new THREE.Group();
  group.position.set(screen.x, 0, screen.z);
  group.rotation.y = screen.yaw;
  parent.add(group);
  const bars = [];
  const bottom = screen.y - screen.height / 2;
  for (const side of [-1, 1]) {
    const [left, right] = [-1.6, 1.6].map((x) => side * screen.width * 0.27 + x);
    const at = (x, y) => new THREE.Vector3(x, y, -0.8);
    for (const x of [left, right]) bars.push([at(x, 0), at(x, bottom + 1)]);
    for (let y = 1.5; y < bottom; y += 1.5) bars.push([at(left, y), at(right, y)]);
  }
  addBars(group, STEEL, 0.16, bars);
}
