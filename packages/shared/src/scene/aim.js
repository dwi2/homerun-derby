import * as THREE from 'three';
import { BAT_PROFILE, batLean, withinReach } from '../rules/bat.js';
import { CONFIG } from '../config.js';

// Draws the cursor's bat and dot thicker than a real bat, so they are easy to see.
// Only for looks: contact never uses it.
const CURSOR_THICKNESS = 1.5;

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
  const edge = (sign) => BAT_PROFILE.map(([radius, y]) => new THREE.Vector2(y - sweetSpot, sign * radius * CURSOR_THICKNESS));
  const outline = new THREE.Shape([...edge(-1), ...edge(1).reverse()]);
  const cursor = new THREE.Group();
  group.add(cursor);
  add(cursor, new THREE.ShapeGeometry(outline), overlay('#ffc93c', 0.55));
  add(cursor, new THREE.CircleGeometry(0.016 * CURSOR_THICKNESS, 28), overlay('#ffffff', 0.95)).renderOrder = 11;

  // Where the ball crossed, shown after a miss or a pitch let go.
  const crossed = new THREE.Group();
  group.add(crossed);
  add(crossed, new THREE.CircleGeometry(CONFIG.ball.radius, 28), overlay('#ffffff', 1)).renderOrder = 12;
  add(crossed, new THREE.RingGeometry(CONFIG.ball.radius, CONFIG.ball.radius + 0.014, 28), overlay('#e8402f', 1)).renderOrder = 12;

  const raycaster = new THREE.Raycaster();
  const platePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const point = new THREE.Vector3();

  // Where a screen position puts the bat, on the upright plane above the plate.
  function cursorAt(clientX, clientY) {
    raycaster.setFromCamera(
      new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2),
      camera,
    );
    if (!raycaster.ray.intersectPlane(platePlane, point)) return { x: 0, y: middle };
    return withinReach(point);
  }

  return {
    cursorAt,
    // bat and ball: points over the plate to draw at, or null to hide.
    update({ showZone, bat, ball }, bats) {
      group.visible = showZone;
      cursor.visible = Boolean(bat);
      crossed.visible = Boolean(ball);
      if (ball) crossed.position.set(ball.x, ball.y, 0);
      if (!bat) return;
      const side = bats === 'left' ? -1 : 1;
      cursor.position.set(bat.x, bat.y, 0);
      cursor.scale.x = side;
      cursor.rotation.z = -side * batLean(bat, bats);
    },
  };
}
