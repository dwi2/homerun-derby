import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { GRIPS, seamPoint, seenSpin } from './seams.js';

const TRUE_SIZE = 8; // metres from the camera. Any closer, and the ball is drawn at its real size

// How much bigger than real to draw the ball, this far from the camera.
// A real one vanishes at 100 m, so a hit never looks smaller than it does at
// TRUE_SIZE. A pitch gets less help, so that it looks bigger as it comes closer.
export function ballScale(distance, isHit) {
  const far = Math.max(1, distance / TRUE_SIZE);
  return isHit ? far : Math.sqrt(far);
}

// The baseball, with its seams.
export function createBall(scene) {
  const { radius } = CONFIG.ball;
  const { width, slow } = CONFIG.seams;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35 }),
  );
  mesh.castShadow = true;
  scene.add(mesh);

  // Sunk into the ball, so that only the top of the thread shows.
  const thread = (width / 2) * radius;
  const path = Array.from({ length: 96 }, (_, i) => {
    const { x, y, z } = seamPoint((i / 96) * 2 * Math.PI);
    return new THREE.Vector3(x, y, z).multiplyScalar(radius - thread * 0.6);
  });
  mesh.add(new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, true), 128, thread, 6, true),
    new THREE.MeshStandardMaterial({ color: '#d0121f', emissive: '#d0121f', emissiveIntensity: 0.35 }),
  ));

  const axis = new THREE.Vector3();
  const grip = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  return {
    mesh,
    // Turns the ball in the pitcher's hand to suit the pitch.
    hold(pitch) {
      axis.copy(seenSpin(pitch)).normalize();
      mesh.quaternion.setFromUnitVectors(grip.copy(GRIPS[pitch.type]).normalize(), axis);
    },
    // spin in radians per second, drawn slower than it is.
    spin(spin, dt) {
      const speed = axis.copy(spin).length();
      if (speed > 0) mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.divideScalar(speed), speed * slow * dt));
    },
  };
}
