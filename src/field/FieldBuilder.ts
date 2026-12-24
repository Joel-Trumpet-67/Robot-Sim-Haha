import * as THREE from 'three';
import { RAPIER, GROUP, groups } from '../physics/Physics';
import { FieldFrame, type FieldDims } from '../util/coords';
import { createFieldMaterials, type FieldMaterials } from './Materials';
import { trussGeometry } from './truss';
import { CARPET_TILE, carpetDetailTexture } from '../render/textures';

type P2 = [number, number];

export interface BoxOptions {
  /** Add a static collider for this box. Default true. */
  collide?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Collider-only (invisible) box. */
  invisible?: boolean;
}

export interface WallSpec {
  height: number;
  /** Visual style: perimeter guardrail (polycarbonate) or a solid alliance wall. */
  style: 'guardrail' | 'alliance' | 'solid';
}

/**
 * Season-agnostic toolkit for building FRC fields. Everything takes FIELD coordinates
 * (meters, WPILib convention) and creates both the Three.js visual and the Rapier collider.
 */
export class FieldBuilder {
  readonly frame: FieldFrame;
  readonly mat: FieldMaterials;
  readonly group = new THREE.Group();
  private readonly tmp = new THREE.Vector3();

  constructor(
    readonly dims: FieldDims,
    readonly world: RAPIER.World,
    readonly scene: THREE.Scene,
    readonly renderer: THREE.WebGLRenderer,
  ) {
    this.frame = new FieldFrame(dims);
    this.mat = createFieldMaterials();
    this.group.name = 'field';
    scene.add(this.group);
  }

  fieldCollider(desc: RAPIER.ColliderDesc, friction = 0.6, restitution = 0.2) {
    desc.setFriction(friction).setRestitution(restitution).setCollisionGroups(groups(GROUP.FIELD, 0xffff));
    return this.world.createCollider(desc);
  }

  /** The carpet (visual) plus an infinite-ish ground collider. */
  carpet(drawMarkings: (ctx: CanvasRenderingContext2D, pxPerM: number) => void): THREE.Mesh {
    const { length: L, width: W } = this.dims;
    const margin = 0.6;
    const pxPerM = 128;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((L + 2 * margin) * pxPerM);
    canvas.height = Math.round((W + 2 * margin) * pxPerM);
    const ctx = canvas.getContext('2d')!;
    // Charcoal competition carpet. This map carries the field-scale look: the carpet is laid in 12 ft rolls along the
    // field, each a shade off its neighbour (nap direction), with faint seams, and soft traffic mottling. The loop pile
    // itself is the tiled detail map below (the old 8 mm light/dark flecks read as salt up close).
    ctx.fillStyle = '#3d4149';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const roll = 3.6576;
    const shade = [0.022, -0.022, 0.01, -0.012];
    const yToPx = (y: number) => canvas.height - (y + margin) * pxPerM;
    for (let k = 0, y0 = -margin; y0 < W + margin; k++, y0 = k * roll) {
      const y1 = Math.min((k + 1) * roll, W + margin);
      const a = shade[k % shade.length];
      ctx.fillStyle = a > 0 ? `rgba(255,255,255,${a * 2.2})` : `rgba(0,0,0,${-a * 2.2})`;
      ctx.fillRect(0, yToPx(y1), canvas.width, yToPx(Math.max(y0, -margin)) - yToPx(y1));
      if (k > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        ctx.fillRect(0, yToPx(y0) - 1, canvas.width, 1);
      }
    }
    // Traffic mottling: broad, faint light and dark patches.
    let seed = 0x5eed;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * canvas.width;
      const y = rnd() * canvas.height;
      const r = (0.5 + rnd() * 1.4) * pxPerM;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const light = rnd() < 0.5;
      g.addColorStop(0, light ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // Centimeter grain (8 mm pixels): even noise with no outliers, so the carpet keeps a texture at driving distance
    // where the loop pile has mipmapped away, without the old flecks' salt look.
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 13;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
    // Field coordinates -> canvas: x right, y up (canvas y flipped).
    ctx.save();
    ctx.translate(margin * pxPerM, canvas.height - margin * pxPerM);
    ctx.scale(pxPerM, -pxPerM);
    drawMarkings(ctx, pxPerM);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const geo = new THREE.PlaneGeometry(L + 2 * margin, W + 2 * margin);
    // Loop pile: the detail tile multiplied into the color (at 2x: its mean is 0.5) and used as the bump map, and a
    // soft sheen, the fuzzy glow fabric has at grazing angles.
    const detail = carpetDetailTexture().clone();
    detail.anisotropy = tex.anisotropy;
    const rep = new THREE.Vector2((L + 2 * margin) / CARPET_TILE, (W + 2 * margin) / CARPET_TILE);
    detail.repeat.copy(rep);
    detail.needsUpdate = true;
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.95,
      metalness: 0,
      bumpMap: detail,
      bumpScale: 0.35,
      sheen: 0.25,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0x4a4f58),
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.carpetDetail = { value: detail };
      sh.uniforms.carpetRepeat = { value: rep };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D carpetDetail;\nuniform vec2 carpetRepeat;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb *= 2.0 * texture2D( carpetDetail, vMapUv * carpetRepeat ).rgb;');
    };
    mat.customProgramCacheKey = () => 'carpet-detail';
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    mesh.name = 'carpet';
    this.group.add(mesh);

    // Ground collider: thick slab whose top is y=0.
    const ground = RAPIER.ColliderDesc.cuboid(L, 0.5, W).setTranslation(0, -0.5, 0);
    this.fieldCollider(ground, 0.8, 0.1);
    return mesh;
  }

  /**
   * Oriented box. (fx, fy) is the footprint center, z0/z1 the bottom/top heights,
   * sx along `heading`, sy perpendicular to it.
   */
  box(fx: number, fy: number, z0: number, z1: number, sx: number, sy: number, heading: number, material: THREE.Material, opts: BoxOptions = {}): THREE.Mesh | null {
    const h = z1 - z0;
    const c = this.frame.toWorld(fx, fy, z0 + h / 2, this.tmp);
    let mesh: THREE.Mesh | null = null;
    if (!opts.invisible) {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sy), material);
      mesh.position.copy(c);
      mesh.rotation.y = heading;
      mesh.castShadow = opts.castShadow ?? true;
      mesh.receiveShadow = opts.receiveShadow ?? true;
      this.group.add(mesh);
    }
    if (opts.collide ?? true) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
      const desc = RAPIER.ColliderDesc.cuboid(sx / 2, h / 2, sy / 2).setTranslation(c.x, c.y, c.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      this.fieldCollider(desc);
    }
    return mesh;
  }

  /** Box spanning between two field points (useful for rails and beams). */
  beam(a: P2, b: P2, z0: number, z1: number, thickness: number, material: THREE.Material, opts: BoxOptions = {}) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    return this.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z0, z1, len, thickness, Math.atan2(dy, dx), material, opts);
  }

  /** Vertical prism over a CONVEX polygon (field coords, CCW), with a convex-hull collider. */
  prism(poly: P2[], z0: number, z1: number, material: THREE.Material, opts: BoxOptions = {}): THREE.Mesh {
    const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
    // Shape lives in field XY, extruded along +Z: map (x, y, z) -> world (x - L/2, z0 + z, -(y - W/2))
    const m = new THREE.Matrix4().set(1, 0, 0, -this.dims.length / 2, 0, 0, 1, z0, 0, -1, 0, this.dims.width / 2, 0, 0, 0, 1);
    geo.applyMatrix4(m);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    this.group.add(mesh);
    if (opts.collide ?? true) {
      const pts: number[] = [];
      for (const [x, y] of poly) {
        for (const z of [z0, z1]) {
          const w = this.frame.toWorld(x, y, z, this.tmp);
          pts.push(w.x, w.y, w.z);
        }
      }
      const desc = RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
      if (desc) this.fieldCollider(desc);
    }
    return mesh;
  }

  /** Vertical cylinder (post, leg). */
  cylinder(fx: number, fy: number, z0: number, z1: number, radius: number, material: THREE.Material, opts: BoxOptions = {}) {
    const h = z1 - z0;
    const c = this.frame.toWorld(fx, fy, z0 + h / 2, this.tmp);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 20), material);
    mesh.position.copy(c);
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    if (!opts.invisible) this.group.add(mesh);
    if (opts.collide ?? true) {
      this.fieldCollider(RAPIER.ColliderDesc.cylinder(h / 2, radius).setTranslation(c.x, c.y, c.z));
    }
    return mesh;
  }

  /**
   * Perimeter walls along a closed CCW polygon. Walls are placed OUTSIDE the polygon so the
   * polygon is exactly the playable area.
   */
  perimeter(poly: P2[], specFor: (segmentIndex: number) => WallSpec) {
    const T = 0.12;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      // Outward normal of a CCW polygon edge is (dy, -dx).
      const nx = dy / len;
      const ny = -dx / len;
      const heading = Math.atan2(dy, dx);
      const cx = (a[0] + b[0]) / 2 + (nx * T) / 2;
      const cy = (a[1] + b[1]) / 2 + (ny * T) / 2;
      const spec = specFor(i);
      // Collider: full height, slightly longer to seal corners.
      this.box(cx, cy, 0, spec.height, len + T * 2, T, heading, this.mat.steel, { invisible: true });
      this.wallVisual(a, b, nx, ny, T, spec);
    }
  }

  private wallVisual(a: P2, b: P2, nx: number, ny: number, T: number, spec: WallSpec) {
    const vis = { collide: false } as const;
    const off = (p: P2, d: number): P2 => [p[0] + nx * d, p[1] + ny * d];
    const kick = 0.06; // aluminum kickplate / base rail height
    // Base rail
    this.beam(off(a, T / 2), off(b, T / 2), 0, kick, T, this.mat.aluminumDark, vis);
    if (spec.style === 'guardrail' || spec.style === 'alliance') {
      const panelTop = spec.style === 'alliance' ? Math.min(spec.height, 0.95) : spec.height - 0.04;
      if (spec.style === 'alliance') {
        // Solid lower wall (diamond plate) then polycarbonate above.
        this.beam(off(a, T / 2), off(b, T / 2), kick, panelTop, T * 0.6, this.mat.diamondPlate, vis);
        this.beam(off(a, T / 2), off(b, T / 2), panelTop, spec.height, 0.012, this.mat.polycarb, { collide: false, castShadow: false });
      } else {
        this.beam(off(a, T / 2), off(b, T / 2), kick, panelTop, 0.012, this.mat.polycarb, { collide: false, castShadow: false });
      }
      // Top rail
      this.beam(off(a, T / 2), off(b, T / 2), spec.height - 0.04, spec.height, 0.05, this.mat.aluminum, vis);
      // Posts every ~1.2 m
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(len / 1.2));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const p: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const q = off(p, T / 2);
        this.box(q[0], q[1], 0, spec.height, 0.045, 0.045, Math.atan2(b[1] - a[1], b[0] - a[0]), this.mat.aluminum, vis);
      }
    } else {
      this.beam(off(a, T / 2), off(b, T / 2), kick, spec.height, T, this.mat.whitePanel, vis);
    }
  }

  /** Static cuboid collider matching a mesh's world transform (for tilted parts). */
  colliderForMesh(mesh: THREE.Mesh, hx: number, hy: number, hz: number, friction = 0.5, restitution = 0.3) {
    mesh.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    mesh.matrixWorld.decompose(p, q, new THREE.Vector3());
    this.fieldCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }), friction, restitution);
  }

  /** Vertical lattice tower (visual) with its footprint centered at (fx, fy). */
  trussTower(fx: number, fy: number, z0: number, z1: number, size: number, heading: number, material: THREE.Material) {
    const g = trussGeometry(z1 - z0, size, size, size * 1.1);
    g.rotateZ(Math.PI / 2); // X axis -> Y axis
    g.rotateY(heading);
    const m = new THREE.Mesh(g, material);
    m.position.copy(this.frame.toWorld(fx, fy, z0));
    m.castShadow = true;
    this.group.add(m);
    return m;
  }

  /** Horizontal lattice beam between two field points (visual). */
  trussBeam(a: P2, b: P2, zCenter: number, w: number, h: number, material: THREE.Material) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const g = trussGeometry(len, w, h, h * 1.1);
    g.rotateY(Math.atan2(b[1] - a[1], b[0] - a[0]));
    const m = new THREE.Mesh(g, material);
    m.position.copy(this.frame.toWorld(a[0], a[1], zCenter));
    m.castShadow = true;
    this.group.add(m);
    return m;
  }

  add(obj: THREE.Object3D) {
    this.group.add(obj);
    return obj;
  }
}
