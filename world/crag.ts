import * as T from 'three';
import { random } from './material';

const { sin, cos, PI, hypot } = Math;
const { smoothstep } = T.MathUtils;
type Site = [number, number];

function facet(sites: Site[], center: Site) {
  const [x, z] = center;
  let rim: Site[] = [
    [-5, -5],
    [-5, 5],
    [5, 5],
    [5, -5],
  ];
  for (const other of sites) {
    if (other === center) continue;
    const dx = other[0] - x,
      dz = other[1] - z;
    const d = (dx * dx + dz * dz) * 0.5;
    if (d > 4) continue;
    const distance = ([u, v]: Site) => (u - x) * dx + (v - z) * dz - d;
    const cap: Site[] = [];
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % rim.length];
      const da = distance(a),
        db = distance(b);
      if (da <= 0) cap.push(a);
      if (da * db < 0) {
        const t = da / (da - db);
        cap.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    rim = cap;
  }
  return rim;
}

function basalt(rng: () => number) {
  const positions: number[] = [],
    traits: number[] = [];
  const sites: Site[] = [[0, 0]];
  for (let i = 1; i <= 158; i++) {
    const a = i * 2.39996 + rng() * 0.31;
    const r = Math.sqrt(i) * 0.38;
    sites.push([cos(a) * r, sin(a) * r]);
  }
  const herbs: number[] = [];
  function patch(x: number, y: number, z: number) {
    for (let i = 0; i < 28; i++) {
      const a = rng() * 6.28,
        c = cos(a),
        s = sin(a);
      const h = 0.12 + 0.42 * rng() ** 2,
        w = 0.006 + rng() * 0.014;
      const r = 0.12 * rng(),
        b = h * (0.15 + 0.68 * rng());
      const draw = (t: number, k: number) => {
        const width = w * k * (1 - t);
        herbs.push(
          x + c * (r + t * t * b) - s * width,
          y + t * h,
          z + s * (r + t * t * b) + c * width,
          t,
        );
      };
      for (const k of [0, 0.46]) {
        draw(k, -1);
        draw(k, 1);
        draw(k + 0.46, 1);
        draw(k, -1);
        draw(k + 0.46, 1);
        draw(k + 0.46, -1);
      }
    }
  }
  function chip(
    x: number,
    z: number,
    y: number,
    rim: Site[],
    height: number,
    lean: number,
    rise = 0,
  ) {
    const phase = rng() * 17,
      tilt = (rng() - 0.5) * lean,
      pitch = (rng() - 0.5) * lean;
    const seam = rng() < 0.32 ? 0.1 + rng() ** 2 : 0;
    const rings = [
      [0.001, 0.03],
      [0.89, 0.018],
      [0.99, 0],
      [0.98, -0.061],
      [1.04, -0.18],
      [0.92, -0.48],
      [0.49, -0.91],
      [0.01, -1],
    ];
    const points = rings.map(([radius, level], row) =>
      rim.map(([u, v]) => {
        const h = level * (row < 3 ? Math.min(height, 4.8) : height);
        const dx = (u - x) * radius,
          dz = (v - z) * radius;
        const k = lean * (rng() - 0.5) * (0.04 + Math.abs(level) * 0.29);
        const f = 1 - 0.52 * level * level * Number(height > 2);
        return [
          x * f + dx + k,
          y + h + dx * tilt + dz * pitch + k,
          z * f + dz + k * 0.7,
          row === 2 ? seam : 0,
          phase,
          rise,
        ];
      }),
    );
    function vertex(v: number[]) {
      positions.push(v[0], v[1], v[2]);
      traits.push(v[3], v[4], v[5]);
    }
    for (let row = 1; row < points.length; row++) {
      const a = points[row - 1],
        b = points[row];
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        vertex(a[i]);
        vertex(b[i]);
        vertex(b[j]);
        vertex(a[i]);
        vertex(b[j]);
        vertex(a[j]);
      }
    }
  }
  for (const site of sites) {
    const [x, z] = site;
    const r = hypot(x, z),
      edge = smoothstep(r, 1.08, 3.65);
    if (r > 3.37 + 0.23 * cos(z * 4 + x * 1.2)) continue;
    const slope = smoothstep(Math.abs(x), 1.1, 3.4);
    const y =
      edge * (slope * (0.21 + 0.39 * rng()) - 0.33 * rng()) -
      0.014 -
      0.13 * (1 - edge);
    chip(x, z, y, facet(sites, site), 4.7 + rng() * 2.5, 0.015 + edge * 0.46);
    const top = y + 0.119;
    if (r > 1.67 && Math.abs(x) > 1.14 && rng() < 0.62)
      patch(x, top - 0.077, z);
    if (r < 0.96) continue;
    for (let j = 0; j < 6; j++) {
      const u = x + (rng() - 0.5) * 0.49,
        v = z + (rng() - 0.5) * 0.49;
      const s = 0.013 + rng() ** 3 * (0.036 + 0.17 * edge);
      chip(
        u,
        v,
        top + s * 0.36 - 0.018,
        Array.from({ length: 5 }, (_, k) => [
          u + cos(-k * PI * 0.4) * s,
          v + sin(-k * PI * 0.4) * s * 0.72,
        ]),
        s * 1.7,
        s * 0.6,
      );
    }
  }
  for (let i = 0; i < 95; i++) {
    const x = (i % 2 ? 1 : -1) * (3.48 + rng() * 2.66),
      z = rng() * 5.8 - 2.9;
    const s = 0.02 + 0.31 * rng() ** 4;
    const y = rng() ** 1.58 * 3.6 - 1.92;
    const rim: Site[] = Array.from({ length: 6 }, (_, k) => [
      x + cos((-k * PI) / 3) * s * (0.47 + rng()),
      z + sin((-k * PI) / 3) * s,
    ]);
    chip(x, z, y, rim, s * (1.9 + rng() * 2), s * 3, 0.1 + rng() * 0.45);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('detail', new T.Float32BufferAttribute(traits, 3));
  geo.computeVertexNormals();
  const blades = new T.BufferGeometry();
  const buffer = new T.InterleavedBuffer(new Float32Array(herbs), 4);
  blades.setAttribute(
    'position',
    new T.InterleavedBufferAttribute(buffer, 3, 0),
  );
  blades.setAttribute('height', new T.InterleavedBufferAttribute(buffer, 1, 3));
  return { geo, blades };
}

export function crag() {
  const root = new T.Group();
  const { geo, blades } = basalt(random(3860));
  const time = { value: 0 };
  const slate = new T.TextureLoader().load('/keep/slate.webp');
  slate.wrapS = slate.wrapT = T.RepeatWrapping;
  slate.anisotropy = 4;
  const rock = new T.ShaderMaterial({
    uniforms: { time, slate: { value: slate } },
    vertexShader: `
      uniform float time;
      attribute vec3 detail;
      varying vec3 p,eye,n,vein;
      void main(){
        p=position;
        float phase=detail.y + time*(.36+.54*fract(detail.y));
        p+=vec3(.38*sin(phase*.72),sin(phase),.31*cos(phase))*detail.z;
        vec4 world=modelMatrix*vec4(p,1.);
        eye=(cameraPosition-world.xyz)*mat3(modelMatrix);
        n=normal;
        vein=detail;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      uniform sampler2D slate;
      uniform float time;
      varying vec3 p,eye,n,vein;
      void main(){
        vec2 uv=abs(n.y)>.53?p.xz:vec2(p.x+p.z,p.y*1.48);
        vec3 layers=texture2D(slate,uv*.71+vein.y).rgb;
        vec3 dust=texture2D(slate,uv*2.31).rgb;
        vec2 bump=(layers.rg-.5)*.71+(dust.rg-.5)*.39;
        vec3 norm=normalize(n+vec3(bump.x,bump.y*.76,bump.y));
        vec3 ray=reflect(-normalize(eye),norm);
        vec3 sun=normalize(vec3(.48,.39,-1.));
        float key=max(0.,dot(norm,sun));
        float shine=max(0.,dot(ray,sun));
        float wet=smoothstep(.24,.73,layers.b*.7+dust.b*.3);
        float tint=.68+.54*fract(vein.y*5.6);
        vec3 c=vec3(.017,.035,.066)*(layers.b+.39*dust.b)*tint;
        c*=.22+.57*max(0.,norm.y)+key*1.2;
        c+=vec3(.23,.68,.96)*wet*(.12*pow(shine,8.)+.66*pow(shine,62.));
        c+=vec3(.56,.24,.091)*pow(max(0.,dot(ray,normalize(vec3(-.47,.28,-1.)))),24.)*wet;
        float gold=vein.x*(.36+.68*layers.b)*(.83+.17*sin(1.74*time+vein.y));
        c+=vec3(1.,.43,.092)*(gold*gold*gold*3.8+gold*.128);
        float contact=length(p.xz*vec2(1.6,2.4));
        vec2 v=vec2(p.x+.49*p.z,p.z);
        v.x+=sin(time*1.4)*.046*v.y;
        float shadow=exp(-v.x*v.x*7.62-.57*v.y*v.y)*smoothstep(-.27,.19,v.y);
        c*=(1.-.88*shadow)*smoothstep(.06,.98,contact);
        c*=.24+.76*smoothstep(-2.2,.05,p.y);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  rock.addEventListener('dispose', () => slate.dispose());
  const grass = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time },
    vertexShader: `
      uniform float time;
      attribute float height;
      varying vec3 light;
      void main(){
        vec3 p=position;
        float tip=height;
        float wave=sin(2.8*time-3.*p.x+p.z)+.31*cos(time*5.+p.z*4.);
        p.x+=tip*tip*(.23+.12*wave);
        p.y-=tip*tip*(.062+.045*wave);
        light=mix(vec3(.004,.008,.012),vec3(.053,.108,.146),tip*tip);
        light+=vec3(.22,.134,.046)*pow(tip,6.)*max(0.,sin(p.z*7.+p.x*.86));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 light;
      void main(){
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`,
  });
  root.add(new T.Mesh(geo, rock), new T.Mesh(blades, grass));
  return {
    root,
    update(seconds: number) {
      time.value = seconds;
    },
  };
}
