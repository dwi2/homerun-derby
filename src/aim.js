import * as THREE from 'three';
import { BAT_PROFILE, batLean } from './bat.js';
import { CONFIG } from './config.js';

// The strike zone outline, and the bat-shaped cursor used in Aim mode.
export function createAim(scene, camera) {
  const { halfWidth, bottom, top } = CONFIG.zone;
  const group = new THREE.Group();
  scene.add(group);

  // Drawn over everything so the batter never hides them.
  const overlay = (color, opacity) =>
    new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
  const add = (parent, geometry, material, x = 0, y = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, 0);
    mesh.renderOrder = 10;
    parent.add(mesh);
    return mesh;
  };

  const line = overlay('#ffffff', 0.55);
  const height = top - bottom;
  const middle = (top + bottom) / 2;
  for (const side of [-1, 1]) {
    add(group, new THREE.PlaneGeometry(0.008, height), line, side * halfWidth, middle);
    add(group, new THREE.PlaneGeometry(halfWidth * 2, 0.008), line, 0, middle + (side * height) / 2);
  }

  // A whole bat, pointing +x, with the sweet spot (the dot) at its origin.
  const sweetSpot = CONFIG.bat.length - CONFIG.bat.sweetSpotFromEnd;
  const edge = (sign) => BAT_PROFILE.map(([radius, y]) => new THREE.Vector2(y - sweetSpot, sign * radius));
  const outline = new THREE.Shape([...edge(-1), ...edge(1).reverse()]);
  const cursor = new THREE.Group();
  group.add(cursor);
  add(cursor, new THREE.ShapeGeometry(outline), overlay('#ffc93c', 0.55));
  add(cursor, new THREE.CircleGeometry(0.016, 20), overlay('#ffffff', 0.95)).renderOrder = 11;

  const raycaster = new THREE.Raycaster();
  const platePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const point = new THREE.Vector3();

  // Where a screen position lands on the upright plane above the plate.
  function cursorAt(clientX, clientY) {
    raycaster.setFromCamera(
      new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2),
      camera,
    );
    if (!raycaster.ray.intersectPlane(platePlane, point)) return { x: 0, y: middle };
    return { x: point.x, y: point.y };
  }

  return {
    cursorAt,
    update({ showZone, showCursor }, clientX, clientY, bats) {
      group.visible = showZone;
      cursor.visible = showCursor;
      if (!showCursor) return;
      const at = cursorAt(clientX, clientY);
      const side = bats === 'left' ? -1 : 1;
      cursor.position.set(at.x, at.y, 0);
      cursor.scale.x = side;
      cursor.rotation.z = -side * batLean(at, bats);
    },
  };
}
