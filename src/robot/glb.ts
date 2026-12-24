import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * A robot modeled outside the code base (.glb). The file is fetched once while its season loads
 * (`RobotDefinition.preload`); every robot instance is a copy that shares the geometry.
 *
 * Conventions: meters, the robot model frame (+X forward, +Y up, +Z right, origin at the frame
 * center on the carpet), and every moving part is its own named node with its origin on its axis.
 */
export class GlbModel {
  private template: THREE.Object3D | null = null;
  private pending: Promise<void> | null = null;

  constructor(readonly url: string) {}

  /** Fetch and parse once. A failed load is forgotten, so it can be tried again. */
  load(): Promise<void> {
    this.pending ??= fetch(this.url)
      .then((r) => {
        if (!r.ok) throw new Error(`Robot model ${this.url}: HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((data) => this.parse(data))
      .catch((e) => {
        this.pending = null;
        throw e;
      });
    return this.pending;
  }

  async parse(data: ArrayBuffer) {
    this.template = (await new GLTFLoader().parseAsync(data, '')).scene;
  }

  get loaded() {
    return this.template !== null;
  }

  /** A fresh copy of the node tree (geometry and materials shared with the other copies). */
  instance(): GlbInstance {
    if (!this.template) throw new Error(`Robot model ${this.url} is not loaded yet`);
    return new GlbInstance(this.template.clone(true), this.url);
  }
}

/** One copy of a GLB robot: its nodes by name, and materials that can differ per robot. */
export class GlbInstance {
  constructor(
    readonly root: THREE.Object3D,
    private readonly source: string,
  ) {}

  node(name: string): THREE.Object3D {
    const n = this.root.getObjectByName(name);
    if (!n) throw new Error(`Robot model ${this.source} has no node "${name}"`);
    return n;
  }

  /**
   * Highest point of a moving part over its travel, as a function of the travel (0..1): `pose` puts the part
   * there. Measured on the model's own vertices.
   */
  topOf(name: string, pose: (part: THREE.Object3D, f: number) => void, steps = 10): (f: number) => number {
    const part = this.node(name);
    const at = new THREE.Vector3();
    const tops: number[] = [];
    for (let k = 0; k <= steps; k++) {
      pose(part, k / steps);
      this.root.updateMatrixWorld(true);
      let top = 0;
      part.traverse((o) => {
        const pos = (o as THREE.Mesh).geometry?.getAttribute('position');
        for (let i = 0; i < (pos?.count ?? 0); i++) top = Math.max(top, at.fromBufferAttribute(pos!, i).applyMatrix4(o.matrixWorld).y);
      });
      tops.push(top);
    }
    return (f) => {
      const x = Math.min(1, Math.max(0, f)) * steps;
      const k = Math.min(steps - 1, Math.floor(x));
      return tops[k] + (tops[k + 1] - tops[k]) * (x - k);
    };
  }

  meshes(material: string): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && (mesh.material as THREE.Material).name === material) out.push(mesh);
    });
    return out;
  }

  /** Give this copy its own version of a material (e.g. the alliance-colored bumper fabric). */
  ownMaterial(name: string): THREE.MeshStandardMaterial {
    const meshes = this.meshes(name);
    if (!meshes.length) throw new Error(`Robot model ${this.source} has no material "${name}"`);
    const own = (meshes[0].material as THREE.MeshStandardMaterial).clone();
    for (const m of meshes) m.material = own;
    return own;
  }
}
