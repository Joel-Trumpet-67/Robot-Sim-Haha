import * as THREE from 'three';
import type { FieldBuilder } from '../../field/FieldBuilder';
import type { Alliance } from '../types';
import * as C from './constants';

type P2 = [number, number];
const L = C.FIELD_LENGTH;
const W = C.FIELD_WIDTH;

const BLUE = '#2f74ff';
const RED = '#ff3b3b';
const WHITE = '#e8e8e8';
const TAPE = 0.0508; // 2" tape

/** Field-x for an alliance-relative x measured from that alliance's wall. */
const ax = (alliance: Alliance, x: number) => (alliance === 'blue' ? x : C.mirrorX(x));

export function stageLegs(alliance: Alliance): P2[] {
  const cx = ax(alliance, C.STAGE_CENTER_X);
  const dir = alliance === 'blue' ? 0 : Math.PI; // podium leg points toward own wall
  return [0, 1, 2].map((k) => {
    const a = dir + Math.PI + (k * 2 * Math.PI) / 3;
    return [cx + C.STAGE_LEG_RADIUS * Math.cos(a), C.STAGE_CENTER_Y + C.STAGE_LEG_RADIUS * Math.sin(a)];
  });
}

/** Playable area outline (CCW) with the angled SOURCE corners on the y = 0 side. */
export function perimeterPolygon(): P2[] {
  return [
    [C.SOURCE_CUT_X, 0],
    [L - C.SOURCE_CUT_X, 0],
    [L, C.SOURCE_CUT_Y],
    [L, W],
    [0, W],
    [0, C.SOURCE_CUT_Y],
  ];
}

function drawMarkings(ctx: CanvasRenderingContext2D) {
  ctx.lineCap = 'butt';
  const line = (pts: P2[], color: string, close = false, width = TAPE) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
    ctx.stroke();
  };

  // Center line
  line([[C.CENTER_X, 0], [C.CENTER_X, W]], WHITE);

  for (const alliance of ['blue', 'red'] as Alliance[]) {
    const col = alliance === 'blue' ? BLUE : RED;
    // Wing line and robot starting line
    line([[ax(alliance, C.WING_LINE_X), 0], [ax(alliance, C.WING_LINE_X), W]], col);
    line([[ax(alliance, C.STARTING_LINE_X), C.SOURCE_CUT_Y + 0.3], [ax(alliance, C.STARTING_LINE_X), W]], col);
    // Stage zone (triangle through the legs)
    line(stageLegs(alliance), col, true);
    // Amp zone in front of the AMP on the y = W side wall
    const ampX = ax(alliance, C.AMP_X);
    const zoneHalf = 0.68;
    line([[ampX - zoneHalf, W], [ampX - zoneHalf, W - 0.45], [ampX + zoneHalf, W - 0.45], [ampX + zoneHalf, W]], col);
    // Podium / subwoofer reference ticks
    const subX = ax(alliance, C.SUBWOOFER_DEPTH + 0.05);
    line([[subX, C.SPEAKER_Y - 0.25], [subX, C.SPEAKER_Y + 0.25]], col, false, TAPE * 0.6);
  }

  // SOURCE zones: lines parallel to the angled source walls. The source in the x = L corner
  // is BLUE's; the one at x = 0 belongs to RED.
  const sourceZone = (corner: 'blue' | 'red') => {
    const col = corner === 'blue' ? BLUE : RED;
    const k = 1.45; // zone line offset from the corner
    if (corner === 'blue') line([[L - C.SOURCE_CUT_X * k, 0], [L, C.SOURCE_CUT_Y * k]], col);
    else line([[C.SOURCE_CUT_X * k, 0], [0, C.SOURCE_CUT_Y * k]], col);
  };
  sourceZone('blue');
  sourceZone('red');

  // Note starting marks
  ctx.fillStyle = 'rgba(232,232,232,0.65)';
  const mark = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x, y, 0.04, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const y of C.CENTER_NOTE_YS) mark(C.CENTER_X, y);
  for (const y of C.WING_NOTE_YS) {
    mark(C.WING_NOTE_X, y);
    mark(C.mirrorX(C.WING_NOTE_X), y);
  }
}

export function buildCrescendoField(b: FieldBuilder) {
  b.carpet((ctx) => drawMarkings(ctx));

  // Perimeter: alliance walls are segments 2 (x = L) and 4 (x = 0) plus the angled sources.
  const poly = perimeterPolygon();
  b.perimeter(poly, (i) => {
    if (i === 0 || i === 3) return { height: C.GUARDRAIL_HEIGHT, style: 'guardrail' };
    return { height: C.ALLIANCE_WALL_HEIGHT, style: 'alliance' };
  });

  for (const alliance of ['blue', 'red'] as Alliance[]) {
    buildAllianceEnd(b, alliance);
    buildStage(b, alliance);
    buildAmp(b, alliance);
  }
  buildSource(b, 'blue');
  buildSource(b, 'red');
}

function allianceMat(b: FieldBuilder, alliance: Alliance) {
  return alliance === 'blue' ? b.mat.blue : b.mat.red;
}

function buildAllianceEnd(b: FieldBuilder, alliance: Alliance) {
  const m = allianceMat(b, alliance);
  const glow = alliance === 'blue' ? b.mat.blueGlow : b.mat.redGlow;
  const wallX = alliance === 'blue' ? 0 : L;
  const s = alliance === 'blue' ? 1 : -1; // +x into the field from this wall
  const heading = alliance === 'blue' ? 0 : Math.PI;
  const vis = { collide: false } as const;

  // Alliance color stripe along the top of the wall
  b.box(wallX - s * 0.08, (C.SOURCE_CUT_Y + W) / 2, C.ALLIANCE_WALL_HEIGHT, C.ALLIANCE_WALL_HEIGHT + 0.08, 0.1, W - C.SOURCE_CUT_Y, heading, glow, vis);

  // Driver station shelves behind the wall (outside the field)
  for (const y of C.DRIVER_STATION_YS) {
    b.box(wallX - s * 0.36, y, 0.78, 0.82, 0.36, 1.4, heading, b.mat.blackPlastic, vis);
    b.box(wallX - s * 0.36, y, 0.0, 0.78, 0.3, 1.3, heading, b.mat.steel, vis);
  }

  // SUBWOOFER: hexagonal base with alliance-colored skirt
  const d = C.SUBWOOFER_DEPTH;
  const sub: P2[] = [
    [wallX, C.SPEAKER_Y - C.SUBWOOFER_WALL_HALF],
    [wallX + s * d, C.SPEAKER_Y - C.SUBWOOFER_FRONT_HALF],
    [wallX + s * d, C.SPEAKER_Y + C.SUBWOOFER_FRONT_HALF],
    [wallX, C.SPEAKER_Y + C.SUBWOOFER_WALL_HALF],
  ];
  if (s < 0) sub.reverse(); // keep CCW
  b.prism(sub, 0, C.SUBWOOFER_HEIGHT - 0.06, b.mat.blackPlastic);
  b.prism(sub, C.SUBWOOFER_HEIGHT - 0.06, C.SUBWOOFER_HEIGHT, m, { collide: false });

  // SPEAKER: the opening is an inclined window (~15°) from the wall at 78" up to the hood's
  // front edge 18" out at 82.875". NOTES enter it from below/front; the hood above catches them.
  const sy = C.SPEAKER_Y;
  const hw = C.SPEAKER_OPENING_WIDTH / 2;
  const hood = C.SPEAKER_HOOD_DEPTH;
  b.box(wallX + s * 0.02, sy, C.SUBWOOFER_HEIGHT, C.SPEAKER_TOP, 0.04, hw * 2 + 0.5, heading, b.mat.blackPlastic);
  for (const side of [-1, 1]) {
    b.box(wallX + (s * hood) / 2, sy + side * (hw + 0.03), C.SPEAKER_OPENING_LOW - 0.1, C.SPEAKER_TOP, hood, 0.06, heading, m);
  }
  // Hood: angled plate from the wall top down to the window's front edge
  const hoodLen = Math.hypot(hood, C.SPEAKER_TOP - C.SPEAKER_OPENING_HIGH);
  const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(hoodLen, 0.03, hw * 2 + 0.12), m);
  hoodMesh.position.copy(b.frame.toWorld(wallX + (s * hood) / 2, sy, (C.SPEAKER_TOP + C.SPEAKER_OPENING_HIGH) / 2 + 0.015));
  hoodMesh.rotation.order = 'YZX';
  hoodMesh.rotation.y = heading;
  hoodMesh.rotation.z = -Math.atan2(C.SPEAKER_TOP - C.SPEAKER_OPENING_HIGH, hood);
  hoodMesh.castShadow = true;
  b.add(hoodMesh);
  // Foam NOTES die against the hood instead of bouncing back out.
  b.colliderForMesh(hoodMesh, hoodLen / 2, 0.015, hw + 0.06, 1.4, 0);
  // Window frame (visual): back edge at the wall, front edge under the hood, side rails.
  const winLen = Math.hypot(hood, C.SPEAKER_OPENING_HIGH - C.SPEAKER_OPENING_LOW);
  const frameBar = (fx: number, fh: number) => b.box(wallX + s * fx, sy, fh - 0.02, fh + 0.01, 0.04, hw * 2, heading, b.mat.aluminum, vis);
  frameBar(0.04, C.SPEAKER_OPENING_LOW);
  frameBar(hood - 0.02, C.SPEAKER_OPENING_HIGH);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(winLen, 0.025, 0.025), b.mat.aluminum);
    rail.position.copy(b.frame.toWorld(wallX + (s * hood) / 2, sy + side * hw, (C.SPEAKER_OPENING_LOW + C.SPEAKER_OPENING_HIGH) / 2));
    rail.rotation.order = 'YZX';
    rail.rotation.y = heading;
    rail.rotation.z = Math.atan2(C.SPEAKER_OPENING_HIGH - C.SPEAKER_OPENING_LOW, hood);
    b.add(rail);
  }
  // Dark interior behind the window + alliance light strip under the hood edge
  b.box(wallX + s * 0.05, sy, C.SPEAKER_OPENING_LOW, C.SPEAKER_OPENING_HIGH + 0.3, 0.01, hw * 2 - 0.05, heading, b.mat.steel, vis);
  b.box(wallX + s * (hood - 0.01), sy, C.SPEAKER_OPENING_HIGH + 0.02, C.SPEAKER_OPENING_HIGH + 0.06, 0.02, hw * 2, heading, alliance === 'blue' ? b.mat.blueGlow : b.mat.redGlow, vis);

  // Simple arena lighting truss above each alliance wall
  b.box(wallX - s * 0.3, W / 2, 3.2, 3.3, 0.25, W + 1.5, heading, b.mat.aluminumDark, { collide: false, castShadow: false });
}

function buildStage(b: FieldBuilder, alliance: Alliance) {
  const legs = stageLegs(alliance);
  const m = allianceMat(b, alliance);
  const cx = ax(alliance, C.STAGE_CENTER_X);
  const cy = C.STAGE_CENTER_Y;

  // Legs: truss towers (collide)
  for (const [x, y] of legs) {
    const a = Math.atan2(y - cy, x - cx);
    b.trussTower(x, y, 0.5, C.STAGE_TOP, C.STAGE_LEG_SIZE, a, b.mat.aluminum);
    // Truss legs collide as cylinders: bumpers glance off instead of locking flat against them.
    b.cylinder(x, y, 0, C.STAGE_TOP, (C.STAGE_LEG_SIZE / 2) * 1.15, b.mat.aluminum, { invisible: true });
    b.box(x, y, 0, 0.08, C.STAGE_LEG_SIZE + 0.12, C.STAGE_LEG_SIZE + 0.12, a, b.mat.steel, { collide: false });
    // alliance-colored leg padding
    b.box(x, y, 0.08, 0.5, C.STAGE_LEG_SIZE + 0.03, C.STAGE_LEG_SIZE + 0.03, a, m, { collide: false });
  }
  // Top truss triangle and chains on each side
  for (let i = 0; i < 3; i++) {
    const p = legs[i];
    const q = legs[(i + 1) % 3];
    b.trussBeam(p, q, C.STAGE_TOP - C.STAGE_TRUSS_DEPTH / 2, 0.2, C.STAGE_TRUSS_DEPTH, b.mat.aluminum);
    b.add(chain(b, p, q));
  }
  // Center core hanging from the truss (robots taller than ~28" can't pass under it)
  const core: P2[] = [0, 1, 2].map((k) => {
    const a = Math.atan2(legs[k][1] - cy, legs[k][0] - cx);
    return [cx + C.STAGE_CORE_RADIUS * Math.cos(a), cy + C.STAGE_CORE_RADIUS * Math.sin(a)];
  });
  b.prism(core, C.STAGE_CORE_BOTTOM, C.STAGE_TOP - C.STAGE_TRUSS_DEPTH, b.mat.whitePanel);
  // Spokes from core to legs
  for (const leg of legs) {
    b.beam([cx, cy], leg, C.STAGE_TOP - 0.16, C.STAGE_TOP - 0.06, 0.1, b.mat.aluminumDark, { collide: false });
  }
  // TRAP boxes on each core face
  for (let i = 0; i < 3; i++) {
    const p = core[i];
    const q = core[(i + 1) % 3];
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    const out = Math.atan2(my - cy, mx - cx);
    b.box(mx + 0.06 * Math.cos(out), my + 0.06 * Math.sin(out), 1.35, 1.55, 0.12, 0.45, out, m, { collide: false });
  }
}

/** Catenary-ish chain between two legs (visual). */
function chain(b: FieldBuilder, p: P2, q: P2): THREE.Object3D {
  const top = C.STAGE_TOP - C.STAGE_TRUSS_DEPTH - 0.05;
  const pts: THREE.Vector3[] = [];
  const inset = 0.2;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const s = inset + t * (len - 2 * inset);
    const sag = Math.cosh((t - 0.5) * 3.2) - 1;
    const sagMax = Math.cosh(1.6) - 1;
    const z = C.CHAIN_LOW_POINT + (top - C.CHAIN_LOW_POINT) * (sag / sagMax);
    pts.push(b.frame.toWorld(p[0] + ux * s, p[1] + uy * s, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.012, 6), b.mat.chain);
  mesh.castShadow = true;
  return mesh;
}

function buildAmp(b: FieldBuilder, alliance: Alliance) {
  const x = ax(alliance, C.AMP_X);
  const m = allianceMat(b, alliance);
  const glow = alliance === 'blue' ? b.mat.blueGlow : b.mat.redGlow;
  const y = W + C.AMP_DEPTH / 2 - 0.12; // protrudes slightly into the field
  b.box(x, y, 0, C.AMP_HEIGHT, C.AMP_WIDTH, C.AMP_DEPTH + 0.12, 0, b.mat.whitePanel);
  b.box(x, y - 0.07, 0.62, 0.95, C.AMP_WIDTH * 0.75, 0.02, 0, b.mat.steel, { collide: false }); // opening
  b.box(x, y - 0.07, C.AMP_HEIGHT - 0.12, C.AMP_HEIGHT - 0.02, C.AMP_WIDTH, 0.02, 0, glow, { collide: false });
  b.box(x, y, C.AMP_HEIGHT, C.AMP_HEIGHT + 0.05, C.AMP_WIDTH + 0.04, C.AMP_DEPTH + 0.16, 0, m, { collide: false });
  b.box(x, y + 0.1, 0, 2.2, C.AMP_WIDTH + 0.3, 0.06, 0, b.mat.aluminumDark, { collide: false });
}

function buildSource(b: FieldBuilder, owner: Alliance) {
  // Blue's SOURCE is in the red-wall (x = L) corner and vice versa.
  const m = allianceMat(b, owner);
  const a: P2 = owner === 'blue' ? [L - C.SOURCE_CUT_X, 0] : [0, C.SOURCE_CUT_Y];
  const c: P2 = owner === 'blue' ? [L, C.SOURCE_CUT_Y] : [C.SOURCE_CUT_X, 0];
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const len = Math.hypot(dx, dy);
  const nx = dy / len;
  const ny = -dx / len; // outward
  const mid: P2 = [(a[0] + c[0]) / 2 + nx * 0.25, (a[1] + c[1]) / 2 + ny * 0.25];
  const h = Math.atan2(dy, dx);
  b.box(mid[0], mid[1], 0.95, 1.25, len * 0.8, 0.45, h, m, { collide: false });
  b.box(mid[0], mid[1], 1.25, 1.9, len * 0.8, 0.08, h, b.mat.blackPlastic, { collide: false });
}
