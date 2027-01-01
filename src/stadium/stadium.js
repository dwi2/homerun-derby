import * as THREE from 'three';
import { DEG, FT } from '../config.js';
import { bankSegments, foulDistance, standsAt, standsPoint, wallOutline, wallSegments } from '../parks/ballpark.js';
import { createCrowd } from './crowd.js';
import { createDugouts } from './dugout.js';
import { fenceDistance, polePosition, sprayDeg } from '../parks/field.js';
import { battingStats } from '../rules/game.js';
import { addGrandstand } from './grandstand.js';
import { addEsCon } from './escon.js';
import { addPayPayDome } from './paypaydome.js';
import { createSurfaces } from './surfaces.js';
import { addTaichung } from './taichung.js';
import { addTainan } from './tainan.js';
import { glowTexture, paint, speckle } from '../scene/textures.js';
import { percent } from '../ui/units.js';

const BASE_PATH = 27.43; // 90 ft
const FIELD_SIZE = 260; // metres covered by the painted ground
const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 });

// Draws whichever park is showing. The sky and lights are shared, so the ball
// is as easy to see in all of them.
export function createStadium(scene, units, text) {
  addSky(scene);
  const keyLight = addLights(scene);
  const paintGround = addGround(scene);
  const score = createScore(units, text.board);
  const built = new Map();
  let showing = null;

  // Built the first time it is shown, then kept.
  function build(park, visitors) {
    const group = new THREE.Group();
    scene.add(group);
    addField(group, park);
    addFence(group, park, units);
    addStands(group, park);
    let animate = () => {};
    let roof = null;
    if (park.canopy) {
      animate = addGrandstand(group, park, score.texture);
      if (park.id === 'taichung') addTaichung(group, park);
      if (park.id === 'tainan') addTainan(group, park);
    } else if (park.id === 'es-con') {
      roof = addEsCon(group, park, score.texture);
      animate = roof.update;
    } else if (park.roof) {
      roof = addPayPayDome(group, park, score.texture);
      animate = roof.update;
      addSeatCover(group, park);
    } else {
      addRoof(group, park);
      addSeatCover(group, park);
      addTowers(group, park);
      addScoreboard(group, park, score.texture);
    }
    return { group, animate, roof, crowd: createCrowd(group, park), teams: createDugouts(group, park, visitors) };
  }

  return {
    // visitors: what the team in the left-field dugout wears.
    show(park, visitors) {
      if (!built.has(park)) built.set(park, build(park, visitors));
      const next = built.get(park);
      next.teams.dressVisitors(visitors);
      if (next === showing) return;
      if (showing) showing.group.visible = false;
      showing = next;
      showing.group.visible = true;
      paintGround(park);
    },
    // Opens the roof, for a park that has one. Shut it again before the next round.
    openRoof(atOnce) {
      showing.roof?.open(atOnce);
    },
    roofIsOpen: () => Boolean(showing.roof?.isOpen()),
    closeRoof() {
      showing.roof?.close();
    },
    showScore: score.show,
    dropShadows() {
      keyLight.castShadow = false;
    },
    celebrate() {
      showing.crowd.cheer();
      showing.teams.celebrate();
    },
    update(dt) {
      showing.crowd.update(dt);
      showing.teams.update(dt);
      showing.animate(dt);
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

// One canvas for every park, repainted when the park changes, because it is
// too big for a phone to hold several.
function addGround(scene) {
  const size = 4096;
  const texture = paint(size, size, () => {});
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(FIELD_SIZE, FIELD_SIZE),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  return (park) => {
    const ctx = texture.image.getContext('2d');
    const { grass, stripes, dirt, outside } = park.colors;
    ctx.save();
    const scale = size / FIELD_SIZE;
    // From here on, draw in metres with home plate at the origin.
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);

    ctx.fillStyle = grass;
    ctx.fillRect(-FIELD_SIZE / 2, -FIELD_SIZE / 2, FIELD_SIZE, FIELD_SIZE);
    // Mown stripes, crossing at right angles.
    for (const turn of park.turf ? [] : [45, -45]) {
      ctx.save();
      ctx.rotate(turn * DEG);
      ctx.fillStyle = `${stripes}30`;
      for (let x = -FIELD_SIZE; x < FIELD_SIZE; x += 13) ctx.fillRect(x, -FIELD_SIZE, 6.5, FIELD_SIZE * 2);
      ctx.restore();
    }

    if (outside) {
      // Everything beyond the wall.
      ctx.beginPath();
      ctx.rect(-FIELD_SIZE / 2, -FIELD_SIZE / 2, FIELD_SIZE, FIELD_SIZE);
      wallOutline(park).forEach((corner, i) => (i ? ctx.lineTo(corner.x, corner.z) : ctx.moveTo(corner.x, corner.z)));
      ctx.closePath();
      ctx.fillStyle = outside;
      ctx.fill('evenodd');
    }

    // Warning track, just inside the wall.
    ctx.strokeStyle = dirt;
    ctx.lineWidth = 9;
    ctx.beginPath();
    // Turf runs right up to the side walls.
    for (const corner of wallOutline(park).filter((c) => !park.turf || !c.foul)) ctx.lineTo(corner.x, corner.z);
    if (!park.turf) ctx.closePath();
    ctx.stroke();

    // On-deck circles, and the coaches' boxes beside first and third.
    for (const side of [-1, 1]) {
      ctx.fillStyle = dirt;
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

    if (park.turf) paintCutouts(ctx, dirt);
    else paintInfield(ctx, park.colors);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    speckle(ctx, size, size, 160000, ['#0000000f', '#ffffff0d']);
    ctx.restore();
    texture.needsUpdate = true;
  };
}

// Infield dirt, then the grass square inside the bases.
function paintInfield(ctx, { grass, stripes, dirt }) {
  const infield = new Path2D();
  infield.moveTo(0, 2);
  infield.arc(0, -18.44, 29, 0.28, Math.PI - 0.28, true);
  infield.closePath();
  ctx.fillStyle = dirt;
  ctx.fill(infield);
  ctx.save();
  ctx.rotate(-45 * DEG);
  ctx.beginPath();
  ctx.roundRect(1.6, -BASE_PATH + 1.6, BASE_PATH - 3.2, BASE_PATH - 3.2, 3);
  ctx.clip();
  ctx.fillStyle = grass;
  ctx.fillRect(0, -BASE_PATH, BASE_PATH, BASE_PATH);
  ctx.fillStyle = `${stripes}40`;
  for (let x = 0; x < BASE_PATH; x += 5) ctx.fillRect(x, -BASE_PATH, 2.5, BASE_PATH);
  ctx.restore();
}

// On turf: dirt round each base, and a line where the infield would end.
function paintCutouts(ctx, dirt) {
  ctx.strokeStyle = '#f4f4ee';
  ctx.lineWidth = 0.1;
  ctx.beginPath();
  ctx.arc(0, -18.44, 29, -0.32, Math.PI + 0.32, true);
  ctx.stroke();

  const b = BASE_PATH;
  const first = [[b - 4.5, 1], [b - 4.5, -1.5], [b - 2, -4], [b + 1.5, -4], [b + 1.5, 1]];
  const second = [[b - 4, -b - 1.5], [b + 1.5, -b - 1.5], [b + 1.5, -b + 4], [b - 1.5, -b + 4], [b - 4, -b + 1.5]];
  const third = first.map(([x, y]) => [-y, -x]);
  ctx.save();
  ctx.rotate(-45 * DEG);
  ctx.fillStyle = dirt;
  for (const base of [first, second, third]) {
    ctx.beginPath();
    for (const [x, y] of base) ctx.lineTo(x, y);
    ctx.fill();
  }
  ctx.restore();
}

function addField(scene, park) {
  const dirt = paint(512, 512, (ctx, w, h) => {
    ctx.fillStyle = park.colors.dirt;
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
    const length = fenceDistance(park, side * 45) - 2.2;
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

function addFence(scene, park, units) {
  const { poleHeight, padding: solid } = park.fence;
  const net = new THREE.MeshBasicMaterial({ color: '#0d1512', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const padding = matte(park.colors.wall);
  const trim = new THREE.MeshBasicMaterial({ color: park.colors.wallTop });
  for (const seg of wallSegments(park)) {
    const { height } = seg;
    const netted = solid && !seg.foul && !seg.battersEye;
    const box = netted ? solid : height;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(seg.length + 0.05, box, 0.6), padding);
    wall.position.set(seg.x + seg.out.x * 0.3, box / 2, seg.z + seg.out.z * 0.3);
    wall.rotation.y = seg.yaw;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(seg.length + 0.05, 0.12, 0.64), trim);
    cap.position.set(wall.position.x, height, wall.position.z);
    cap.rotation.y = seg.yaw;
    scene.add(wall, cap);
    if (netted) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(seg.length, height - solid), net);
      mesh.position.set(wall.position.x, (height + solid) / 2, wall.position.z);
      mesh.rotation.y = seg.yaw;
      scene.add(mesh);
    }
  }

  // Distance signs, flat against the nearest wall panel.
  const panels = wallSegments(park).filter((seg) => !seg.foul).map((seg) => ({ ...seg, deg: sprayDeg(seg) }));
  for (const deg of park.signs.at) {
    // At the poles, the distance down the line itself, if that is what the park shows.
    const distance = fenceDistance(park, park.signs.linesAtPoles && Math.abs(deg) > 40 ? Math.sign(deg) * 45 : deg);
    const panel = panels.reduce((a, b) => (Math.abs(b.deg - deg) < Math.abs(a.deg - deg) ? b : a));
    const texture = paint(256, 128, (ctx) => {
      ctx.fillStyle = park.colors.signs;
      ctx.font = '700 104px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(units.length(distance / FT), 128, 102);
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(park.signs.width, park.signs.width / 2),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }),
    );
    sign.position.set(panel.x - panel.out.x * 0.05, park.signs.y, panel.z - panel.out.z * 0.05);
    sign.rotation.y = panel.yaw;
    scene.add(sign);
  }

  for (const side of [-1, 1]) {
    const { x, z } = polePosition(park, side);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, poleHeight),
      new THREE.MeshBasicMaterial({ color: park.colors.pole }),
    );
    pole.position.set(x, poleHeight / 2, z);
    scene.add(pole);
  }
}

function addStands(scene, park) {
  const surfaces = createSurfaces();
  for (const bank of park.stands) {
    const { rows, rise, steps, band } = bank;
    const segments = bankSegments(park, bank);
    const at = (...spot) => (c) => standsPoint(bank, c, ...spot);
    const step = rise / rows;
    for (let row = 0; row < rows; row++) {
      const front = row / rows;
      const back = (row + 1) / rows;
      segments.forEach((seg, i) => {
        surfaces.strip([seg], at(front, 0, -step), at(front), band?.rows.includes(row) ? band.color : seatColor(bank, seg, i));
      });
      surfaces.strip(segments, at(front), at(back, 0, -step), steps);
    }
    // Front of the stands, down to the ground.
    if (!bank.deck) surfaces.strip(segments, (c) => ({ ...standsPoint(bank, c, 0, -0.06), y: 0 }), at(0, -0.06, 0.55), bank.front ?? '#232b3b');
  }
  surfaces.addTo(scene);
}

// One colour, a list to take in turn, or another colour far down the lines.
function seatColor({ seats, far }, { a, b }, i) {
  if (far && Math.min(foulDistance(a), foulDistance(b)) >= far.from) return far.seats;
  return Array.isArray(seats) ? seats[i % seats.length] : seats;
}

// Derby Park's lit ribbon, back wall and roof, all the way round.
function addRoof(scene, park) {
  const [bank] = park.stands;
  const segments = wallSegments(park);
  const surfaces = createSurfaces();
  const at = (...spot) => (c) => standsPoint(bank, c, ...spot);
  surfaces.strip(segments, at(0, -0.06, 0.1), (c) => standsPoint(bank, c, 0, -0.06, standsAt(bank, c).startHeight > 2 ? 0.8 : 0.4), '#3f74d6', true);
  surfaces.strip(segments, at(1, 0, -1), at(1, 0, 7), '#44506b');
  surfaces.strip(segments, at(1, 0, 7), at(1, -7.5, 7.6), '#2d3850');
  surfaces.addTo(scene);
}

// A plain dark cover over the centre-field seats, so the pitch stands out.
function addSeatCover(scene, park) {
  const [bank] = park.stands;
  const points = [];
  for (const { a, b } of wallSegments(park).filter((seg) => seg.battersEye)) {
    // A front lip, tall enough to hide the lit ribbon, then a slope just above the seats.
    const lines = [[0, -0.1, 0], [0, -0.1, 0.85], [1, 0, 0.1]];
    for (let i = 0; i < 2; i++) {
      const [p, q] = [a, b].map((c) => standsPoint(bank, c, ...lines[i]));
      const [s, r] = [a, b].map((c) => standsPoint(bank, c, ...lines[i + 1]));
      for (const v of [p, q, r, p, r, s]) points.push(v.x, v.y, v.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#0f2a20', side: THREE.DoubleSide })));
}

function addTowers(scene, park) {
  const [bank] = park.stands;
  const steel = matte('#5a6478');
  const lamp = new THREE.MeshBasicMaterial({ color: '#fffbe9', toneMapped: false });
  const glow = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
  for (const deg of [-82, -50, -24, 24, 50, 82]) {
    // Just behind the back row, at the wall corner nearest this angle.
    const corner = wallOutline(park).reduce((a, b) => (Math.abs(sprayDeg(b) - deg) < Math.abs(sprayDeg(a) - deg) ? b : a));
    const spot = standsPoint(bank, corner, 1, 3);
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

// The picture on the big screen, wherever the park has it.
function createScore(units, text) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function show(round) {
    ctx.fillStyle = '#07140f';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc93c';
    ctx.font = `700 84px ${text.font}`;
    ctx.fillText(text.title, 512, 96, 980);
    const counts = round?.practice
      ? [[text.swings, round.swings], [text.contact, percent(battingStats(round).contactRate)]]
      : [[text.homers, round?.homers ?? 0], [text.outs, round?.outs ?? 0]];
    const cells = [...counts, [text.longest(units.lengthName), units.length(round?.longestFt ?? 0)]];
    cells.forEach(([name, value], i) => {
      const x = 190 + i * 322;
      ctx.fillStyle = '#f4f1e6';
      ctx.font = `700 150px ${text.font}`;
      ctx.fillText(value, x, 276);
      ctx.font = `400 46px ${text.font}`;
      ctx.fillText(name, x, 344, 306);
    });
    texture.needsUpdate = true;
  }
  show();
  return { texture, show };
}

function addScoreboard(scene, park, texture) {
  const [{ depth, rise, fair }] = park.stands;
  const { gap, startHeight } = fair;
  const z = -(fenceDistance(park, 0) + gap + depth + 1);
  const y = startHeight + rise + 15;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(42, 17, 1.5), matte('#1a2232'));
  frame.position.set(0, y, z);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(40, 15), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.position.set(0, y, z + 0.8);
  scene.add(frame, screen);
}
