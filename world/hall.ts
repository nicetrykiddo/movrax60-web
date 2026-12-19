import * as T from 'three';
import { ClothSimulation, clothGrid } from '../cloth-response';
import { veil } from './veil';
import { skiff } from './skiff';
import { banks } from './banks';
import { weather } from './weather';
import { water } from './water';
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
  const sky = range(scene, climate.uniforms);
  const layer = veil(scene, climate.uniforms);
  const shore = banks(scene, climate.uniforms);
  const { brass, draft } = keep(scene);
  let release: (() => void) | undefined;
  const boat = skiff();
  const rig = new T.Group();
  const pole = new T.Mesh(
    new T.CylinderGeometry(0.026, 0.044, 3.05, 20),
    brass,
  );
  pole.position.y = 1.52;
  const finial = new T.Mesh(new T.SphereGeometry(0.062, 16, 12), brass);
  finial.position.y = 3.08;
  flag.scale.setScalar(0.655);
  flag.position.set(2.32 * 0.655, 1.66, 0);
  rig.position.set(-1.4, 0.319, 0);
  rig.add(pole, finial, flag);
  boat.add(rig);
  scene.add(boat);
  const river = water(scene, climate.uniforms);
  const local = new T.Matrix4();
  const lamp = new T.Vector3();
  const path = new T.CatmullRomCurve3(
    stops.map((stop) => new T.Vector3(0, 0, stop.z)),
  );
  const pos = new T.Vector3();
  return {
    simulation: sim,
    climate,
    ripple: river.ripple,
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
    ) {
      sky.update(time);
      shore(time);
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
      const home = Math.max(compact ? 8.35 : 7.85, 7.35 / aspect);
      const departure = smooth(p, 0, 0.68);
      const outside = smooth(p, stops.length - 1.88, stops.length - 1);
      path.getPoint(p / (stops.length - 1), pos);
      const reveal = (1 - intro) * (1 - departure);
      const side = 0.78 * Math.sin(Math.PI * p * 0.74) * departure;
      pos.x =
        side - (portrait ? 0.2 : 1.33) * departure + x * 0.29 + reveal * 0.82;
      pos.y =
        lerp(1.39, 0.14, departure) +
        reveal * 1.03 +
        y * 0.07 +
        0.12 * Math.sin(p * 4);
      pos.z += Math.max(0, home * 1.32 - stops[0].z) * (1 - departure);
      pos.z += reveal * 3;
      camera.position.copy(pos);
      camera.lookAt(
        pos.x * 0.68 + (portrait ? 0.5 : -0.1) * departure + x * 0.48,
        lerp(
          0.87 + (portrait ? 0.15 : 0),
          (portrait ? -1.05 : 0.14) + outside * 0.28,
          departure,
        ) +
          y * 0.24,
        pos.z - 9,
      );
      camera.rotateZ(0.019 * Math.sin(p * 3) - 0.012);
      camera.fov = lerp(
        T.MathUtils.radToDeg(
          2 * Math.atan(home / (2 * Math.max(3, pos.z - reveal * 3))),
        ),
        portrait ? 65 : 53,
        departure,
      );
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const channel = smooth(p, 0, 0.98);
      const progress = Math.min(1, p / (stops.length - 1));
      boat.position.set(
        channel * (portrait ? -0.32 : 0.58) +
          0.13 * Math.sin(11 * progress) +
          0.025 * Math.sin(0.8 * time),
        -1.55 + 0.021 * Math.sin(time * 1.4) + 0.008 * Math.sin(2.6 * time),
        lerp(0, pos.z - (portrait ? 13.2 : 11.6) - outside * 1.7, channel),
      );
      boat.rotation.set(
        0.015 * Math.sin(1.6 * time),
        -0.14 +
          channel * (1.32 + 0.36 * Math.sin(10 * progress)) -
          0.76 * outside,
        0.01 * Math.sin(0.93 * time),
      );
      rig.rotation.y =
        -boat.rotation.y * 0.92 - 0.37 * channel + 0.04 * Math.sin(time * 0.46);
      boat.updateMatrixWorld();
      local.copy(flag.matrixWorld).invert();
      cloth.uniforms.viewer.value.copy(camera.position).applyMatrix4(local);
      lamp.set(2.45, 0.775, 0).applyMatrix4(boat.matrixWorld);
      river.update(time, boat, lamp, hand);
      cloth.uniforms.hand.value.copy(hand);
      cloth.uniforms.time.value = time;
      cloth.uniforms.gust.value = 1 - hand.z * 0.85;
    },
    dispose() {
      river.dispose();
      release?.();
      sim.dispose();
      light.dispose();
      relief.dispose();
    },
  };
}
