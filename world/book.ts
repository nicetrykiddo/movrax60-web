import * as T from 'three';
import { metal, paint, random } from './material';
import type { Story } from './hall';

function print(story: Story, page: number) {
  return paint(512, 700, (ctx) => {
    const next = random(8);
    ctx.fillStyle = '#ead1aa';
    ctx.fillRect(0, 0, 512, 700);
    for (let i = 0; i < 46000; i++) {
      ctx.fillStyle = i % 2 ? '#7638201a' : '#ffffff3b';
      ctx.fillRect(next() * 512, next() * 700, 2, 1);
    }
    ctx.strokeStyle = '#81482a';
    ctx.lineWidth = 2;
    ctx.strokeRect(29, 31, 454, 638);
    ctx.strokeRect(35, 37, 442, 626);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#55291c';
    ctx.font = '18px monospace';
    ctx.fillText(story.name.toUpperCase(), 256, 95, 360);
    ctx.fillText('—   ' + (page + 1) + '   —', 256, 618);
    ctx.font = 'italic 54px Georgia';
    ctx.fillText(page % 2 ? story.event : story.title, 256, 208, 390);
    ctx.translate(256, 360);
    if (page % 2) {
      ctx.font = '112px Georgia';
      ctx.fillText('#' + story.rank, 0, 32);
      ctx.font = '24px Georgia';
      ctx.fillText(story.solved + ' solves', 0, 113);
      ctx.fillText(story.points.toLocaleString('en-GB') + ' points', 0, 158);
    } else {
      for (let i = 0; i < 24; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 113, 62, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(Math.PI / 24);
      }
      ctx.font = 'italic 22px Georgia';
      ctx.fillText('Field notes', 0, 179);
    }
  });
}

export function archive(scene: T.Group, texture: T.Texture, story: Story) {
  const book = new T.Group();
  book.position.z = -54;
  book.name = 'book';
  scene.add(book);
  const cover = metal(texture, 0x610f17, 0.86);
  const trim = metal(texture, 0xc5965d);
  const stack = new T.MeshStandardMaterial({
    color: 0xaf835a,
    roughness: 0.93,
    bumpMap: texture,
    bumpScale: 0.09,
  });
  for (const side of [-1, 1]) {
    const board = new T.Mesh(new T.BoxGeometry(2.02, 2.8, 0.12), cover);
    board.position.set(side * 1.01, 0, -0.18);
    const paper = new T.Mesh(new T.BoxGeometry(1.92, 2.64, 0.18), stack);
    paper.position.set(side * 0.96, 0, -0.033);
    book.add(board, paper);
    for (const y of [-1.31, 1.31]) {
      const corner = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.16), trim);
      corner.position.set(side * 1.93, y, -0.18);
      book.add(corner);
    }
  }
  const pages = Array.from({ length: 6 }, (_, i) => {
    const geometry = new T.PlaneGeometry(1.92, 2.64, 36, 6);
    const map = print(story, i);
    const material = new T.MeshStandardMaterial({
      map,
      roughness: 0.92,
      side: T.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        'vec2 ink=gl_FrontFacing?vMapUv:vec2(1.-vMapUv.x,vMapUv.y); diffuseColor*=texture2D(map,ink);',
      );
    };
    const sheet = new T.Mesh(geometry, material);
    book.add(sheet);
    return sheet;
  });
  return (p: number, time: number, x: number, y: number, hover: boolean) => {
    book.visible = p > 0.57 && p < 0.95;
    if (!book.visible) return;
    const turn = T.MathUtils.smoothstep(p, 0.751, 0.855);
    const exit = T.MathUtils.smoothstep(p, 0.842, 0.915);
    book.rotation.set(
      -0.32 + y * 0.13,
      0.35 - 0.58 * turn + x * 0.22,
      -0.19 + 0.27 * turn + exit * 0.6,
    );
    book.position.x = -exit * 4.8;
    book.position.y = Math.sin(time * 0.6) * 0.046 + Number(hover) * 0.04;
    pages.forEach((sheet, i) => {
      const leaf =
        i === 0
          ? 1
          : i === 5
            ? 0
            : T.MathUtils.smoothstep(
                turn,
                (i - 1) * 0.25,
                (i - 1) * 0.25 + 0.24,
              );
      const angle = leaf * Math.PI;
      const pos = sheet.geometry.attributes.position;
      const uv = sheet.geometry.attributes.uv;
      for (let k = 0; k < pos.count; k++) {
        const u = uv.getX(k);
        const lift = Math.sin(u * Math.PI) * (0.085 + 0.27 * Math.sin(angle));
        const bend =
          angle +
          0.086 * Math.cos(u * Math.PI) +
          Math.sin(angle) * (0.46 - u * 0.8);
        const distance = u * 1.91;
        pos.setX(k, distance * Math.cos(bend));
        pos.setZ(
          k,
          0.13 +
            distance * Math.sin(bend) +
            lift +
            0.014 * (leaf > 0.5 ? i : 5 - i) +
            0.013 * u * Math.sin(time + u * 3 + i),
        );
      }
      pos.needsUpdate = true;
      sheet.geometry.computeVertexNormals();
      sheet.geometry.computeBoundingSphere();
    });
  };
}
