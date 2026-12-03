import * as THREE from 'three';

/**
 * Scene baked into the reflection map (PMREM): a large dark hall with two rows of bright overhead
 * fixtures above the field, dim stands on the long sides and a glowing screen at one end. Colors above 1
 * act as light sources (MeshBasicMaterial is unlit).
 */
export function arenaEnvironment(): THREE.Scene {
  const env = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const lit = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });

  // Hall: dark walls, slightly brighter floor (carpet + lit field bounce).
  const hall = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0x15171c, side: THREE.BackSide }));
  hall.scale.set(80, 26, 60);
  hall.position.y = 12;
  env.add(hall);
  const floor = new THREE.Mesh(box, lit(0.32, 0.33, 0.35));
  floor.scale.set(18, 0.1, 9);
  floor.position.y = -0.9;
  env.add(floor);

  // Overhead fixtures: two trusses of panels over the field, plus dimmer house lights.
  const panel = lit(9, 8.6, 8);
  for (const z of [-3.2, 3.2]) {
    for (let x = -9; x <= 9; x += 3) {
      const p = new THREE.Mesh(box, panel);
      p.scale.set(1.2, 0.1, 0.8);
      p.position.set(x, 9, z);
      env.add(p);
    }
  }
  const house = lit(1.6, 1.5, 1.4);
  for (let x = -30; x <= 30; x += 10) {
    for (const z of [-20, 0, 20]) {
      const p = new THREE.Mesh(box, house);
      p.scale.set(2, 0.1, 2);
      p.position.set(x, 24, z);
      env.add(p);
    }
  }

  // Stands on the long sides (dim, a little color from the crowd), screen at the far end.
  for (const side of [-1, 1]) {
    const s = new THREE.Mesh(box, lit(0.12, 0.12, 0.15));
    s.scale.set(40, 8, 8);
    s.position.set(0, 4, side * 13);
    env.add(s);
  }
  const screen = new THREE.Mesh(box, lit(0.5, 0.8, 1.6));
  screen.scale.set(9, 4, 0.1);
  screen.position.set(0, 6, -16);
  env.add(screen);
  return env;
}
