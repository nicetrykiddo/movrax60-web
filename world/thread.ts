import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from './material';

export function strands(scene: T.Group) {
  const next = random(67);
  const ivory: T.BufferGeometry[] = [],
    red: T.BufferGeometry[] = [];
  function rope(path: T.Vector3[], radius: number, pale: boolean) {
    const curve = new T.CatmullRomCurve3(path);
    const group = pale ? ivory : red;
    const steps = 100;
    const frames = curve.computeFrenetFrames(steps, false);
    const points = curve.getSpacedPoints(steps);
    for (let j = 0; j < 4; j++) {
      const strand = points.map((point, k) => {
        const phase = (j * Math.PI) / 2 + k * 0.55;
        return point
          .clone()
          .addScaledVector(frames.normals[k], Math.cos(phase) * radius * 0.55)
          .addScaledVector(
            frames.binormals[k],
            Math.sin(phase) * radius * 0.55,
          );
      });
      group.push(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(strand),
          steps,
          radius * 0.49,
          5,
        ),
      );
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const line = [
        [side * 6.6, 3 + t, 6],
        [side * (3.46 + t * 0.65), -0.09 + t, 5],
        [side * (2.32 + t * 0.9), -1.39 + t * 0.51, 4],
        [side * 2.1, -3.45 - t, 0.3],
        [side * 5, -5, -4],
      ];
      rope(
        line.map(([x, y, z]) => new T.Vector3(x, y, z)),
        i === 0 ? 0.061 : 0.005 + next() * 0.013,
        i === 5,
      );
    }
  }
  const foreground = new T.Group();
  foreground.add(bundle(ivory, 0xc29468), bundle(red, 0x790d1b));
  scene.add(foreground);
  ivory.length = red.length = 0;
  const tunnel = new T.Group();
  for (let i = 0; i < 32; i++) {
    const angle = (Math.PI * 2 * i) / 32;
    const path = [];
    const spread = 0.6 + next();
    for (let k = 0; k <= 10; k++) {
      const phi = angle + Math.sin(k * 0.76 + angle * 0.48) * 0.56 + k * 0.2;
      const radius =
        [0.44, 0.89, 1.56, 2.11, 2.43, 3.6, 4.3, 4.72, 4.78, 5, 6][k] * spread;
      path.push(
        new T.Vector3(
          Math.cos(phi) * radius,
          Math.sin(phi) * radius,
          -0.75 - k * 1.95,
        ),
      );
    }
    rope(path, 0.009 + next() ** 2 * 0.052, i % 4 === 0);
  }
  function bundle(parts: T.BufferGeometry[], color: number) {
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.48,
      metalness: 0.27,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec2 yarn;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nyarn=uv;',
        );
      shader.fragmentShader =
        'varying vec2 yarn;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      float twist = (yarn.y*7.+yarn.x*234.);
      diffuseColor.rgb*=1.+.23*sin(6.28318*twist)*(1.-smoothstep(.2,1.,fwidth(twist)));`,
        );
    };
    return new T.Mesh(mergeGeometries(parts), mat);
  }
  tunnel.add(bundle(ivory, 0xe2b994), bundle(red, 0x8c0e19));
  scene.add(tunnel);
  const exit = tunnel.clone();
  exit.rotation.y = Math.PI;
  exit.position.z = -72;
  scene.add(exit);
  return (p: number, time: number) => {
    foreground.visible = p < 0.095;
    foreground.rotation.z = 0.034 * Math.sin(time * 0.27);
    tunnel.visible = p > 0.072 && p < 0.33;
    const width = 1 + T.MathUtils.smoothstep(p, 0.185, 0.249) * 3.3;
    tunnel.scale.set(width, width, 1);
    tunnel.rotation.z = 0.012 * Math.sin(time * 0.35) + p * 2;
    exit.visible = p > 0.837 && p < 0.991;
    const iris = 1 + T.MathUtils.smoothstep(p, 0.95, 0.995) * 19;
    exit.scale.set(iris, iris, 1);
    exit.rotation.z = (1 - p) * 3;
  };
}
