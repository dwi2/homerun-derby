import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// Round bars between pairs of points, all in one draw call. bars: [[p, q], ...]
export function addBars(parent, material, radius, bars) {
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
