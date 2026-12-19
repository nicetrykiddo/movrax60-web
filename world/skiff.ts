import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, random } from './material';

function walnut() {
  const rng = random(415);
  const map = paint(1024, 256, (ctx) => {
    ctx.fillStyle = '#875136';
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 3200; i++) {
      const start = rng() * 1230 - 205;
      const y = rng() * 256;
      const length = 10 + rng() * 420;
      const bend = rng() * 3;
      ctx.strokeStyle = rng() < 0.54 ? '#210f0a40' : '#ffc17927';
      ctx.lineWidth = 0.25 + rng() * 1.35;
      ctx.beginPath();
      ctx.moveTo(start, y);
      ctx.bezierCurveTo(
        start + length * 0.5,
        y - bend,
        start + length * 0.7,
        y + bend,
        start + length,
        y,
      );
      ctx.stroke();
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.024,
    roughness: 0.56,
    side: T.DoubleSide,
    vertexColors: true,
  });
}

function hullPoint(side: number, station: number, level: number, offset = 0) {
  const sheer = station ** 4 * (0.46 + station * 0.08);
  const beam = Math.pow(Math.max(0, 1 - station * station), 0.82);
  const width = 0.62 * (0.32 + 0.68 * Math.sqrt(level)) + offset;
  return new T.Vector3(
    station * (2.89 + level * 0.36),
    -0.24 + level * 0.58 + sheer,
    side * beam * width,
  );
}

function planking() {
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const shade = [0.38, 0.52, 0.7, 0.94, 0.77, 1.02];
  for (const side of [-1, 1]) {
    for (let board = 0; board < shade.length; board++) {
      const start = positions.length / 3;
      for (let j = 0; j <= 52; j++) {
        const station = j / 26 - 1;
        for (const [edge, offset, tint] of [
          [0, 0, 0.38],
          [0.09, 0.022, 0.86],
          [0.94, 0, 1],
          [1, 0, 0.61],
        ]) {
          const level = (board + edge) / shade.length;
          const point = hullPoint(side, station, level, offset);
          const value = shade[board] * tint;
          positions.push(point.x, point.y, point.z);
          colors.push(value, value, value);
          uv.push(j / 52, level);
        }
        if (j > 0) {
          for (let edge = 0; edge < 3; edge++) {
            const i = start + 4 * (j - 1) + edge;
            indices.push(i, i + 4, i + 1, i + 1, i + 4, i + 5);
          }
        }
      }
    }
  }
  const hull = new T.BufferGeometry();
  hull.setIndex(indices);
  hull.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  hull.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  hull.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  hull.computeVertexNormals();
  return hull;
}

function molding(points: T.Vector3[], radius: number) {
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(points),
    points.length - 1,
    radius,
    7,
  );
}

export function skiff() {
  const boat = new T.Group();
  const timber: T.BufferGeometry[] = [],
    bronze: T.BufferGeometry[] = [];
  boat.add(new T.Mesh(planking(), walnut()));
  for (const side of [-1, 1]) {
    const rim = Array.from({ length: 49 }, (_, i) =>
      hullPoint(side, i / 24 - 1, 1),
    );
    timber.push(molding(rim, 0.049));
    bronze.push(
      molding(
        rim.map((p) => p.clone().add(new T.Vector3(0, 0.008, side * 0.045))),
        0.012,
      ),
    );
    const stem = Array.from({ length: 9 }, (_, i) => hullPoint(1, side, i / 8));
    timber.push(molding(stem, 0.042));
    bronze.push(
      new T.SphereGeometry(0.058, 10, 7).translate(...stem[8].toArray()),
    );
    for (let i = -16; i <= 16; i++) {
      const nail = hullPoint(side, i / 18, 0.88, 0.016);
      bronze.push(
        new T.SphereGeometry(0.013, 6, 4).translate(...nail.toArray()),
      );
    }
  }
  for (let i = -8; i <= 8; i++) {
    const station = i / 10;
    const rib: T.Vector3[] = [];
    for (let j = -6; j <= 6; j++) {
      const level = Math.abs(j) / 6;
      const point = hullPoint(Math.sign(j), station, level, -0.024);
      rib.push(point);
    }
    timber.push(molding(rib, 0.024));
  }
  for (let i = -3; i <= 3; i++) {
    timber.push(
      new T.BoxGeometry(4.65 - 0.12 * i * i, 0.048, 0.095).translate(
        0,
        0.075,
        i * 0.099,
      ),
    );
  }
  for (const x of [-2.21, -1.4, -0.3, 0.88, 1.84]) {
    const width = hullPoint(1, x / 3.21, 0.9).z * 2;
    timber.push(new T.BoxGeometry(0.265, 0.064, width).translate(x, 0.25, 0));
  }
  bronze.push(
    new T.CylinderGeometry(0.084, 0.126, 0.08, 16).translate(-1.4, 0.319, 0),
  );
  const lampX = 2.45;
  timber.push(new T.BoxGeometry(0.37, 0.1, 0.535).translate(lampX, 0.445, 0));
  for (const [y, top, bottom, h] of [
    [0.53, 0.146, 0.176, 0.076],
    [0.584, 0.134, 0.139, 0.035],
    [0.985, 0.164, 0.174, 0.044],
    [1.071, 0.043, 0.178, 0.13],
    [1.148, 0.061, 0.061, 0.03],
  ]) {
    bronze.push(
      new T.CylinderGeometry(top, bottom, h, 20).translate(lampX, y, 0),
    );
  }
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3;
    bronze.push(
      new T.CylinderGeometry(0.009, 0.012, 0.4, 6).translate(
        lampX + 0.134 * Math.cos(a),
        0.776,
        0.134 * Math.sin(a),
      ),
    );
  }
  bronze.push(
    new T.TorusGeometry(0.066, 0.009, 6, 16).translate(lampX, 1.213, 0),
  );
  boat.add(
    new T.Mesh(
      mergeGeometries(timber),
      new T.MeshStandardMaterial({ color: 0x4d2c1c, roughness: 0.54 }),
    ),
    new T.Mesh(
      mergeGeometries(bronze),
      new T.MeshStandardMaterial({
        color: 0xc39455,
        metalness: 0.58,
        roughness: 0.32,
      }),
    ),
  );
  const glass = new T.Mesh(
    new T.CylinderGeometry(0.119, 0.119, 0.38, 20),
    new T.MeshBasicMaterial({ color: 0xffe8ae, toneMapped: false }),
  );
  glass.position.set(lampX, 0.775, 0);
  const light = new T.PointLight(0xff913e, 2.15, 2.7, 2);
  light.position.copy(glass.position);
  const halo = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 local;
      void main(){
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xyz+=normalize(-center.xyz)*.16;
        center.xy+=position.xy;
        gl_Position=projectionMatrix*center;
        local=position.xy;
      }`,
      fragmentShader: `
      varying vec2 local;
      void main(){
        float d=length(vec2(local.x,max(abs(local.y)-.12,0.)));
        gl_FragColor=vec4(1.,.49,.15,.64*exp(-5.5*d)*(1.-smoothstep(.75,1.,d)));
      }`,
    }),
  );
  halo.position.copy(glass.position);
  boat.add(glass, light, halo);
  return boat;
}
