import * as T from 'three';
import { lettering } from '../app/masthead';
import { paint, patina } from './material';
import { atmosphere } from './air';
import { crew } from './crew';
import { archive } from './book';
import { vault } from './vault';
import { strands } from './thread';

export type Story = {
  name: string;
  players: { id: string; label: string }[];
  event: string;
  title: string;
  rank: number;
  solved: number;
  points: number;
};

function wordmark(name: string) {
  const type = paint(3072, 516, (c) => {
    c.scale(3072 / 5015, 516 / 840);
    const fill = c.createLinearGradient(0, 0, 0, 840);
    fill.addColorStop(0, '#fff8eb');
    fill.addColorStop(1, '#bbaa9b');
    c.fillStyle = fill;
    if (name === 'movrax60') {
      for (const path of lettering) c.fill(new Path2D(path));
    } else {
      c.font = 'bold 865px sans-serif';
      c.textAlign = 'center';
      c.fillText(name, 2507, 747, 4920);
    }
  });
  return new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: type,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
}

export function hall(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  story: Story,
) {
  const space = new T.Group();
  space.position.set(1.8, 1.8, 0);
  scene.add(space);
  const surface = patina();
  const air = atmosphere(space, surface);
  const type = wordmark(story.name);
  type.renderOrder = 1;
  scene.add(type);
  const threads = strands(space);
  const members = crew(space, surface, story.players);
  const rings = vault(space, surface, story.rank);
  const book = archive(space, surface, story);
  const glow = new T.PointLight(0xffb36e, 26, 13);
  scene.add(glow);
  scene.fog = new T.FogExp2(0x19151a, 0.039);
  let selected = -1;
  let target = -1;
  function highlight(index: number) {
    if (target === index) return;
    target = index;
    document
      .querySelectorAll('[data-seal]')
      .forEach((link, i) => link.toggleAttribute('data-lit', i === index));
  }
  function hit(ray: T.Raycaster) {
    const found = ray.intersectObjects(members.faces, false)[0];
    if (!found) return -1;
    return members.faces.findIndex((face) => face === found.object);
  }
  return {
    hover(index: number) {
      selected = index;
    },
    hit,
    intersects(ray: T.Raycaster, name: string) {
      const item = space.getObjectByName(name);
      return item?.visible && ray.intersectObject(item, true).length > 0;
    },
    update(
      p: number,
      time: number,
      dt: number,
      x: number,
      y: number,
      pointer: T.Vector2,
      metric: string,
    ) {
      const smooth = T.MathUtils.smoothstep;
      const aspect = camera.aspect;
      const narrow = aspect < 1.05;
      const opening = Math.max(10.95, 8.22 / aspect);
      const distance = narrow ? 10.8 : Math.max(10.8, 11.8 / aspect);
      const offset = narrow ? 0.5 : 0.713;
      const level = narrow ? 0.335 : 0.5;
      const poses = [
        [0, opening, 0.516, narrow ? 0.531 : 0.611, -0.138, 0.035],
        [0.037, opening * 0.81, 0.507, 0.545, -0.11, 0.04],
        [0.092, 2.1, 0.5, 0.5, 0.09, -0.038],
        [0.127, 0.15, 0.5, 0.5, 0, 0],
        [0.175, -3.55, 0.5, 0.5, 0, 0],
        [0.25, -18 + distance, offset, level, 0, 0],
        [0.328, -18 + distance * 0.94, offset, level, 0, 0],
        [0.39, -16, 0.5, 0.5, 0, 0],
        [0.42, -20, 0.5, 0.5, 0, 0],
        [0.5, -36 + distance, offset, level, 0, 0],
        [0.58, -36 + distance * 0.97, offset, level, 0, 0],
        [0.645, -33.3, 0.5, 0.5, 0, 0],
        [0.685, -38, 0.5, 0.5, 0, 0],
        [0.75, -54 + distance * 0.92, offset, level, 0, 0],
        [0.832, -54 + distance * 0.86, offset, level, 0, 0],
        [0.9, -55, 0.5, 0.5, 0, 0],
        [0.927, -59, 0.5, 0.5, 0, 0],
        [0.961, -68, 0.5, 0.5, 0, 0],
        [1, -72 + distance, offset, level, 0.14, -0.02],
      ];
      let i = 1;
      while (i < poses.length - 1 && p > poses[i][0]) i++;
      const a = poses[i - 1],
        b = poses[i];
      const t = (p - a[0]) / (b[0] - a[0]);
      function tangent(index: number, k: number) {
        if (!index || index === poses.length - 1) return 0;
        const left = poses[index - 1],
          mid = poses[index],
          right = poses[index + 1];
        const before = (mid[k] - left[k]) / (mid[0] - left[0]);
        const after = (right[k] - mid[k]) / (right[0] - mid[0]);
        return before * after > 0 ? (2 * before * after) / (before + after) : 0;
      }
      const [, z, fx, fy, yaw, pitch] = a.map((value, k) => {
        const curve = T.MathUtils.lerp(value, b[k], t * t * (3 - 2 * t));
        return (
          curve +
          (b[0] - a[0]) *
            t *
            (1 - t) *
            ((1 - t) * tangent(i - 1, k) - t * tangent(i, k))
        );
      });
      const roll = 0.069 * Math.sin(p * 32) * Math.sin(p * Math.PI);
      const approach = 1 - smooth(p, 0.06, 0.123);
      const angle = yaw + x * 0.037 * approach;
      const depth = z + (p > 0.92 ? 72 : 0);
      const travel = smooth(p, 0.09, 0.19) * (1 - smooth(p, 0.88, 0.98));
      const walk = Math.sin(8 * Math.PI * p);
      camera.position.set(
        1.8 + Math.sin(angle) * depth + x * 0.15 + walk * 0.19 * travel,
        1.8 + pitch * depth - y * 0.11 + 0.115 * travel * Math.cos(24 * p),
        z,
      );
      camera.rotation.set(-pitch, angle, roll, 'YXZ');
      const field =
        2 * Math.atan(Math.tan(Math.PI / 10) * Math.max(1, 0.815 / aspect));
      camera.fov = T.MathUtils.lerp(
        36,
        T.MathUtils.radToDeg(field),
        smooth(p, 0.069, 0.171),
      );
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = 1 - 2 * fx;
      camera.projectionMatrix.elements[9] = 2 * fy - 1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      type.visible = p < 0.067;
      if (type.visible) {
        const d = z + 1.33;
        const h = d * 2 * Math.tan(Math.PI / 10);
        const size = Math.min(0.803 * aspect, 1.35) * h;
        const center = narrow ? 0.267 : 0.278;
        type.position
          .set((0.5 - fx) * aspect * h, (fy - center) * h + h * p * 2, -d)
          .applyMatrix4(camera.matrixWorld);
        type.quaternion.copy(camera.quaternion);
        type.scale.set(size, (size * 840) / 5015, 1);
        type.material.opacity = 1 - smooth(p, 0.015, 0.064);
      }
      glow.position.set(4 + x * 2 + Math.sin(p * 39), 4 - y * 1.6, z - 5);
      glow.intensity = 8 + 28 * travel;

      (scene.fog as T.FogExp2).density = 0.042 + 0.018 * travel;
      air.update(time, p, x, aspect);
      threads(p, time);
      const focus = Math.min(
        story.players.length - 1,
        Math.floor(smooth(p, 0.235, 0.352) * story.players.length),
      );
      const current =
        p > 0.18 && p < 0.38 ? (selected >= 0 ? selected : focus) : -1;
      highlight(current);
      members.update(p, time, current, dt);
      const hover =
        Math.hypot((pointer.x - fx * 2 + 1) * aspect, pointer.y + fy * 2 - 1) <
        0.66;
      rings(p, time, x, y, hover, metric);
      book(p, time, x, y, hover);
    },
    dispose() {
      air.dispose();
      surface.dispose();
      space.traverse((mesh) => {
        if (mesh instanceof T.InstancedMesh) mesh.dispose();
        if (mesh instanceof T.Mesh) mesh.material.map?.dispose();
      });
      type.material.map?.dispose();
    },
  };
}
