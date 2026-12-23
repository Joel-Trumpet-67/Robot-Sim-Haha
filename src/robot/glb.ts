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
