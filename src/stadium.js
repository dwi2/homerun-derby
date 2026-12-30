import * as THREE from 'three';
import { CONFIG, DEG, FT } from './config.js';
import { standsAt, standsPoint, wallOutline, wallSegments } from './ballpark.js';
import { createCrowd } from './crowd.js';
import { createDugouts } from './dugout.js';
import { fenceDistance, polePosition, sprayDeg } from './field.js';
import { glowTexture, paint, speckle } from './textures.js';

const BASE_PATH = 27.43; // 90 ft
const FIELD_SIZE = 260; // metres covered by the painted ground
const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 });

export function createStadium(scene, units) {
  addSky(scene);
  const keyLight = addLights(scene);
  addGround(scene);
  addFence(scene, units);
  addStands(scene);
  addBattersEye(scene);
  addTowers(scene);
  const crowd = createCrowd(scene);
  const teams = createDugouts(scene);
  const showScore = addScoreboard(scene, units);

  return {
    showScore,
    dropShadows() {
      keyLight.castShadow = false;
    },
    celebrate() {
      crowd.cheer();
      teams.celebrate();
    },
    update(dt) {
      crowd.update(dt);
      teams.update(dt);
    },
  };
}

function addSky(scene) {
  const texture = paint(16, 512, (ctx, w, h) => {
    const fade = ctx.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#050a18');
    fade.addColorStop(0.35, '#0e1c3a');
    fade.addColorStop(0.5, '#33426b');
    fade.addColorStop(1, '#33426b');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 24),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false, toneMapped: false }),
  );
  scene.add(dome);

  const stars = [];
  for (let i = 0; i < 700; i++) {
    const angle = Math.random() * Math.PI * 2;
    const up = 0.15 + Math.random() * 0.85;
    const flat = Math.sqrt(1 - up * up);
    stars.push(480 * flat * Math.cos(angle), 480 * up, 480 * flat * Math.sin(angle));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.7 })));
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#c9dcff', '#4b6a40', 1.25));

  // Only this one casts shadows, and only around the infield, to keep it cheap.
  const key = new THREE.DirectionalLight('#fff4dc', 2.2);
  key.position.set(18, 40, 14);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 26, bottom: -14, near: 1, far: 90 });
  key.shadow.normalBias = 0.02;
  key.target.position.set(0, 0, -8);
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight('#dbe6ff', 0.9);
  fill.position.set(-60, 50, 40);
  scene.add(fill);
  return key;
}

function addGround(scene) {
  const texture = paint(4096, 4096, (ctx, size) => {
    const scale = size / FIELD_SIZE;
    // From here on, draw in metres with home plate at the origin.
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#2f7034';
    ctx.fillRect(-FIELD_SIZE / 2, -FIELD_SIZE / 2, FIELD_SIZE, FIELD_SIZE);
    // Mown stripes, crossing at right angles.
    for (const turn of [45, -45]) {
      ctx.save();
      ctx.rotate(turn * DEG);
      ctx.fillStyle = '#6db35a30';
      for (let x = -FIELD_SIZE; x < FIELD_SIZE; x += 13) ctx.fillRect(x, -FIELD_SIZE, 6.5, FIELD_SIZE * 2);
      ctx.restore();
    }

    // Warning track, just inside the wall.
    ctx.strokeStyle = '#94643e';
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (const corner of wallOutline()) ctx.lineTo(corner.x, corner.z);
    ctx.closePath();
    ctx.stroke();

    // On-deck circles, and the coaches' boxes beside first and third.
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#94643e';
      ctx.beginPath();
      ctx.arc(side * 11, 4.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(side * 45 * DEG);
      ctx.strokeStyle = '#f4f4ee';
      ctx.lineWidth = 0.12;
      ctx.strokeRect(side > 0 ? 4.6 : -7.6, -BASE_PATH - 3, 3, 6);
      ctx.restore();
    }

    // Infield dirt, then the grass square inside the bases.
    const infield = new Path2D();
    infield.moveTo(0, 2);
    infield.arc(0, -18.44, 29, 0.28, Math.PI - 0.28, true);
    infield.closePath();
    ctx.fillStyle = '#94643e';
    ctx.fill(infield);
    ctx.save();
    ctx.rotate(-45 * DEG);
    ctx.beginPath();
    ctx.roundRect(1.6, -BASE_PATH + 1.6, BASE_PATH - 3.2, BASE_PATH - 3.2, 3);
    ctx.clip();
    ctx.fillStyle = '#2f7034';
    ctx.fillRect(0, -BASE_PATH, BASE_PATH, BASE_PATH);
    ctx.fillStyle = '#6db35a40';
    for (let x = 0; x < BASE_PATH; x += 5) ctx.fillRect(x, -BASE_PATH, 2.5, BASE_PATH);
    ctx.restore();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    speckle(ctx, size, size, 160000, ['#0000000f', '#ffffff0d']);
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(FIELD_SIZE, FIELD_SIZE),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const dirt = paint(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#94643e';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 9000, ['#5d3b2140', '#c9986630', '#00000022']);
  });
  const dirtMaterial = new THREE.MeshStandardMaterial({ map: dirt, roughness: 1 });
  const home = new THREE.Mesh(new THREE.CircleGeometry(4, 64), dirtMaterial);
  home.rotation.x = -Math.PI / 2;
  home.position.y = 0.01;
  home.receiveShadow = true;
  const mound = new THREE.Mesh(new THREE.SphereGeometry(8, 48, 16, 0, Math.PI * 2, 0, 0.34), dirtMaterial);
  mound.position.set(0, 0.25 - 8, -18.44);
  mound.receiveShadow = true;
  scene.add(home, mound);

  const white = matte('#f4f4ee');
  const chalk = (x, z, width, length, turn = 0) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(width, length), white);
    line.rotation.set(-Math.PI / 2, 0, turn);
    line.position.set(x, 0.02, z);
    line.receiveShadow = true;
    scene.add(line);
  };
  for (const side of [-1, 1]) {
    const length = fenceDistance(45) - 2.2;
    const middle = (2.2 + length / 2) * Math.SQRT1_2;
    chalk(side * middle, -middle, 0.1, length, -side * 45 * DEG);
    // Batter's boxes: 4 ft by 6 ft, 6 inches off the plate.
    const inner = 0.216 + 0.15;
    chalk(side * inner, 0, 0.06, 1.83);
    chalk(side * (inner + 1.22), 0, 0.06, 1.83);
    chalk(side * (inner + 0.61), -0.915, 1.28, 0.06);
    chalk(side * (inner + 0.61), 0.915, 1.28, 0.06);
  }

  const outline = [[-0.216, -0.216], [0.216, -0.216], [0.216, 0], [0, 0.216], [-0.216, 0]];
  const plate = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)))),
    white,
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.025;
  plate.receiveShadow = true;
  scene.add(plate);

  const corner = BASE_PATH * Math.SQRT1_2;
  for (const [x, z] of [[corner, -corner], [0, -2 * corner], [-corner, -corner]]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.38), white);
    base.position.set(x, 0.05, z);
    base.rotation.y = 45 * DEG;
    scene.add(base);
  }
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.04, 0.15), white);
  rubber.position.set(0, 0.26, -18.44);
  scene.add(rubber);
}

function addFence(scene, units) {
  const { poleHeight } = CONFIG.fence;
  const padding = matte('#17503a');
  const trim = new THREE.MeshBasicMaterial({ color: '#e8b93a' });
  for (const seg of wallSegments()) {
    const { height } = seg;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(seg.length + 0.05, height, 0.6), padding);
    wall.position.set(seg.x + seg.out.x * 0.3, height / 2, seg.z + seg.out.z * 0.3);
    wall.rotation.y = seg.yaw;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(seg.length + 0.05, 0.12, 0.64), trim);
    cap.position.set(wall.position.x, height, wall.position.z);
    cap.rotation.y = seg.yaw;
    scene.add(wall, cap);
  }

  // Distance signs, flat against the nearest wall panel.
  const panels = wallSegments().filter((seg) => !seg.foul).map((seg) => ({ ...seg, deg: sprayDeg(seg) }));
  for (const deg of [-42, -22, 0, 22, 42]) {
    const distance = fenceDistance(deg);
    const panel = panels.reduce((a, b) => (Math.abs(b.deg - deg) < Math.abs(a.deg - deg) ? b : a));
    const texture = paint(256, 128, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 104px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(units.length(distance / FT), 128, 102);
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 2),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }),
    );
    sign.position.set(panel.x - panel.out.x * 0.05, 1.5, panel.z - panel.out.z * 0.05);
    sign.rotation.y = panel.yaw;
    scene.add(sign);
  }

  for (const side of [-1, 1]) {
    const { x, z } = polePosition(side);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, poleHeight),
      new THREE.MeshBasicMaterial({ color: '#ffd23c' }),
    );
    pole.position.set(x, poleHeight / 2, z);
    scene.add(pole);
  }
}

function addStands(scene) {
  const { rows, rise } = CONFIG.stands;
  const outline = wallOutline();

  // Joins two lines that run right round the park into one surface.
  // Each line is a function from a wall corner to a point.
  function strip(lower, upper, color, basic = false) {
    const points = [];
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length];
      const [p, q, r, s] = [lower(a), lower(b), upper(b), upper(a)];
      for (const v of [p, q, r, p, r, s]) points.push(v.x, v.y, v.z);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    const Material = basic ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    scene.add(new THREE.Mesh(geometry, new Material({ color, side: THREE.DoubleSide })));
  }

  const step = rise / rows;
  for (let row = 0; row < rows; row++) {
    const front = row / rows;
    const back = (row + 1) / rows;
    strip((c) => standsPoint(c, front, 0, -step), (c) => standsPoint(c, front), '#3b5286');
    strip((c) => standsPoint(c, front), (c) => standsPoint(c, back, 0, -step), '#5d6880');
  }

  // Front of the stands, with a lit ribbon along the top.
  const ground = (c) => ({ ...standsPoint(c, 0), y: 0 });
  strip(ground, (c) => standsPoint(c, 0, 0, 0.55), '#232b3b');
  strip((c) => standsPoint(c, 0, -0.06, 0.1), (c) => standsPoint(c, 0, -0.06, standsAt(c).startHeight > 2 ? 0.8 : 0.4), '#3f74d6', true);
  // Back wall and roof.
  strip((c) => standsPoint(c, 1, 0, -1), (c) => standsPoint(c, 1, 0, 7), '#44506b');
  strip((c) => standsPoint(c, 1, 0, 7), (c) => standsPoint(c, 1, -7.5, 7.6), '#2d3850');
}

// A plain dark cover over the centre-field seats, so the pitch stands out.
function addBattersEye(scene) {
  const points = [];
  for (const { a, b } of wallSegments().filter((seg) => seg.battersEye)) {
    // A front lip, tall enough to hide the lit ribbon, then a slope just above the seats.
    const lines = [[0, -0.1, 0], [0, -0.1, 0.85], [1, 0, 0.1]];
    for (let i = 0; i < 2; i++) {
      const [p, q] = [a, b].map((c) => standsPoint(c, ...lines[i]));
      const [s, r] = [a, b].map((c) => standsPoint(c, ...lines[i + 1]));
      for (const v of [p, q, r, p, r, s]) points.push(v.x, v.y, v.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#0f2a20', side: THREE.DoubleSide })));
}

function addTowers(scene) {
  const steel = matte('#5a6478');
  const lamp = new THREE.MeshBasicMaterial({ color: '#fffbe9', toneMapped: false });
  const glow = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
  for (const deg of [-82, -50, -24, 24, 50, 82]) {
    // Just behind the back row, at the wall corner nearest this angle.
    const corner = wallOutline().reduce((a, b) => (Math.abs(sprayDeg(b) - deg) < Math.abs(sprayDeg(a) - deg) ? b : a));
    const spot = standsPoint(corner, 1, 3);
    const tower = new THREE.Group();
    tower.position.set(spot.x, 0, spot.z);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 46), steel);
    mast.position.y = 23;
    const rack = new THREE.Mesh(new THREE.BoxGeometry(13, 7, 0.6), steel);
    rack.position.y = 47;
    tower.add(mast, rack);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), lamp);
        bulb.position.set((col - 3) * 1.75, 47 + (row - 1.5) * 1.65, 0.35);
        tower.add(bulb);
      }
    }
    const halo = new THREE.Sprite(glow);
    halo.scale.set(46, 34, 1);
    halo.position.set(0, 47, 1.5);
    tower.add(halo);
    tower.rotation.y = Math.atan2(-tower.position.x, -tower.position.z);
    scene.add(tower);
  }
}

function addScoreboard(scene, units) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function showScore(round) {
    ctx.fillStyle = '#07140f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc93c';
    ctx.font = '700 84px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('HOME RUN DERBY', 512, 96);
    const cells = [['HOMERS', round?.homers ?? 0], ['OUTS', round?.outs ?? 0], [`LONGEST (${units.lengthName})`, units.length(round?.longestFt ?? 0)]];
    cells.forEach(([name, value], i) => {
      const x = 190 + i * 322;
      ctx.fillStyle = '#f4f1e6';
      ctx.font = '700 150px "Arial Narrow", Arial, sans-serif';
      ctx.fillText(value, x, 276);
      ctx.font = '400 46px "Arial Narrow", Arial, sans-serif';
      ctx.fillText(name, x, 344);
    });
    texture.needsUpdate = true;
  }
  showScore();

  const { depth, rise } = CONFIG.stands;
  const { gap, startHeight } = CONFIG.stands.fair;
  const z = -(fenceDistance(0) + gap + depth + 1);
  const y = startHeight + rise + 15;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(42, 17, 1.5), matte('#1a2232'));
  frame.position.set(0, y, z);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(40, 15), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(0, y, z + 0.8);
  scene.add(frame, screen);
  return showScore;
}
