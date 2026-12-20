import * as T from 'three';
import { ClothSimulation, clothGrid } from '../cloth-response';
import { veil } from './veil';
import { city } from './city';
import { crag } from './crag';
import { mage } from './mage';
import { gate } from './gate';
import { gust } from './wind';
import { lights } from './lights';
import { weather } from './weather';
import { range } from './range';
import { arcade } from './arcade';
import { keep } from './keep';
import { stops } from '../flag-track';
import { silk } from './light';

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

  const climate = weather();
  const key = new T.DirectionalLight(0xd5e8ff, 2.67);
  key.position.set(12, 11, -6);
  const fill = new T.HemisphereLight(0xc6dfff, 0x252033, 1.13);
  scene.add(key, fill);
  camera.far = 360;
  scene.fog = new T.FogExp2(0x7798b8, 0.011);
  camera.layers.enable(1);
  const sky = range(scene, climate.uniforms);
  const layer = veil(scene, climate.uniforms);
  const skyline = city(scene, climate.uniforms);
  const doors = gate(scene);
  const stone = crag();
  const wizard = mage();
  const signal = lights(
    scene,
    camera,
    Number(
      document.querySelector<HTMLElement>('[data-players]')?.dataset.players ??
        document.querySelectorAll('.player-row').length,
    ),
  );
  let member = -1;
  const { brass, draft } = keep(scene);
  let release: (() => void) | undefined;
  const rig = new T.Group();
  const staff = new T.Group();
  const pole = new T.Mesh(
    new T.CylinderGeometry(0.024, 0.034, 3.92, 20),
    brass,
  );
  pole.position.y = 1.96;
  const finial = new T.Mesh(new T.SphereGeometry(0.058, 20, 16), brass);
  finial.position.y = 3.94;
  staff.position.set(1.26, 0, 0);
  staff.add(flag, pole, finial);
  rig.add(stone.root, wizard.root, staff);
  scene.add(rig);
  const local = new T.Matrix4();
  const tip = new T.Vector3();
  const path = new T.CatmullRomCurve3(
    stops.map((stop) => new T.Vector3(0, 0, stop.z)),
  );
  const pos = new T.Vector3();
  return {
    simulation: sim,
    climate,
    highlight(index: number) {
      member = index;
    },
    pulse: layer.pulse,
    localDirection(v: T.Vector3) {
      return v.transformDirection(local);
    },
    localRay(ray: T.Ray) {
      ray.applyMatrix4(local);
    },
    landscape: sky.install,
    install(
      model: T.Group,
      stone: T.Texture,
      relief: T.Texture,
      rough: T.Texture,
      detail: T.Texture,
    ) {
      release = arcade(
        scene,
        model,
        stone,
        relief,
        rough,
        detail,
        climate.uniforms,
      );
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
      intro: number,
      steer: number,
    ) {
      sky.update(time);
      skyline(time);
      stone.update(time);
      wizard.update(time, gust(time));
      layer.update(time, p, x, y);
      const { dawn, dusk, rain } = climate.uniforms;
      key.intensity =
        1.46 + dawn.value * 1.8 + dusk.value * 0.82 - rain.value * 0.24;
      key.color.setRGB(
        0.57 + dawn.value * 0.43 + dusk.value * 0.43,
        0.75 + dawn.value * 0.12 - dusk.value * 0.23,
        1 - dawn.value * 0.35 - dusk.value * 0.53,
      );
      fill.intensity = 0.82 + dawn.value * 0.46;
      scene.fog!.color.setRGB(
        0.066 + 0.29 * dawn.value + 0.22 * dusk.value,
        0.13 + 0.16 * dawn.value,
        0.22 + 0.05 * dawn.value,
      );
      cloth.uniforms.lighting.value.set(
        0.85 + 0.23 * dawn.value + 0.16 * dusk.value,
        0.9 + 0.08 * dawn.value - 0.14 * dusk.value,
        1 - 0.1 * dawn.value - 0.18 * dusk.value,
      );
      const aspect = camera.aspect;
      const scale = portrait ? 0.48 : 0.635;
      flag.scale.setScalar(scale);
      flag.position.set(2.32 * scale, portrait ? 2.48 : 2.44, 0);
      const staffHeight = flag.position.y + scale * 1.99 + 0.065;
      pole.scale.y = staffHeight / 3.92;
      pole.position.y = staffHeight * 0.5;
      finial.position.y = staffHeight + 0.023;
      const home = Math.max(compact ? 9.8 : 9.05, 5.93 / aspect);
      const departure = smooth(p, 0.02, 0.85);
      const reveal = (1 - intro) * (1 - departure);
      path.getPoint(p / (stops.length - 1), pos);
      const beat =
        pos.z >= -5
          ? (11 - pos.z) / 16
          : pos.z >= -34
            ? 1 + (-5 - pos.z) / 29
            : 2 + (-34 - pos.z) / 24;
      const leaving = smooth(beat, 2.2, 3);
      const approach = smooth(beat, 0.2, 0.95) * (1 - smooth(beat, 1.08, 1.66));
      const inside = smooth(beat, 1.64, 1.98) * (1 - smooth(beat, 2.07, 2.87));
      const lift = Math.sin(Math.PI * smooth(beat, 0.1, 0.96));
      const pan = steer * 0.87 + x * 0.24;
      pos.x =
        pan +
        lift * 3.68 +
        approach * 1.47 -
        inside * 1.22 +
        leaving * 1.7 +
        0.95 * reveal;
      const aim = 2.44 + (portrait ? 0.13 : 0.62);
      pos.y =
        lerp(aim - 0.55, 2.56, departure) +
        lift * 2.23 -
        inside * 1.91 +
        leaving * 0.91 +
        reveal * 1.17 +
        y * 0.095;
      pos.z += reveal * 2.75;
      camera.position.copy(pos);
      const offset = portrait
        ? 0
        : Math.min(aspect, 2) *
          (0.158 * approach + 0.19 * inside + 0.126 * leaving);
      const pitch =
        lerp(aim, 2.7, departure) -
        inside * 1.3 +
        reveal * 0.19 +
        leaving * 0.22;
      camera.lookAt(
        pos.x * 0.42 - 10 * offset + steer * 1.12 + x * 0.31 - lift * 0.42,
        pitch + y * 0.26 + (portrait ? departure * -1.98 : 0),
        pos.z - 10,
      );
      camera.rotateZ(0.039 * lift - 0.018 * inside - 0.009 * pan);
      camera.fov = lerp(
        T.MathUtils.radToDeg(2 * Math.atan(home / (2 * stops[0].z))),
        portrait ? 67 : 48 + inside * 6 - 4 * approach,
        departure,
      );
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const across = beat > 1.05;
      const rooted = portrait ? -1.64 : -1.26 - 2.32 * scale;
      rig.position.set(
        across ? (portrait ? -1.48 : -.42) : rooted,
        across ? 0.24 : 0,
        across ? -68 : 0,
      );
      rig.rotation.y = across ? -0.26 : 0;
      staff.rotation.z = 0.12 * (1 - smooth(beat, 0, 0.35)) - 0.062;
      staff.position.x = 1.26 + Math.sin(staff.rotation.z) * 2.18;
      staff.rotation.y = -0.079 + 0.028 * Math.sin(time * 0.73) + 0.12 * steer;
      rig.updateMatrixWorld();
      local.copy(flag.matrixWorld).invert();
      cloth.uniforms.viewer.value.copy(camera.position).applyMatrix4(local);
      tip.setFromMatrixPosition(finial.matrixWorld);
      doors(smooth(beat, 1.34, 1.62), time);
      signal(beat, time, tip, portrait, member);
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
