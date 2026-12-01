import * as THREE from 'three';

/** Procedural canvas textures (no external assets, cached). */
const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

/** Brushed aluminum with a row of drilled holes (1" pattern on 2x1 tube). Tile = 1 inch. */
export function tubeTexture(): THREE.CanvasTexture {
  return canvasTex('tube', 64, 64, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y++) {
      c.fillStyle = `rgba(0,0,0,${0.02 + Math.random() * 0.05})`;
      c.fillRect(0, y, 64, 1);
    }
    c.fillStyle = '#1a1c20';
    c.beginPath();
    c.arc(32, 32, 9, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.6)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(32, 32, 10, Math.PI * 0.9, Math.PI * 1.6);
    c.stroke();
  });
}

/** Bumper cordura weave (grayscale, tinted by material color). */
export function fabricTexture(): THREE.CanvasTexture {
  return canvasTex('fabric', 128, 128, (c) => {
    c.fillStyle = '#d8d8d8';
    c.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const v = 200 + (((x + y) / 2) % 2 ? 22 : -10) + Math.random() * 18;
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(x, y, 2, 2);
      }
    }
  });
}

/** Rubber tread: chevrons so wheel rotation reads. */
export function treadTexture(): THREE.CanvasTexture {
  return canvasTex('tread', 128, 32, (c) => {
    c.fillStyle = '#2a2a2a';
    c.fillRect(0, 0, 128, 32);
    c.strokeStyle = '#121212';
    c.lineWidth = 4;
    for (let x = -16; x < 144; x += 16) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 8, 16);
      c.lineTo(x, 32);
      c.stroke();
    }
  });
}

/** Diamond plate for alliance walls. */
export function diamondPlateTexture(): THREE.CanvasTexture {
  return canvasTex('diamond', 128, 128, (c) => {
    c.fillStyle = '#a9aeb4';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#d6dade';
    for (let y = 0; y < 128; y += 32) {
      for (let x = 0; x < 128; x += 32) {
        const ox = (y / 32) % 2 ? 16 : 0;
        c.save();
        c.translate(x + ox + 8, y + 8);
        c.rotate(Math.PI / 4);
        c.fillRect(-9, -2.5, 18, 5);
        c.restore();
      }
    }
  });
}

/** Carpet fiber noise used as a roughness/bump map. */
export function carpetBumpTexture(): THREE.CanvasTexture {
  return canvasTex(
    'carpet',
    256,
    256,
    (c) => {
      const img = c.createImageData(256, 256);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 110 + Math.random() * 120;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    },
    false,
  );
}
