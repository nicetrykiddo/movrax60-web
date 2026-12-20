import * as T from 'three';
import { random } from './material';

const width = 3.59;

function leaf() {
  const rng = random(839);
  const pos: number[] = [],
    trim: number[] = [];
  function beam(
    x: number,
    y: number,
    u: number,
    v: number,
    r: number,
    z: number,
    h: number,
    metal: number,
  ) {
    const d = Math.hypot(u - x, v - y);
    const dx = ((y - v) * r) / d,
      dy = ((u - x) * r) / d;
    const shade = 0.82 + rng() * 0.28;
    const point = (s: number, t: number, a: number, b: number) => {
      pos.push(s + dx * a, t + dy * a, z + h * b);
      trim.push(metal, shade);
    };
    const cuts = [
      [-1, 0],
      [-1, 0.71],
      [-0.72, 1],
      [0.72, 1],
      [1, 0.71],
      [1, 0],
      [-1, 0],
    ];
    for (let j = 1; j < cuts.length; j++) {
      const [a, b] = cuts[j - 1],
        [c, e] = cuts[j];
      point(x, y, a, b);
      point(x, y, c, e);
      point(u, v, c, e);
      point(x, y, a, b);
      point(u, v, c, e);
      point(u, v, a, b);
    }
    for (const [s, t] of [
      [x, y],
      [u, v],
    ]) {
      for (let j = 1; j < cuts.length - 1; j++) {
        point(s, t, -1, 0);
        point(s, t, cuts[j][0], cuts[j][1]);
        point(s, t, cuts[j + 1][0], cuts[j + 1][1]);
      }
    }
  }
  function top(x: number) {
    return 4.75 + Math.sqrt(Math.max(0, width * width - (width - x) ** 2));
  }
  for (let i = 0; i < 30; i++) {
    const x = ((i + 0.5) * width) / 30;
    beam(x, -2, x, top(x), width / 60 + 0.001, -0.25, 0.28 + rng() * 0.022, 0);
  }
  function rim(inset: number, w: number, z: number, metal: number) {
    const radius = width - inset;
    beam(inset, -2, inset, 4.75, w, 0.011, z, metal);
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 64,
        b = ((i + 1) * Math.PI) / 64;
      beam(
        width - radius * Math.cos(a),
        4.75 + radius * Math.sin(a),
        width - radius * Math.cos(b),
        4.75 + radius * Math.sin(b),
        w,
        0.011,
        z,
        metal,
      );
    }
  }
  for (const [inset, w, z, m] of [
    [0.16, 0.16, 0.11, 0.32],
    [0.12, 0.023, 0.15, 1],
    [0.26, 0.041, 0.15, 1],
    [0.395, 0.045, 0.115, 0.95],
    [0.49, 0.008, 0.072, 2],
  ]) {
    rim(inset, w, z, m);
    const x = width - inset;
    beam(x, -2, x, top(x), w, 0.01, z, m);
  }
  for (let j = 0; j < 3; j++) {
    const x = 0.96 + 0.82 * j;
    for (const sign of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const offset = 0.387 - k * 0.081;
        const h = 3.17 + j * 0.41 - k * 0.055;
        const m = [0.47, 1, 2][k],
          w = [0.056, 0.021, 0.008][k];
        let u = x + offset * sign,
          v = h;
        beam(u, -1.51, u, v, w, 0.019, 0.113 - k * 0.022, m);
        for (let i = 1; i <= 9; i++) {
          const t = i / 9;
          const a = x + offset * sign * (1 - t * t),
            b = h + 1.46 * t;
          beam(u, v, a, b, w, 0.019, 0.113 - k * 0.022, m);
          u = a;
          v = b;
        }
      }
      const y = 3.69 + j * 0.41;
      beam(x, y + 0.48, x + sign * 0.11, y, 0.021, 0.09, 0.067, 1);
      beam(x + sign * 0.11, y, x, y - 0.48, 0.021, 0.09, 0.067, 1);
    }
    beam(x, -1.7, x, 3.8 + j * 0.41, 0.044, 0.041, 0.093, 0.38);
    beam(x, -1.7, x, 3.72 + j * 0.41, 0.009, 0.116, 0.026, 1);
  }
  for (const y of [-1.75, -0.5, 2.85, 4.35]) {
    const end = y === -1.75 ? width : 1.09;
    beam(0, y, end, y, 0.116, 0.045, 0.164, 0.54);
    for (const sign of [-1, 1])
      beam(0, y + sign * 0.084, end, y + sign * 0.084, 0.014, 0.167, 0.075, 1);
    for (let k = 0.11; k < end; k += 0.21)
      beam(k - 0.029, y - 0.029, k + 0.029, y + 0.029, 0.041, 0.203, 0.046, 1);
  }
  for (const [a, b, c, d] of [
    [0.25, 4.73, 3.14, 7.89],
    [0.36, 4.65, 3.14, 7.23],
    [0.48, 4.36, 3.14, 6.57],
    [0.34, -1.39, 2.84, 0.83],
  ]) {
    beam(a, b, c, d, 0.071, 0.04, 0.146, 0.48);
    beam(a, b, c, d, 0.018, 0.17, 0.038, 1);
  }
  beam(width - 0.015, -2, width - 0.015, 8.3, 0.014, 0.014, 0.169, 2);
  for (const [r, h, w, z, m] of [
    [1.28, 2.54, 0.075, 0.211, 0.47],
    [1.13, 2.27, 0.028, 0.243, 1],
    [0.96, 1.86, 0.051, 0.241, 0.72],
    [0.82, 1.67, 0.012, 0.271, 2],
    [0.54, 1.21, 0.084, 0.213, 0.52],
    [0.36, 0.84, 0.022, 0.26, 1],
  ]) {
    for (const sign of [-1, 1])
      beam(width - w, 1.25 + h * sign, width - r, 1.25, w, z - 0.099, 0.14, m);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('finish', new T.Float32BufferAttribute(trim, 2));
  geo.computeVertexNormals();
  return geo;
}

export function gate(scene: T.Scene) {
  const time = { value: 0 },
    spread = { value: 0 };
  const slate = new T.TextureLoader().load('/keep/slate.webp');
  slate.wrapS = slate.wrapT = T.RepeatWrapping;
  const surface = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time, spread, slate: { value: slate } },
    vertexShader: `
      varying vec2 craft;
      varying vec3 p,n,v;
      attribute vec2 finish;
      void main(){
        craft=finish;
        p=position;
        vec4 world=modelMatrix*vec4(position,1.);
        v=cameraPosition-world.xyz;
        n=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      uniform float time,spread;
      uniform sampler2D slate;
      varying vec2 craft;
      varying vec3 p,n,v;
      void main(){
        vec2 uv=p.xy+p.z*vec2(.7,.41);
        vec3 tile=texture2D(slate,uv*.47).rgb;
        vec3 speck=texture2D(slate,uv*2.4).rgb;
        vec2 bump=(tile.rg-.5)*.53+(speck.rg-.5)*.41;
        vec3 eye=normalize(v);
        vec3 normal=normalize(n*sign(dot(n,eye))+vec3(bump,0.));
        vec3 ref=reflect(-eye,normal);
        float bronze=min(craft.x,1.);
        float patina=smoothstep(.28,.47,tile.b*.68+speck.b*.32);
        vec3 base=mix(vec3(.016,.028,.045),vec3(.46,.23,.065)*patina,bronze);
        vec3 light=normalize(vec3(.52,.86,.5));
        float key=max(dot(light,normal),0.);
        float luster=pow(max(dot(light,ref),0.),22.);
        float shine=pow(max(dot(ref,normalize(vec3(-1.,.08,.65))),0.),13.);
        float grain=(tile.b+.21)*(.36+speck.b)*craft.y;
        float pulse=.66+.34*sin(p.y*2.8+time*1.3);
        float line=abs(p.x-3.59);
        vec3 gold=vec3(1.,.43,.095);
        vec3 c=base*(vec3(.29,.39,.56)+key*.72+luster*1.82+shine*2.2)*grain;
        c*=.43+.57*smoothstep(.01,.13,p.z);
        c+=gold*exp(-line*4.82)*(.046+.12*pulse+spread*.69);
        c+=gold*step(1.5,craft.x)*(.42+pulse*1.1+spread*3.)*(grain+.48);
        c*=.33+.67*smoothstep(-2.,-.31,p.y);
        gl_FragColor=vec4(mix(c,vec3(.052,.119,.197),smoothstep(16.,41.,length(cameraPosition-vec3(0.,2.,-26.)))*.85),1.);
        #include <colorspace_fragment>
      }`,
  });
  surface.addEventListener('dispose', () => slate.dispose());
  const mesh = leaf();
  const halves = [1, -1].map((side) => {
    const panel = new T.Mesh(mesh, surface);
    panel.position.set(-width * side, 0, -26);
    panel.scale.x = side;
    scene.add(panel);
    return panel;
  });
  return (open: number, seconds: number) => {
    time.value = seconds;
    spread.value = Math.sin(open * Math.PI);
    for (const half of halves)
      half.rotation.y = (half.scale.x * open * Math.PI) / 2;
  };
}
