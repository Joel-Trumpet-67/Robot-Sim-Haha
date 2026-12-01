import * as THREE from 'three';

/** Simple text / logo-panel textures drawn on canvas (field signs, robot graphics). */
const cache = new Map<string, THREE.CanvasTexture>();

export function textPanel(text: string, opts: { bg?: string; fg?: string; w?: number; h?: number; font?: string; sub?: string } = {}): THREE.CanvasTexture {
  const key = JSON.stringify([text, opts]);
  const hit = cache.get(key);
  if (hit) return hit;
  const w = opts.w ?? 512;
  const h = opts.h ?? 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, w, h);
  } else ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = opts.fg ?? '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = h * 0.42;
  ctx.font = opts.font ?? `italic 800 ${size}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;
  while (ctx.measureText(text).width > w * 0.9 && size > 10) {
    size -= 4;
    ctx.font = `italic 800 ${size}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;
  }
  ctx.fillText(text, w / 2, opts.sub ? h * 0.42 : h / 2);
  if (opts.sub) {
    ctx.font = `600 ${h * 0.14}px "Barlow", Arial, sans-serif`;
    ctx.fillText(opts.sub, w / 2, h * 0.74);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

/** AprilTag-like marker texture (decorative pattern, not a real tag ID). */
export function markerTexture(seed = 1): THREE.CanvasTexture {
  const key = `marker${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#000000';
  ctx.fillRect(16, 16, 96, 96);
  let s = seed * 9301 + 49297;
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      s = (s * 9301 + 49297) % 233280;
      if (s / 233280 > 0.5) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(28 + i * 12, 28 + j * 12, 12, 12);
      }
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

/** A flat textured plane (decal) facing +Z of its local frame. */
export function decal(tex: THREE.Texture, w: number, h: number, transparent = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false }));
  m.userData.noShadow = true;
  return m;
}
