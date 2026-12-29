import * as THREE from 'three';
import { CONFIG, DEG } from './config.js';
import { fenceDistance, fenceSegments, polePosition } from './field.js';

const flat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 });

export function createStadium(scene) {
  scene.background = new THREE.Color('#142036');
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#3c5a35', 1.6));
  const lamp = new THREE.DirectionalLight('#fff4dc', 2.4);
  lamp.position.set(18, 40, 14);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -14, right: 14, top: 26, bottom: -14, near: 1, far: 90 });
  lamp.target.position.set(0, 0, -8);
  scene.add(lamp, lamp.target);

  addGround(scene);
  addFence(scene);

  return {
    update() {},
    celebrate() {},
  };
}

function addGround(scene) {
  const disc = (radius, color, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), flat(color));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  disc(200, '#3d7a3a', 0, 0, 0);
  disc(4, '#9a6b43', 0, 0.01, 0);

  const mound = new THREE.Mesh(new THREE.SphereGeometry(8, 48, 16, 0, Math.PI * 2, 0, 0.34), flat('#9a6b43'));
  mound.position.set(0, 0.25 - 8, -18.44);
  mound.receiveShadow = true;
  scene.add(mound);

  const plate = new THREE.Shape([
    [-0.216, -0.216], [0.216, -0.216], [0.216, 0], [0, 0.216], [-0.216, 0],
  ].map(([x, y]) => new THREE.Vector2(x, -y)));
  const plateMesh = new THREE.Mesh(new THREE.ShapeGeometry(plate), flat('#ffffff'));
  plateMesh.rotation.x = -Math.PI / 2;
  plateMesh.position.y = 0.025;
  scene.add(plateMesh);

  for (const side of [-1, 1]) {
    const length = fenceDistance(45) - 1;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.12, length), flat('#ffffff'));
    line.rotation.set(-Math.PI / 2, 0, -side * 45 * DEG);
    const mid = (1 + length / 2) * Math.SQRT1_2;
    line.position.set(side * mid, 0.03, -mid);
    scene.add(line);
  }
}

function addFence(scene) {
  const { height, poleHeight } = CONFIG.fence;
  for (const seg of fenceSegments()) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(seg.length + 0.1, height, 0.6), flat('#1d4a38'));
    wall.position.set(seg.x + seg.out.x * 0.3, height / 2, seg.z + seg.out.z * 0.3);
    wall.rotation.y = seg.yaw;
    scene.add(wall);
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
