import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ShadowQuality } from '../core/Settings';

/** Owns the WebGL renderer, scene, lights and the arena surrounding the field. */
export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private readonly sun: THREE.DirectionalLight;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200);
    this.scene.background = new THREE.Color(0x07090c);
    this.scene.fog = new THREE.Fog(0x07090c, 28, 70);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;

    this.scene.add(new THREE.HemisphereLight(0xe4ecff, 0x2a2d33, 0.9));
    // Key light: arena lighting is mostly overhead, slightly from the audience side.
    this.sun = new THREE.DirectionalLight(0xfff6ea, 2.2);
    this.sun.position.set(-3, 16, 7);
    this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera;
    sc.left = -10;
    sc.right = 10;
    sc.top = 7;
    sc.bottom = -7;
    sc.near = 1;
    sc.far = 40;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    const fill = new THREE.DirectionalLight(0xcfe0ff, 0.6);
    fill.position.set(6, 10, -8);
    this.scene.add(fill);

    this.buildArena();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setShadowQuality(q: ShadowQuality) {
    this.sun.castShadow = q !== 'off';
    const size = q === 'high' ? 4096 : 2048;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  private buildArena() {
    // Concrete arena floor around the field
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.002;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Stands: stepped tiers on both long sides, instanced for performance.
    const seatGeo = new THREE.BoxGeometry(1, 1, 1);
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1c1f25, roughness: 0.85 });
    const tiers = 9;
    const inst = new THREE.InstancedMesh(seatGeo, seatMat, tiers * 2);
    const m = new THREE.Matrix4();
    let k = 0;
    for (const side of [-1, 1]) {
      for (let t = 0; t < tiers; t++) {
        const z = side * (8.5 + t * 0.9);
        m.compose(new THREE.Vector3(0, 0.25 + t * 0.45, z), new THREE.Quaternion(), new THREE.Vector3(32, 0.5 + t * 0.9, 0.9));
        inst.setMatrixAt(k++, m);
      }
    }
    inst.receiveShadow = true;
    this.scene.add(inst);

    // Crowd: tiny colored boxes on the tiers (cheap, but sells the venue).
    const crowdGeo = new THREE.CapsuleGeometry(0.16, 0.32, 2, 6);
    const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const people = 1400;
    const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, people);
    const palette = [0x2f74ff, 0xd8262f, 0xf2b134, 0xe8e8e8, 0x17b3a3, 0x6a3fb5, 0x333333, 0xff7a1a];
    const c = new THREE.Color();
    for (let i = 0; i < people; i++) {
      const side = i % 2 ? 1 : -1;
      const t = Math.floor(Math.random() * tiers);
      const x = (Math.random() - 0.5) * 30;
      m.compose(new THREE.Vector3(x, 0.5 + t * 0.9 + 0.35, side * (8.5 + t * 0.9)), new THREE.Quaternion(), new THREE.Vector3(1, 0.8 + Math.random() * 0.4, 1));
      crowd.setMatrixAt(i, m);
      // Muted: the crowd should read as texture, not compete with the field.
      crowd.setColorAt(i, c.setHex(palette[(Math.random() * palette.length) | 0]).multiplyScalar(0.28 + Math.random() * 0.12));
    }
    this.scene.add(crowd);

    // Overhead light rig: emissive panels (no real light cost)
    const panelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dd, emissiveIntensity: 2.2 });
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6, metalness: 0.6 });
    for (const z of [-3.2, 3.2]) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 0.3), trussMat);
      truss.position.set(0, 9, z);
      this.scene.add(truss);
      for (let x = -9; x <= 9; x += 3) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.6), panelMat);
        p.position.set(x, 8.8, z);
        this.scene.add(p);
      }
    }
    // Big screen at the far end
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: 0x0d1b33, emissiveIntensity: 1 }));
    screen.position.set(0, 6, -16);
    this.scene.add(screen);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
