import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { EffectsQuality, ShadowQuality } from '../core/Settings';
import { arenaEnvironment } from './arenaEnvironment';
import { buildVenue } from './venue';

/** Owns the WebGL renderer, scene, lights, post-processing and the arena surrounding the field. */
export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private readonly sun: THREE.DirectionalLight;
  private composer: EffectComposer | null = null;
  private gtao: GTAOPass | null = null;
  private bloom: UnrealBloomPass | null = null;
  private effects: EffectsQuality = 'on';

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 200);
    this.scene.background = new THREE.Color(0x0b0d11);
    this.scene.fog = new THREE.Fog(0x0b0d11, 34, 90);

    // Reflections come from an arena-shaped environment (rows of overhead fixtures over a dark hall), so
    // metal, polycarbonate and paint pick up the venue's lights instead of a generic studio room.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(arenaEnvironment(), 0.02).texture;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();

    // Bounce from the carpet and the stands: weak, so the key light and the environment shape the forms.
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x34373d, 0.45));
    // Key light: arena lighting is mostly overhead, slightly from the audience side.
    this.sun = new THREE.DirectionalLight(0xfff4e6, 2.4);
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
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target);
    const fill = new THREE.DirectionalLight(0xcfe0ff, 0.55);
    fill.position.set(6, 10, -8);
    this.scene.add(fill);

    buildVenue(this.scene);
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

  /** Ambient occlusion (contact darkening in corners, under robots and between FUEL) and a soft glow on lights. */
  setEffects(q: EffectsQuality) {
    this.effects = q;
    if (q === 'on' && !this.composer) this.buildComposer();
    this.resize();
  }

  private buildComposer() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    composer.addPass(new RenderPass(this.scene, this.camera));

    const gtao = new GTAOPass(this.scene, this.camera, size.x, size.y);
    gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.2, scale: 1, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    gtao.blendIntensity = 0.85;
    // See-through sheets (polycarbonate, nets drawn without depth) must not occlude what is behind them.
    const pass = gtao as unknown as { _overrideVisibility: () => void; _visibilityCache: THREE.Object3D[] };
    const hide = pass._overrideVisibility.bind(gtao);
    pass._overrideVisibility = () => {
      hide();
      this.scene.traverse((o) => {
        const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (o.visible && mat && !Array.isArray(mat) && mat.transparent && !mat.depthWrite) {
          o.visible = false;
          pass._visibilityCache.push(o);
        }
      });
    };
    composer.addPass(gtao);

    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.4, 0.5, 1.15);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.gtao = gtao;
    this.bloom = bloom;
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloom?.resolution.set(w / 2, h / 2);
      this.gtao?.setSize(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio());
    }
  }

  render() {
    if (this.effects === 'on' && this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
