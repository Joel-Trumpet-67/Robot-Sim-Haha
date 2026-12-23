import * as THREE from 'three';

export interface BallSurfaceOptions {
  /** Robot root: positions are in its frame. */
  root: THREE.Object3D;
  /** The parts (with everything below them) that make up the surface. */
  parts: THREE.Object3D[];
  /** `floor`: the ball rests on the parts. `ceiling`: the parts hang over the ball. */
  side: 'floor' | 'ceiling';
  /** Plan-view extent of the map. */
  x: [number, number];
  z: [number, number];
  /** Heights that count (keeps tall walls out of a floor, and the floor out of a ceiling). */
  y: [number, number];
  /** Leaves out geometry at (x, z), e.g. the walls around a hopper. */
  inside?: (x: number, z: number) => boolean;
  /** Ball radius. */
  r: number;
  /** Ball-center height where there is no geometry. */
  base: number;
  /** Grid spacing. */
  step?: number;
}

/**
 * Where a ball can rest on a robot's own geometry. The triangles of the drawn parts become a height
 * map, grown by the ball's radius, so the value at (x, z) is the height of the ball's CENTER when it
 * touches them. Loose game pieces then lie on what the player sees, with no second set of shapes.
 */
export class BallSurface {
  private readonly h: Float32Array;
  private readonly nx: number;
  private readonly nz: number;
  private readonly x0: number;
  private readonly z0: number;
  private readonly step: number;

  constructor(o: BallSurfaceOptions) {
    const step = (this.step = o.step ?? 0.01);
    this.x0 = o.x[0];
    this.z0 = o.z[0];
    const nx = (this.nx = Math.ceil((o.x[1] - o.x[0]) / step) + 1);
    const nz = (this.nz = Math.ceil((o.z[1] - o.z[0]) / step) + 1);
    // Work with "up" as the direction the parts push the ball: a ceiling is a floor upside down.
    const up = o.side === 'floor' ? 1 : -1;
    const top = new Float32Array(nx * nz).fill(-Infinity);
    const splat = (p: THREE.Vector3) => {
      if (p.y < o.y[0] || p.y > o.y[1]) return;
      const i = Math.round((p.x - this.x0) / step);
      const j = Math.round((p.z - this.z0) / step);
      if (i < 0 || j < 0 || i >= nx || j >= nz || (o.inside && !o.inside(p.x, p.z))) return;
      const k = i * nz + j;
      if (p.y * up > top[k]) top[k] = p.y * up;
    };
    o.root.updateMatrixWorld(true);
    const toRoot = o.root.matrixWorld.clone().invert();
    for (const part of o.parts) part.traverse((n) => (n as THREE.Mesh).isMesh && sampleMesh(n as THREE.Mesh, toRoot, step * 0.7, splat));

    // Grow by the ball: it touches the highest of the spheres resting on every point below it.
    const cap: [number, number, number][] = [];
    const n = Math.floor(o.r / step);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const d2 = (i * i + j * j) * step * step;
      if (d2 <= o.r * o.r) cap.push([i, j, Math.sqrt(o.r * o.r - d2)]);
    }
    this.h = new Float32Array(nx * nz);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      let best = o.base * up;
      for (const [di, dj, c] of cap) {
        const a = i + di;
        const b = j + dj;
        if (a >= 0 && b >= 0 && a < nx && b < nz) best = Math.max(best, top[a * nz + b] + c);
      }
      this.h[i * nz + j] = best * up;
    }
  }

  /** Ball-center height at (x, z); `slope` (if given) receives its derivatives along x and z. */
  at(x: number, z: number, slope?: { x: number; z: number }): number {
    const { nx, nz, step } = this;
    const u = Math.min(nx - 1.001, Math.max(0, (x - this.x0) / step));
    const v = Math.min(nz - 1.001, Math.max(0, (z - this.z0) / step));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const s = u - i;
    const t = v - j;
    const k = i * nz + j;
    const h00 = this.h[k];
    const h01 = this.h[k + 1];
    const h10 = this.h[k + nz];
    const h11 = this.h[k + nz + 1];
    if (slope) {
      slope.x = ((h10 - h00) * (1 - t) + (h11 - h01) * t) / step;
      slope.z = ((h01 - h00) * (1 - s) + (h11 - h10) * s) / step;
    }
    return (h00 * (1 - t) + h01 * t) * (1 - s) + (h10 * (1 - t) + h11 * t) * s;
  }
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const CC = new THREE.Vector3();
const P = new THREE.Vector3();
const M4 = new THREE.Matrix4();

/** Points covering every triangle of a mesh (in the frame of `toRoot`), at most `gap` apart. */
function sampleMesh(mesh: THREE.Mesh, toRoot: THREE.Matrix4, gap: number, out: (p: THREE.Vector3) => void) {
  const pos = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getIndex();
  const count = index ? index.count : pos.count;
  M4.multiplyMatrices(toRoot, mesh.matrixWorld);
  const vert = (v: THREE.Vector3, i: number) => v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(M4);
  for (let i = 0; i + 2 < count; i += 3) {
    let [a, b, c] = [vert(A, i), vert(B, i + 1), vert(CC, i + 2)];
    // Walk along the longest side, and from there across to the opposite corner.
    const ab = a.distanceTo(b);
    const bc = b.distanceTo(c);
    const ca = c.distanceTo(a);
    const long = Math.max(ab, bc, ca);
    if (long === bc) [a, b, c] = [b, c, a];
    else if (long === ca) [a, b, c] = [c, a, b];
    const s = (ab + bc + ca) / 2;
    const area = Math.sqrt(Math.max(0, s * (s - ab) * (s - bc) * (s - ca)));
    const n = Math.max(1, Math.ceil(long / gap));
    const m = Math.max(1, Math.ceil((2 * area) / Math.max(long, 1e-9) / gap));
    for (let p = 0; p <= n; p++) for (let q = 0; q <= m; q++) out(P.lerpVectors(a, b, p / n).lerp(c, q / m));
  }
}
