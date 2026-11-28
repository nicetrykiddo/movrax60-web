import { expect, test } from '@playwright/test';
import { Quaternion, Ray, Vector3 } from 'three';
import { ClothSimulation, clothShader } from '../cloth-response';
import { ClothContact } from '../cloth-contact';
import { FlagGrip } from '../flag-grip';

test('grabbing the upper and middle cloth moves each grip around the fixed hoist', () => {
  const cloth = new ClothSimulation();
  const uv = cloth.collider.geometry.getAttribute('uv');
  const grips = [
    { u: 0.68, v: 0.74, movement: new Vector3(-0.5, 0.39, 0.15) },
    { u: 0.5, v: 0.42, movement: new Vector3(0.15, 0.42, 0.16) },
  ];

  for (const { u, v, movement } of grips) {
    cloth.reset();
    const start = cloth.grab(u, v);
    cloth.pull(start.clone().add(movement));
    for (let i = 0; i < 26; i++) cloth.advance(1 / 60);

    const lifted = cloth.grab(u, v).sub(start);
    expect(lifted.y).toBeGreaterThan(0.25);
    expect(Math.sign(lifted.x)).toBe(Math.sign(movement.x));
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) === 0) {
        const point = i * 3;
        expect(cloth.positions.slice(point, point + 3)).toEqual(
          cloth.rest.slice(point, point + 3),
        );
      }
    }

    cloth.release();
    for (let i = 0; i < 140; i++) cloth.advance(1 / 60);
    expect(cloth.grab(u, v).distanceTo(start)).toBeLessThan(0.06);
  }
  cloth.dispose();
});

test('the cloth shader blends neighboring rotations through a half-turn', async ({
  page,
}) => {
  const result = await page.evaluate((source) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('WebGL2 is required for the cloth shader test');
    function compile(type: number, code: string) {
      const ctx = gl!;
      const shader = ctx.createShader(type)!;
      ctx.shaderSource(shader, code);
      ctx.compileShader(shader);
      if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) {
        throw new Error(
          ctx.getShaderInfoLog(shader) ?? 'Shader compilation failed',
        );
      }
      return shader;
    }

    const program = gl.createProgram()!;
    gl.attachShader(
      program,
      compile(
        gl.VERTEX_SHADER,
        `#version 300 es
      #define attribute in
      ${source}
      out float up;
      void main() {
        vec4 fold = sampleCloth(clothRotation, true);
        up = rotateWithCloth(vec3(0., 1., 0.), fold).y;
        gl_Position = vec4(gl_VertexID == 1 ? 3. : -1.,
                           gl_VertexID == 2 ? 3. : -1., 0., 1.);
      }`,
      ),
    );
    gl.attachShader(
      program,
      compile(
        gl.FRAGMENT_SHADER,
        `#version 300 es
      precision highp float;
      in float up;
      out vec4 color;
      void main() { color = vec4(up * .5 + .5, 0., 0., 1.); }`,
      ),
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? 'Shader link failed');
    gl.useProgram(program);

    const c = Math.cos(Math.PI / 360),
      s = Math.sin(Math.PI / 360);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA32F,
      2,
      2,
      0,
      gl.RGBA,
      gl.FLOAT,
      new Float32Array([c, 0, 0, s, -c, 0, 0, s, -c, 0, 0, s, c, 0, 0, s]),
    );
    gl.vertexAttrib3f(
      gl.getAttribLocation(program, '_cloth'),
      0.25 / 26,
      0.25 / 20,
      0,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const pixel = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return Array.from(pixel);
  }, clothShader);
  // The midpoint is upside down. Blending the signed quaternions directly
  // would cancel the turn and make the cloth briefly light as right side up.
  expect(result[0]).toBeLessThan(3);
  expect(result[3]).toBe(255);
});

test('the fringe swings during a reversal and hangs below the moving edge', () => {
  const cloth = new ClothSimulation();
  const origin = cloth.grab(0.9, 0.08);
  const channel = cloth.fringe.image.data as Float32Array;
  const tip = new Vector3();
  const orientation = new Quaternion();
  let swing = 0;

  for (let frame = 0; frame < 66; frame++) {
    const direction = Math.floor(frame / 11) % 2 ? 1 : -1;
    cloth.pull(
      origin
        .clone()
        .add(new Vector3(-0.48, direction * 0.32, direction * 0.41)),
    );
    cloth.advance(1 / 60);
    for (let point = 0; point < channel.length; point += 4) {
      orientation.fromArray(channel, point);
      tip.set(0, -1, 0).applyQuaternion(orientation);
      expect(tip.y).toBeLessThan(-0.15);
      swing = Math.max(swing, Math.hypot(tip.x, tip.z));
    }
  }
  expect(swing).toBeGreaterThan(0.2);
  cloth.dispose();
});

test('an edge sweeping completely through a face stops on its original side', () => {
  const collision = new ClothContact(3, [0, 1, 2, 3, 4, 5]);
  const mass = new Float32Array([0, 0, 0, 1, 1, 1]);
  for (const side of [-1, 1]) {
    const before = new Float32Array([
      -1,
      -1,
      0,
      1,
      -1,
      0,
      0,
      1,
      0,
      -0.2,
      0,
      side * 0.3,
      0.2,
      0,
      side * 0.3,
      0,
      0.2,
      side * 0.3,
    ]);
    const after = before.slice();
    for (let i = 9; i < after.length; i += 3) {
      after[i] += 0.24;
      after[i + 2] = -side * 0.3;
    }
    collision.solve(before, after, mass);

    for (let i = 9; i < after.length; i += 3) {
      expect(after[i + 2] * side).toBeGreaterThan(0.02);
      expect(after[i] - before[i]).toBeGreaterThan(0.12);
      expect(after[i] - before[i]).toBeLessThan(0.24);
    }
    expect(after.slice(0, 9)).toEqual(before.slice(0, 9));
  }
});

test('the lower corner can buckle and reverse without the edge crossing the flag', () => {
  const cloth = new ClothSimulation();
  const geometry = cloth.collider.geometry;
  const uv = geometry.getAttribute('uv');
  const indices = geometry.index!.array;
  const columns =
    Array.from(uv.array).findIndex(
      (value, index) => value > 0 && index % 2 === 1,
    ) >> 1;
  const perimeter: Array<[number, number]> = [];
  for (let point = 0; point < uv.count; point++) {
    const x = uv.getX(point),
      y = uv.getY(point);
    if (x < 1 && (y === 0 || y === 1)) perimeter.push([point, point + 1]);
    if (y < 1 && (x === 0 || x === 1)) perimeter.push([point, point + columns]);
  }
  const ray = new Ray(),
    hit = new Vector3();
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  const pull = new Vector3();
  const origin = cloth.grab(0.985, 0.055);

  for (let frame = 0; frame < 56; frame++) {
    const forward = frame % 24 < 12;
    pull
      .copy(origin)
      .add(new Vector3(-0.92, forward ? 0.4 : -0.35, forward ? 0.55 : -0.6));
    cloth.pull(pull);
    cloth.advance(1 / 120);

    const points = cloth.positions;
    for (const [first, second] of perimeter) {
      ray.origin.fromArray(points, first * 3);
      ray.direction.fromArray(points, second * 3).sub(ray.origin);
      const length = ray.direction.length();
      ray.direction.divideScalar(length);
      for (let face = 0; face < indices.length; face += 3) {
        const x = indices[face],
          y = indices[face + 1],
          z = indices[face + 2];
        if (
          x === first ||
          y === first ||
          z === first ||
          x === second ||
          y === second ||
          z === second
        )
          continue;
        a.fromArray(points, x * 3);
        b.fromArray(points, y * 3);
        c.fromArray(points, z * 3);
        if (
          ray.intersectTriangle(a, b, c, false, hit) &&
          hit.distanceTo(ray.origin) < length - 0.00001
        )
          throw new Error(
            `Edge ${first}–${second} crossed face ${face / 3} on step ${frame}`,
          );
      }
    }
  }
  expect(cloth.grab(0.985, 0.055).distanceTo(origin)).toBeGreaterThan(0.2);
  cloth.dispose();
});

test('a fabric grab pulls forward and pushes back from either viewing side', () => {
  const cloth = new ClothSimulation();
  const target = new Vector3();
  const up = new Vector3(0, 1, 0);

  for (const side of [-1, 1]) {
    for (const direction of [-1, 1]) {
      cloth.reset();
      const origin = cloth.grab(0.83, 0.49);
      const view = new Vector3(0, 0, -side);
      const eye = origin.clone().addScaledVector(view, -8);
      const grip = new FlagGrip(
        origin,
        origin,
        origin.clone().add(new Vector3(-3.25, 0, 0)),
        view,
        up,
      );
      const pointer = origin
        .clone()
        .add(new Vector3(-0.38, direction * 0.93, 0));
      const ray = new Ray(eye, pointer.sub(eye).normalize());
      expect(grip.target(ray, target)).toBe(target);
      cloth.pull(target);
      for (let frame = 0; frame < 45; frame++) cloth.advance(1 / 120);

      const bent = cloth.grab(0.83, 0.49);
      expect((bent.z - origin.z) * side * direction).toBeGreaterThan(0.43);
      cloth.release();
      cloth.advance(1 / 120);
      expect(cloth.grab(0.83, 0.49).distanceTo(bent)).toBeLessThan(0.1);
    }
  }
  cloth.dispose();
});
