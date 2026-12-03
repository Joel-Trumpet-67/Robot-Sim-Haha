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

/** Smooth value noise in [0,1] on a w x h tile (wraps), `cells` blobs across. */
function valueNoise(w: number, h: number, cells: number, seed: number): Float32Array {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const g = Array.from({ length: cells * cells }, rnd);
  const at = (i: number, j: number) => g[((j + cells) % cells) * cells + ((i + cells) % cells)];
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const fx = (x / w) * cells;
      const fy = (y / h) * cells;
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const u = (fx - i) * (fx - i) * (3 - 2 * (fx - i));
      const v = (fy - j) * (fy - j) * (3 - 2 * (fy - j));
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
      const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
      out[y * w + x] = a + (b - a) * v;
    }
  return out;
}

/**
 * Roughness variation for painted/anodized/plastic parts: soft blotches (handling, wear) plus fine grain.
 * Data texture (not sRGB), values about 0.8..1, multiplied into the material's roughness.
 */
export function grainTexture(): THREE.CanvasTexture {
  return canvasTex(
    'grain',
    256,
    256,
    (c) => {
      const big = valueNoise(256, 256, 6, 11);
      const mid = valueNoise(256, 256, 24, 23);
      const img = c.createImageData(256, 256);
      for (let i = 0; i < 256 * 256; i++) {
        const v = 0.8 + 0.12 * big[i] + 0.05 * mid[i] + 0.03 * Math.random();
        img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = Math.round(v * 255);
        img.data[4 * i + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    },
    false,
  );
}

/** Brushed-metal roughness: fine streaks along U. Data texture. */
export function brushedTexture(): THREE.CanvasTexture {
  return canvasTex(
    'brushed',
    256,
    256,
    (c) => {
      const big = valueNoise(256, 256, 5, 41);
      const img = c.createImageData(256, 256);
      const rows = Array.from({ length: 256 }, () => Math.random());
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const i = y * 256 + x;
          const v = 0.72 + 0.16 * rows[y] + 0.1 * big[i] + 0.02 * Math.random();
          img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = Math.round(Math.min(1, v) * 255);
          img.data[4 * i + 3] = 255;
        }
      c.putImageData(img, 0, 0);
    },
    false,
  );
}

/** Closed-cell foam surface (FUEL): fine pits, as a bump map. Data texture. */
export function foamTexture(): THREE.CanvasTexture {
  return canvasTex(
    'foam',
    128,
    128,
    (c) => {
      const mid = valueNoise(128, 128, 32, 5);
      const img = c.createImageData(128, 128);
      for (let i = 0; i < 128 * 128; i++) {
        const v = 0.55 + 0.35 * mid[i] + 0.1 * Math.random();
        img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = Math.round(v * 255);
        img.data[4 * i + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    },
    false,
  );
}
