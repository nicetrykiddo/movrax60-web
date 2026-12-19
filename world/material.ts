import * as T from 'three';

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function paint(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new T.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function patina() {
  const next = random(212);
  const texture = paint(512, 512, (ctx) => {
    const pixels = ctx.createImageData(512, 512);
    const data = pixels.data;
    for (let y = 0; y < 512; y++) {
      const brush = next() * 46;
      for (let x = 0; x < 512; x++) {
        const i = 4 * (512 * y + x);
        data[i] = data[i + 1] = data[i + 2] = 106 + brush + next() * 95;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    ctx.strokeStyle = '#fff5';
    for (let i = 0; i < 480; i++) {
      ctx.beginPath();
      const x = next() * 512,
        y = next() * 512;
      ctx.moveTo(x, y);
      ctx.lineTo(x + next() * 35, y + next() * 6);
      ctx.stroke();
    }
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.NoColorSpace;
  return texture;
}

export function metal(texture: T.Texture, color: number, roughness = 0.64) {
  return new T.MeshStandardMaterial({
    color,
    metalness: 0.58,
    roughness,
    roughnessMap: texture,
    bumpMap: texture,
    bumpScale: 0.018,
  });
}

export function ring(
  radius: number,
  thickness: number,
  mat: T.Material,
  depth = 0,
) {
  const mesh = new T.Mesh(new T.TorusGeometry(radius, thickness, 10, 96), mat);
  mesh.position.z = depth;
  return mesh;
}

export function ticks(
  radius: number,
  count: number,
  width: number,
  height: number,
  mat: T.Material,
) {
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(width, height, 0.035),
    mat,
    count,
  );
  const pivot = new T.Object3D();
  for (let i = 0; i < count; i++) {
    const phi = (i / count) * Math.PI * 2;
    pivot.position.set(-Math.sin(phi) * radius, Math.cos(phi) * radius, 0);
    pivot.rotation.z = phi;
    pivot.scale.y = i % 5 === 0 ? 1.8 : 1;
    pivot.updateMatrix();
    mesh.setMatrixAt(i, pivot.matrix);
  }
  return mesh;
}

export function disk(radius: number, depth: number, material: T.Material) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radius, radius, depth, 64),
    material,
  );
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function stamp(texture: T.Texture, radius: number, z: number) {
  const mesh = new T.Mesh(
    new T.CircleGeometry(radius, 80),
    new T.MeshStandardMaterial({
      map: texture,
      roughness: 0.58,
      metalness: 0.18,
      bumpMap: texture,
      bumpScale: 0.02,
    }),
  );
  mesh.position.z = z;
  return mesh;
}
