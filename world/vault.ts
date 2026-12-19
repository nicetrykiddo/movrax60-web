import * as T from 'three';
import { ring, metal, paint, stamp, ticks, disk } from './material';

export function vault(scene: T.Group, texture: T.Texture, rank: number) {
  const group = new T.Group();
  group.position.z = -36;
  group.name = 'vault';
  scene.add(group);
  const brass = metal(texture, 0xe0a66b, 0.49);
  const copper = metal(texture, 0x773c25);
  const dark = metal(texture, 0x373037);
  const red = metal(texture, 0x8e1720);
  const light = new T.MeshStandardMaterial({
    color: 0xffc991,
    emissive: 0xef6210,
    emissiveIntensity: 0.7,
  });
  const wheels = Array.from({ length: 4 }, (_, i) => {
    const radius = 1.04 + i * 0.39;
    const wheel = new T.Group();
    const rim = new T.Mesh(
      new T.CylinderGeometry(radius + 0.13, radius + 0.13, 0.19, 112, 1, true),
      dark,
    );
    rim.rotation.x = Math.PI / 2;
    rim.material.side = T.DoubleSide;
    const face = new T.Mesh(
      new T.RingGeometry(radius - 0.12, radius + 0.13, 128),
      i % 2 ? dark : copper,
    );
    face.position.z = 0.095;
    const marks = ticks(radius, 60 + 20 * i, 0.019, 0.09, brass);
    marks.position.z = 0.102;
    wheel.add(
      rim,
      face,
      marks,
      ring(radius - 0.125, 0.032, brass, 0.09),
      ring(radius + 0.13, 0.026, brass, 0.09),
      ring(radius - 0.16, 0.009, light, 0.055),
    );
    const marker = new T.Mesh(new T.OctahedronGeometry(0.135), light);
    marker.position.set(0, radius, 0.13);
    wheel.add(marker);
    if (i === 3) wheel.add(ticks(radius + 0.22, 72, 0.09, 0.16, dark));
    group.add(wheel);
    return wheel;
  });
  const core = new T.Group();
  let score = '#' + rank;
  function engrave(c: CanvasRenderingContext2D) {
    c.fillStyle = '#370e13';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#ffe1b2';
    c.textAlign = 'center';
    c.font = '180px Georgia';
    c.fillText(score, 256, 311, 395);
  }
  const label = paint(512, 512, engrave);
  core.add(
    disk(0.78, 0.36, red),
    ring(0.75, 0.035, brass, 0.19),
    stamp(label, 0.714, 0.181),
    ticks(0.68, 64, 0.01, 0.046, brass),
  );
  group.add(core);
  const sliders = Array.from({ length: 12 }, (_, i) => {
    const axis = new T.Group();
    const slider = new T.Mesh(
      new T.BoxGeometry(0.22, 0.86, 0.23),
      i % 2 ? dark : brass,
    );
    axis.rotation.z = (Math.PI * i) / 6;
    axis.add(slider);
    group.add(axis);
    return slider;
  });
  return (
    p: number,
    time: number,
    x: number,
    y: number,
    hover: boolean,
    metric: string,
  ) => {
    group.visible = p > 0.328 && p < 0.71;
    if (!group.visible) return;
    if (score !== metric) {
      score = metric;
      engrave(label.image.getContext('2d')!);
      label.needsUpdate = true;
    }
    const align = T.MathUtils.smoothstep(p, 0.386, 0.511);
    const open = T.MathUtils.smoothstep(p, 0.536, 0.66);
    const separate = T.MathUtils.smoothstep(p, 0.6, 0.69);
    group.rotation.y =
      0.58 * (1 - align) - 0.28 + Math.cos(time * 0.35) * 0.06 + x * 0.16;
    group.rotation.x = 0.18 + y * 0.15 - 0.4 * open;
    for (const [i, wheel] of wheels.entries()) {
      const sign = i % 2 ? -1 : 1;
      wheel.rotation.z = sign * ((1 - align) * (4 + i) + open * 1.2);
      wheel.rotation.x = sign * ((1 - align) * 0.75 + open * 0.59);
      wheel.rotation.y = sign * ((1 - align) * 0.49 - open * 0.5);
      wheel.position.z = (i - 1.5) * (0.23 + open * 1.41 + (1 - align) * 0.45);
    }
    for (const slider of sliders) slider.position.y = 2.54 + open * 1.28;
    core.position.z = 0.4 + 1.23 * open;
    core.position.x = separate * 5;
    core.rotation.y = (1 - align) * Math.PI * 2 + open * 0.42;
    light.emissiveIntensity = 0.67 + align * 0.32 + (hover ? 0.68 : 0);
  };
}
