import * as T from 'three';
import { random, paint } from './material';

export function keep(scene: T.Scene) {
  const draft = new T.Group();
  const rng = random(989);
  const grain = paint(512, 512, (c) => {
    c.fillStyle = '#888';
    c.fillRect(0, 0, 512, 512);
    for (let n = 2; n <= 512; n *= 2) {
      const s = 512 / n;
      for (let i = 0; i < n * n; i++) {
        c.fillStyle = rng() > 0.5 ? '#fff1' : '#0001';
        c.fillRect((i % n) * s, Math.floor(i / n) * s, s, s);
      }
    }
  });
  grain.colorSpace = T.NoColorSpace;
  const stone = new T.MeshStandardMaterial({
    color: 0x687587,
    roughness: 0.94,
    map: grain,
    bumpMap: grain,
    bumpScale: 0.031,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xc8a06b,
    roughness: 0.38,
    metalness: 0.4,
  });
  const lamp = new T.MeshBasicMaterial({ color: 0xffdb9a });
  const batches = new Map<T.Material, T.Matrix4[]>();
  const temporary = new Map<T.Material, T.Matrix4[]>();
  let preview = false;
  const pivot = new T.Object3D();
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material = stone,
    angle = 0,
  ) {
    pivot.position.set(x, y, z);
    pivot.rotation.set(0, 0, angle);
    pivot.scale.set(w, h, d);
    pivot.updateMatrix();
    const list = preview ? temporary : batches;
    if (!list.has(m)) list.set(m, []);
    list.get(m)!.push(pivot.matrix.clone());
  }
  function pier(x: number, z: number, h: number, width: number) {
    block(x, h / 2 - 5, z, width, h, width);
    for (let i = 0; i < 5; i++) {
      const y = h - 5 - i * 0.17;
      block(
        x,
        y,
        z,
        width * (1.32 - i * 0.069),
        0.15,
        width * (1.32 - i * 0.069),
        i === 2 ? brass : stone,
      );
    }
    for (const s of [-1, 1])
      block(
        x + width * 0.38 * s,
        (h - 5) / 2 - 1,
        z + width * 0.48,
        0.115,
        h - 4,
        0.19,
      );
  }
  for (const side of [-1, 1]) {
    preview = true;
    for (let i = 0; i < 15; i++) {
      const z = -7 - i * 3.45;
      const x = side * 4.36;
      pier(x, z, 9.8, 1.02);
      block(side * 4.08, -1.82, z, 1, 0.29, 3.5);
      block(side * 4, -1.56, z, 0.68, 0.2, 3.5, brass);
      block(side * 3.865, 0.56, z, 0.11, 1.6, 0.114, lamp);
      block(side * 3.84, 0.56, z, 0.09, 1.92, 0.075, brass);
      for (let k = 0; k < 13; k++) {
        const a = ((Math.PI / 2) * k) / 12;
        block(
          side * (4.35 * Math.cos(a)),
          4.76 + 4.35 * Math.sin(a),
          z,
          0.51,
          0.57,
          0.94,
          stone,
          side * a,
        );
      }
      if (i % 5 === 0) {
        const fire = new T.PointLight(0xffb065, 10, 6);
        fire.position.set(side * 3.46, 0.48, z + 0.34);
        draft.add(fire);
      }
    }
    preview = false;
    for (let i = 0; i < 11; i++)
      block(side * 4.18, -7, -7 - 4.8 * i, 1.7, 9.6, 1.5);
  }
  for (let n = 0; n < 49; n++) {
    const center = 7 - n * 1.51;
    preview = center < -7 && center > -59.8;
    for (let k = 0; k < 7; k++)
      block(
        (k - 3) * 1.17,
        -2.53 - rng() * 0.029,
        7 - n * 1.51,
        1.168,
        0.49,
        1.5,
      );
    for (const side of [-1, 1])
      block(side * 2.84, -2.281, 7 - n * 1.51, 0.04, 0.015, 1.51, brass);
  }
  scene.add(draft);
  for (const [target, parts] of [
    [scene, batches],
    [draft, temporary],
  ] as const)
    for (const [material, matrices] of parts) {
      const batch = new T.InstancedMesh(
        new T.BoxGeometry(1, 1, 1),
        material,
        matrices.length,
      );
      matrices.forEach((m, i) => batch.setMatrixAt(i, m));
      target.add(batch);
    }
  return { brass, draft };
}

export function towers(scene: T.Scene, model: T.Group, stone: T.Texture) {
  const source = model.getObjectByName('Tower') as T.Mesh<
    T.BufferGeometry,
    T.Material
  >;
  if (!source?.isMesh || !source.geometry.hasAttribute('uv'))
    throw Error('Tower mesh missing');
  stone.colorSpace = T.SRGBColorSpace;
  stone.flipY = false;
  stone.anisotropy = 4;
  source.material.dispose();
  const surface = new T.MeshBasicMaterial({ map: stone, toneMapped: false });
  const rng = random(243);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const tower = new T.Mesh(source.geometry, surface);
      const far = i % 2 === 1;
      const scale = (far ? 1.08 : 0.73) + rng() * 0.45;
      tower.position.set(
        side * ((far ? 23 : 10) + rng() * 7),
        -5.4 - rng() * 5,
        -13 - i * 5 - rng() * 3,
      );
      tower.scale.setScalar(scale);
      scene.add(tower);
    }
  }
}
