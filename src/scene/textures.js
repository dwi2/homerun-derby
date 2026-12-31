import * as THREE from 'three';

// Draws on a canvas and returns it as a colour texture.
export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Scatters faint specks so flat colours look like dirt or grass.
export function speckle(ctx, width, height, count, colors) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(Math.random() * width, Math.random() * height, 2, 2);
  }
}

export const glowTexture = () =>
  paint(128, 128, (ctx) => {
    const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#ffffff');
    fade.addColorStop(0.2, '#fff3d099');
    fade.addColorStop(1, '#fff3d000');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
  });
