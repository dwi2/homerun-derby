import * as THREE from 'three';

// Collects flat pieces and draws all of one colour together.
export function createSurfaces() {
  const colors = new Map();

  function points(color, glowing) {
    const key = `${color} ${glowing}`;
    if (!colors.has(key)) colors.set(key, { color, glowing, list: [] });
    return colors.get(key).list;
  }

  function quad(p, q, r, s, color, glowing = false) {
    const list = points(color, glowing);
    for (const v of [p, q, r, p, r, s]) list.push(v.x, v.y, v.z);
  }

  return {
    quad,
    // Joins two lines that follow the wall into one surface. Each line is a
    // function from a wall corner to a point.
    strip(segments, lower, upper, color, glowing) {
      for (const { a, b } of segments) quad(lower(a), lower(b), upper(b), upper(a), color, glowing);
    },
    addTo(parent) {
      for (const { color, glowing, list } of colors.values()) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
        geometry.computeVertexNormals();
        const Material = glowing ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
        parent.add(new THREE.Mesh(geometry, new Material({ color, side: THREE.DoubleSide })));
      }
    },
  };
}
