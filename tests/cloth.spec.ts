import { expect, test } from '@playwright/test';
import { Quaternion, Vector3 } from 'three';
import { ClothSimulation, clothShader } from '../cloth-response';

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
      0.5 / 26,
      0.5 / 20,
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
