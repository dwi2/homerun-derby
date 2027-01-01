import * as THREE from 'three';

// Makes instanced people bob and jump on the graphics card.
export function createCheer() {
  const uniforms = { uTime: { value: 0 }, uCheer: { value: 0 } };
  return {
    material() {
      const material = new THREE.MeshLambertMaterial();
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = `uniform float uTime;\nuniform float uCheer;\n${shader.vertexShader}`.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float seat = fract(float(gl_InstanceID) * 0.618);
          transformed.y += abs(sin(uTime * (5.0 + 3.0 * seat) + seat * 40.0)) * uCheer * (0.25 + 0.4 * seat);
          transformed.x += sin(uTime * 0.8 + seat * 60.0) * 0.03;`,
        );
      };
      return material;
    },
    cheer() {
      uniforms.uCheer.value = 1.6;
    },
    update(dt) {
      uniforms.uTime.value += dt;
      uniforms.uCheer.value *= Math.exp(-0.45 * dt);
    },
  };
}

// items: [{x, y, z, yaw, color}]. Returns a function to change the colours, given one for each item.
export function instancedPeople(scene, geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  items.forEach((item, i) => {
    matrix.makeRotationY(item.yaw).setPosition(item.x, item.y, item.z);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color.set(item.color));
  });
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (colorOf) => {
    items.forEach((item, i) => mesh.setColorAt(i, color.set(colorOf(item))));
    mesh.instanceColor.needsUpdate = true;
  };
}
