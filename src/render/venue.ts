import * as THREE from 'three';

/*
 * The venue around the field: concrete floor, stepped stands with seat rows and rails, a seated crowd
 * (bodies + heads, muted clothing), hall walls, the overhead light trusses and the big screen. Instanced
 * where there are many copies. Purely visual.
 */

/** Deterministic random so the crowd is the same every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function concreteTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(256, 256);
  const r = rng(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 150 + r() * 40;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  // Slab joints.
  c.strokeStyle = 'rgba(40,40,40,0.5)';
  c.lineWidth = 2;
  c.strokeRect(1, 1, 254, 254);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(18, 12);
  t.anisotropy = 8;
  return t;
}

export function buildVenue(scene: THREE.Scene) {
  const rand = rng(1323);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();

  // Sealed concrete floor around the field (slab joints every 5 m).
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 60),
    new THREE.MeshStandardMaterial({ color: 0x2a2c30, map: concreteTexture(), roughness: 0.62, metalness: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.002;
  floor.receiveShadow = true;
  scene.add(floor);

  // Stands: stepped tiers on both long sides, a riser face and a tread per tier.
  const tiers = 9;
  const tierRise = 0.45;
  const tierRun = 0.9;
  const y0 = 0.25;
  const standLen = 32;
  const seatGeo = new THREE.BoxGeometry(1, 1, 1);
  const standMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.8 });
  const stands = new THREE.InstancedMesh(seatGeo, standMat, tiers * 2);
  let k = 0;
  for (const side of [-1, 1]) {
    for (let t = 0; t < tiers; t++) {
      const z = side * (8.5 + t * tierRun);
      m.compose(v.set(0, y0 + t * tierRise, z), q, s.set(standLen, 0.5 + t * 0.9, tierRun));
      stands.setMatrixAt(k++, m);
    }
  }
  stands.receiveShadow = true;
  scene.add(stands);

  // Seat rows: a dark plastic seat back on every tier.
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.55 });
  const seats = new THREE.InstancedMesh(seatGeo, seatMat, tiers * 2);
  k = 0;
  for (const side of [-1, 1]) {
    for (let t = 0; t < tiers; t++) {
      const top = y0 + t * tierRise + (0.5 + t * 0.9) / 2;
      m.compose(v.set(0, top + 0.22, side * (8.5 + t * tierRun + 0.3)), q, s.set(standLen - 0.6, 0.44, 0.06));
      seats.setMatrixAt(k++, m);
    }
  }
  scene.add(seats);

  // Front rail of the stands (brushed steel tube on posts).
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.35, metalness: 0.9 });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, standLen, 10), railMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, y0 + 0.5 / 2 + 1.0, side * (8.5 - tierRun / 2 + 0.05));
    scene.add(rail);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), railMat, 17);
    for (let i = 0; i < 17; i++) {
      m.compose(v.set(-standLen / 2 + i * (standLen / 16), y0 + 0.5 / 2 + 0.5, side * (8.5 - tierRun / 2 + 0.05)), q, s.set(1, 1, 1));
      posts.setMatrixAt(i, m);
    }
    scene.add(posts);
  }

  // Crowd: seated people. The stands sit in the dark outside the field lights, so the crowd is kept
  // dim: it should read as a textured audience, not as bright figures next to the robots. Each figure
  // has human proportions (a lathed upper body with shoulders wider than the head, a neck, an oval head
  // and a hair cap) so they do not read as peg dolls: shoulders about 0.46 m across and 0.26 m deep,
  // head 0.16 m wide and 0.22 m tall.
  const people = 1400;
  const body: [number, number][] = [
    [0, 0], [0.17, 0], [0.175, 0.08], [0.155, 0.22], [0.17, 0.34], [0.19, 0.43], [0.175, 0.49],
    [0.11, 0.535], [0.055, 0.555], [0.048, 0.62], [0, 0.62],
  ];
  const torsoGeo = new THREE.LatheGeometry(body.map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const headGeo = new THREE.SphereGeometry(0.1, 10, 8);
  const hairGeo = new THREE.SphereGeometry(0.106, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const clothMat = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const torsos = new THREE.InstancedMesh(torsoGeo, clothMat, people);
  const heads = new THREE.InstancedMesh(headGeo, skinMat, people);
  const hair = new THREE.InstancedMesh(hairGeo, hairMat, people);
  const shirts = [0x2f74ff, 0xd8262f, 0xf2b134, 0xe8e8e8, 0x17b3a3, 0x6a3fb5, 0x2b2b2b, 0xff7a1a, 0x3a4a5a, 0x1f8a3a, 0x8a1f2a, 0x555555];
  const skins = [0xf1c8a8, 0xd9a582, 0xb07a55, 0x8a5a3c, 0x5e3b26, 0xe8b996];
  const hairs = [0x16110d, 0x241a12, 0x3a2617, 0x5a3c22, 0x8c7350, 0x6e6e6e];
  const c = new THREE.Color();
  const e = new THREE.Euler();
  for (let i = 0; i < people; i++) {
    const side = i % 2 ? 1 : -1;
    const t = Math.floor(rand() * tiers);
    const x = (rand() - 0.5) * (standLen - 2);
    const top = y0 + t * tierRise + (0.5 + t * 0.9) / 2;
    const z = side * (8.5 + t * tierRun + 0.12);
    const k = 0.92 + rand() * 0.14; // build
    const h = k * (0.95 + rand() * 0.1); // sitting height
    const lean = (rand() - 0.5) * 0.15;
    q.setFromEuler(e.set(side * 0.08, 0, lean));
    m.compose(v.set(x, top, z), q, s.set(1.2 * k, h, 0.7 * k));
    torsos.setMatrixAt(i, m);
    torsos.setColorAt(i, c.setHex(shirts[(rand() * shirts.length) | 0]).multiplyScalar(0.05 + rand() * 0.06));
    // Head on the neck, following the lean; turned a little toward the action.
    const hx = x - Math.sin(lean) * 0.62 * h;
    const hy = top + 0.725 * h;
    const hz = z - side * 0.04;
    q.setFromEuler(e.set(side * 0.05, (rand() - 0.5) * 0.6, lean * 0.5));
    m.compose(v.set(hx, hy, hz), q, s.set(0.82 * k, 1.12 * k, 0.92 * k));
    heads.setMatrixAt(i, m);
    heads.setColorAt(i, c.setHex(skins[(rand() * skins.length) | 0]).multiplyScalar(0.14));
    // Hair cap over the crown and the back of the head (away from the field).
    m.compose(v.set(hx, hy + 0.004, hz + side * 0.012), q, s.set(0.84 * k, 1.12 * k, 0.96 * k));
    hair.setMatrixAt(i, m);
    hair.setColorAt(i, c.setHex(hairs[(rand() * hairs.length) | 0]).multiplyScalar(0.35));
  }
  scene.add(torsos, heads, hair);

  // Hall walls behind the stands and at the ends, fading into the dark.
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.9 });
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(90, 18), wallMat);
    w.position.set(0, 9, side * 18);
    w.rotation.y = side > 0 ? Math.PI : 0;
    scene.add(w);
    const e = new THREE.Mesh(new THREE.PlaneGeometry(40, 18), wallMat);
    e.position.set(side * 30, 9, 0);
    e.rotation.y = -side * (Math.PI / 2);
    scene.add(e);
  }

  // Overhead light rig: trusses with emissive panels (the bloom pass makes them glow; no real light cost).
  const panelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dd, emissiveIntensity: 3 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.5, metalness: 0.6 });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6, metalness: 0.6 });
  for (const z of [-3.2, 3.2]) {
    // Box truss: four chords and zig-zag lacing.
    for (const [dy, dz] of [[0.15, 0.15], [0.15, -0.15], [-0.15, 0.15], [-0.15, -0.15]]) {
      const chord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 22, 8), trussMat);
      chord.rotation.z = Math.PI / 2;
      chord.position.set(0, 9.2 + dy, z + dz);
      scene.add(chord);
    }
    const lace = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), trussMat, 88);
    let n = 0;
    for (let i = 0; i < 44; i++) {
      const x = -11 + i * 0.5 + 0.25;
      for (const dz of [0.15, -0.15]) {
        q.setFromEuler(new THREE.Euler(0, 0, i % 2 ? Math.PI / 4 : -Math.PI / 4));
        m.compose(v.set(x, 9.2, z + dz), q, s.set(1, 1, 1));
        lace.setMatrixAt(n++, m);
      }
    }
    scene.add(lace);
    for (let x = -9; x <= 9; x += 3) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.7), housingMat);
      housing.position.set(x, 8.92, z);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.6), panelMat);
      p.position.set(x, 8.83, z);
      scene.add(housing, p);
    }
  }

  // Big screen at the far end, in a dark frame.
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9.4, 4.4, 0.2), housingMat);
  frame.position.set(0, 6, -16.1);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: 0x15284a, emissiveIntensity: 1 }));
  screen.position.set(0, 6, -15.99);
  scene.add(frame, screen);
}
