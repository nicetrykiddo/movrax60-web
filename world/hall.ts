import * as T from 'three';
import { ClothSimulation, clothGrid } from '../cloth-response';
import { wordmark } from './wordmark';
import { paint } from './material';
import { range } from './range';
import { arcade } from './arcade';
import { keep } from './keep';
import { stops } from '../flag-track';
import { silk } from './light';

export type Story = {
  name: string;
};

const { lerp, smoothstep: smooth } = T.MathUtils;
function lattice(geometry: T.BufferGeometry) {
  const uv = geometry.getAttribute('uv');
  const pos = geometry.getAttribute('position');
  const { columns, rows, count } = clothGrid;
  const grid = new Float32Array(count * 3);
  const found = new Set<number>();
  for (let i = 0; i < uv.count; i++) {
    const x = (columns - 1) * uv.getX(i);
    const y = (rows - 1) * (1 - uv.getY(i));
    const col = Math.round(x),
      row = Math.round(y);
    if (Math.abs(x - col) > 0.01 || Math.abs(y - row) > 0.01) continue;
    const cell = row * columns + col;
    found.add(cell);
    grid.set([pos.getX(i), pos.getY(i), pos.getZ(i)], cell * 3);
  }
  if (found.size !== count) throw Error('Incomplete cloth grid');
  return new ClothSimulation((u, v, out) =>
    out.fromArray(
      grid,
      (Math.round((rows - 1) * v) * columns + Math.round(u * (columns - 1))) *
        3,
    ),
  );
}

export function hall(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  story: Story,
  flag: T.Mesh<T.BufferGeometry, T.Material>,
  light: T.Texture,
  relief: T.Texture,
) {
  const sim = lattice(flag.geometry);
  light.colorSpace = T.SRGBColorSpace;
  light.anisotropy = 4;
  relief.anisotropy = 2;
  const cloth = silk(sim, light, relief);
  flag.material.dispose();
  flag.material = cloth;
  flag.frustumCulled = false;

  const title = wordmark(story.name);
  const key = new T.DirectionalLight(0xd5e8ff, 2.67);
  key.position.set(12, 11, -6);
  const fill = new T.HemisphereLight(0xc6dfff, 0x252033, 1.13);
  scene.add(flag, title, key, fill);
  camera.far = 360;
  scene.fog = new T.FogExp2(0x7798b8, 0.011);
  const sky = range(scene);
  const { brass, draft } = keep(scene);
  let release: (() => void) | undefined;
  const pole = new T.Mesh(
    new T.CylinderGeometry(0.033, 0.058, 4.52, 20),
    brass,
  );
  pole.position.set(-2.32, -0.17, 0);
  const socket = new T.Mesh(
    new T.CylinderGeometry(0.092, 0.19, 0.2, 24),
    brass,
  );
  socket.position.set(pole.position.x, -2.225, 0);
  const shade = paint(128, 128, (ctx) => {
    const fade = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    fade.addColorStop(0, 'rgba(0,3,9,0.86)');
    fade.addColorStop(0.45, 'rgba(0,3,9,0.26)');
    fade.addColorStop(1, 'rgba(0,3,9,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.22, 1.22),
    new T.MeshBasicMaterial({
      map: shade,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(pole.position.x, -2.28, 0);
  scene.add(pole, socket, shadow);
  const path = new T.CatmullRomCurve3(
    stops.map((stop) => new T.Vector3(0, 0, stop.z)),
  );
  const pos = new T.Vector3();
  return {
    simulation: sim,
    landscape: sky.install,
    install(
      model: T.Group,
      stone: T.Texture,
      relief: T.Texture,
      rough: T.Texture,
      detail: T.Texture,
    ) {
      release = arcade(scene, model, stone, relief, rough, detail);
      draft.visible = false;
    },
    update(
      p: number,
      time: number,
      x: number,
      y: number,
      hand: T.Vector3,
      compact: boolean,
      portrait: boolean,
    ) {
      sky.update(time);
      const aspect = camera.aspect;
      const home = Math.max(compact ? 8.35 : 7.35, 5.59 / aspect);
      const departure = smooth(p, 0, 0.68);
      const outside = smooth(p, stops.length - 1.88, stops.length - 1);
      path.getPoint(p / (stops.length - 1), pos);
      const turn = Math.sin(Math.PI * departure);
      const side =
        (1.08 - outside * 0.87) * Math.sin(Math.PI * p * 0.74) * departure;
      pos.x = side - 1.95 * turn + x * 0.09;
      pos.y =
        lerp(home * (portrait ? 0.014 : 0.047), 0.14, departure) +
        y * 0.07 +
        0.12 * Math.sin(p * 4);
      pos.z += Math.max(0, home * 1.32 - stops[0].z) * (1 - departure);
      camera.position.copy(pos);
      camera.lookAt(
        pos.x * 0.64 + 0.74 * departure + outside * 0.87 - 0.1 + x * 0.24,
        pos.y * 0.62 + y * 0.17 + 0.48 * outside,
        pos.z - 9,
      );
      camera.rotateZ(0.019 * Math.sin(p * 3) - 0.012);
      camera.fov = lerp(
        T.MathUtils.radToDeg(2 * Math.atan(home / (2 * Math.max(0.3, pos.z)))),
        portrait ? 65 : 53,
        departure,
      );
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const opacity = 1 - smooth(p, 0.005, 0.11);
      title.visible = opacity > 0.001;
      if (title.visible) {
        const distance = pos.z + 1.67;
        const h = 2 * distance * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
        const size =
          Math.min((portrait ? 0.89 : 0.764) * aspect, compact ? 0.93 : 1.277) *
          h;
        title.position
          .set(
            x * 0.024,
            h * ((portrait ? 0.239 : 0.258) + p * 1.15),
            -distance,
          )
          .applyMatrix4(camera.matrixWorld);
        title.scale.set(size, (size * 840) / 5015, 1);
        title.quaternion.copy(camera.quaternion);
        title.material.opacity = opacity;
      }
      flag.position.y = smooth(p, 0.31, 0.67) * 4.35;
      pole.scale.y = 1 + flag.position.y / pole.geometry.parameters.height;
      pole.position.y = flag.position.y / 2 - 0.17;

      pole.visible = p < 0.79;
      flag.visible = p < 0.79;
      cloth.uniforms.hand.value.copy(hand);
      cloth.uniforms.time.value = time;
      cloth.uniforms.gust.value = 1 - hand.z * 0.85;
    },
    dispose() {
      release?.();
      sim.dispose();
      light.dispose();
      relief.dispose();
    },
  };
}
