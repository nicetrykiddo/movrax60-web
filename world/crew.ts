import * as T from 'three';
import { paint, stamp, ring, disk, metal, random } from './material';
import type { Story } from './hall';

export function seal(label: string, index: number) {
  return paint(512, 512, (ctx) => {
    const next = random(34 + index);
    ctx.fillStyle = index % 3 === 0 ? '#60101b' : '#221d1d';
    ctx.fillRect(0, 0, 512, 512);
    ctx.translate(256, 256);
    ctx.strokeStyle = '#d2ae78';
    for (let i = 0; i < 72; i++) {
      ctx.lineWidth = i % 6 === 0 ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(0, 217);
      ctx.lineTo(0, i % 6 === 0 ? 188 : 204);
      ctx.stroke();
      ctx.rotate(Math.PI / 36);
    }
    const points = 5 + (index % 6);
    for (let i = 0; i < points; i++) {
      ctx.strokeStyle = '#bd956b88';
      ctx.beginPath();
      ctx.moveTo(0, 182);
      ctx.lineTo(94, 53);
      ctx.lineTo(0, 92);
      ctx.lineTo(-94, 53);
      ctx.closePath();
      ctx.stroke();
      ctx.rotate((Math.PI * 2) / points);
    }
    ctx.fillStyle = '#ffdfab';
    ctx.textAlign = 'center';
    ctx.font = 'italic 156px Georgia,serif';
    ctx.fillText(label.charAt(0).toUpperCase(), 0, 47);
    for (let i = 0; i < 18000; i++) {
      ctx.fillStyle = i % 2 ? '#fff2' : '#0003';
      ctx.fillRect(next() * 512 - 256, next() * 512 - 256, 1, 2);
    }
  });
}

export function crew(
  scene: T.Group,
  texture: T.Texture,
  players: Story['players'],
) {
  const group = new T.Group();
  group.position.z = -18;
  scene.add(group);
  const brass = metal(texture, 0xc59462);
  const enamel = metal(texture, 0x34161b);
  const badges = players.map(({ label, id }, i) => {
    const pivot = new T.Group();
    const angle = (Math.PI * 2 * i) / players.length;
    const x = Math.cos(angle) * 1.63;
    const y = Math.sin(angle) * 1.63;
    pivot.position.set(x, y, Math.sin(angle * 3) * 0.33);
    const face = stamp(seal(label, i), 0.385, 0.11);
    face.name = id;
    pivot.add(
      disk(0.42, 0.18, enamel),
      ring(0.397, 0.027, brass, 0.1),
      ring(0.42, 0.014, brass, -0.065),
      face,
    );
    const path = new T.CatmullRomCurve3([
      new T.Vector3(x * 3, y * 3, 4),
      new T.Vector3(x * 1.32, y * 1.52, 1.4),
      pivot.position.clone().setZ(-0.4),
      new T.Vector3(x * 2.1, y * 2.1, -5),
      new T.Vector3(x * 0.95, y * 0.95, -17),
    ]);
    const silk = new T.MeshStandardMaterial({
      color: i % 3 === 0 ? 0xe0c8a5 : 0xb51321,
      emissive: 0xff5a18,
      emissiveIntensity: 0,
    });
    const cord = new T.Mesh(new T.TubeGeometry(path, 72, 0.017, 7), silk);
    const pulse = new T.Mesh(
      new T.SphereGeometry(0.043, 10, 8),
      new T.MeshBasicMaterial({ color: 0xffdb93 }),
    );
    group.add(pulse);
    group.add(cord, pivot);
    return { pivot, face, silk, pulse, path };
  });
  const hub = new T.Group();
  hub.add(
    ring(0.84, 0.037, brass),
    ring(0.69, 0.017, brass),
    ring(0.77, 0.026, enamel),
  );
  group.add(hub);
  return {
    faces: badges.map((b) => b.face),
    update(p: number, time: number, selected: number, dt: number) {
      group.visible = p > 0.102 && p < 0.46;
      if (!group.visible) return;
      const shift = T.MathUtils.smoothstep(p, 0.195, 0.39);
      group.rotation.z = -0.65 + shift * 1.96 + Math.sin(time * 0.15) * 0.045;
      hub.rotation.y = 0.64 * Math.sin(time * 0.36) + shift * 3.14;
      hub.rotation.x = 0.48;
      for (const [i, b] of badges.entries()) {
        const active = selected === i;
        b.pulse.visible = active;
        if (active) b.path.getPointAt((time * 0.61) % 1, b.pulse.position);
        b.pivot.rotation.z = -group.rotation.z;
        b.pivot.rotation.y = Math.sin(i * 3.7 + time * 0.45) * 0.29;
        b.pivot.rotation.x = Math.sin(i + time * 0.64) * 0.14;
        const amount = T.MathUtils.damp(
          b.pivot.scale.x,
          active ? 1.28 : Math.min(1, 10 / players.length),
          12,
          dt,
        );
        b.pivot.scale.setScalar(amount);
        b.silk.emissiveIntensity = T.MathUtils.damp(
          b.silk.emissiveIntensity,
          active ? 0.95 : 0.025,
          10,
          dt,
        );
        b.face.material.emissive.setHex(0xff9c50);
        b.face.material.emissiveIntensity = b.silk.emissiveIntensity * 0.16;
      }
    },
  };
}
