import * as T from 'three';
import { random } from './material';
import { drift, gust } from './wind';
import { weather, type Weather } from './weather';

const { smoothstep, lerp } = T.MathUtils;
const level = -1.55;

function shore(z: number, side: number) {
  const arcade = smoothstep(-z, 21, 30) * (1 - smoothstep(-z, 53, 62));
  const valley = smoothstep(-z, 65, 94);
  const curve = 0.64 * Math.sin(z * 0.245) + 0.24 * Math.sin(z * 0.58);
  const width =
    4.42 + 0.63 * Math.sin(z * 0.33 + side) + 0.18 * Math.cos(z * 1.3);
  return lerp(width + side * curve + valley * 12, 7.7, arcade);
}

function elevation(z: number, inland: number, side: number) {
  const rise = smoothstep(inland, 0, 5);
  const ridge = smoothstep(inland, 1, 23);
  const bend = 0.4 * Math.sin(z * 0.46 + inland) + side;
  const hills =
    0.85 +
    0.67 * Math.sin(z * 0.24 + bend) +
    0.32 * Math.sin(inland * 1.8 - z * 0.48);
  const rock =
    0.052 * Math.cos(3 * z + 2.4 * inland) +
    0.045 * Math.sin(inland * 5.1 - 1.65 * z);
  return (
    level +
    Math.min(0.27, inland * 0.51) +
    rock +
    rise * hills +
    ridge * (2.1 + 1.2 * hills)
  );
}

const atmosphere = `
  uniform float snow,rain,dawn,dusk;
  vec3 mist(vec3 base, vec3 p) {
    vec3 eye = p - cameraPosition;
    float distance = length(eye);
    float light = pow(max(0.,dot(normalize(eye),normalize(vec3(.59,.323,-1.)))),9.);
    vec3 tint = vec3(.118,.192,.288) + vec3(.25,.19,.145) * light;
    float depth = smoothstep(5.,86.,distance) * (.66 + .23 * exp(-max(0.,p.y + 1.5)));
    vec3 sunlight = dawn*vec3(.94,.64,.35)+dusk*vec3(1.19,.42,.18);
    tint+=sunlight*(.24+.27*light);
    base*=1.+sunlight*(.61+light);
    return mix(base, tint, depth);
  }
`;

function stoneMaterial(uniforms: Weather) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 point, axis;
      varying float exposure;
      void main(){
        vec3 local=position;
        axis=normal;
        exposure=.52;
        #ifdef USE_INSTANCING
          local=(instanceMatrix*vec4(position,1.)).xyz;
          mat3 basis=mat3(instanceMatrix);
          vec3 sizes=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
          axis=normalize(basis*(normal/sizes));
          exposure=.36 + .44*smoothstep(-.5,.9,position.y);
        #endif
        point=local;
        gl_Position=projectionMatrix*viewMatrix*vec4(local,1.);
      }
    `,
    fragmentShader: `
      varying vec3 point, axis;
      varying float exposure;
      ${atmosphere}
      float hash(vec2 p){
        vec3 n=fract(p.xyx*.1031);
        n+=dot(n,n.yzx+33.33);
        return fract((n.x+n.y)*n.z);
      }
      float noise(vec2 p){
        vec2 cell=floor(p),t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),t.x),
                   mix(hash(cell+vec2(0.,1.)),hash(cell+1.),t.x),t.y);
      }
      void main(){
        vec3 n=normalize(axis);
        vec2 uv=point.xz+point.y*vec2(.56,.81);
        float earth=noise(uv*1.2);
        float grit=noise(uv*11. + point.y*9.)*.66 + noise(uv*39.)*.34;
        float coverage=smoothstep(1.10,1.39,n.y*.87+earth*.41+grit*.43-.18);
        float frost=smoothstep(-1.46,-.82,point.y)*coverage*snow;
        vec3 slate=mix(vec3(.008,.013,.018),vec3(.056,.066,.072),earth*grit);
        vec3 base=mix(slate*(1.-.32*rain),vec3(.31,.42,.56),frost);
        float light=max(0.,dot(n,normalize(vec3(.58,.34,-1.))));
        float contact=smoothstep(-1.55,-1.35,point.y);
        vec3 color=base*(vec3(.44,.56,.7)*exposure + vec3(.92,.78,.62)*light);
        color*=mix(.42,1.,contact)*(.73+grit*.54);
        vec3 eye=normalize(cameraPosition-point);
        float shine=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(.58,.34,-1.)))),12.);
        color+=vec3(.26,.24,.22)*shine*(1.-frost)*(.35+.65*grit)*(1.+1.3*rain);
        gl_FragColor=vec4(mist(color,point),1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

function terrain(start: number) {
  const columns = 26,
    rows = 96;
  const points = [];
  const indices = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row <= rows; row++) {
      const z = start - (24 * row) / rows;
      const edge = shore(z, side);
      for (let col = 0; col <= columns; col++) {
        const inland = -0.49 + 32 * Math.pow(col / columns, 2.15);
        const a = points.length / 3;
        points.push(side * (edge + inland), elevation(z, inland, side), z);
        if (col === columns || row === rows) continue;
        const b = a + columns + 1;
        if (side === 1) indices.push(a, a + 1, b, b, a + 1, b + 1);
        else indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function tussock(rng: () => number) {
  const position: number[] = [],
    color: number[] = [],
    indices: number[] = [];
  function strip(
    x: number,
    z: number,
    angle: number,
    bend: number,
    height: number,
    levels: number[],
    widths: number[],
    light: number,
  ) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    for (let i = 0; i < levels.length; i++) {
      const t = levels[i],
        w = widths[i];
      const curve = bend * t * t;
      const a = position.length / 3;
      for (const sign of [-1, 1]) {
        position.push(
          x + curve * dx + dz * sign * w,
          t * height,
          z + curve * dz - dx * sign * w,
        );
        color.push(light + t * 0.44 + sign * 0.063);
      }
      if (i) indices.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
  }
  for (let j = 0; j < 12; j++) {
    const angle = rng() * Math.PI * 2;
    const r = rng() * 0.18;
    const h = 0.26 + rng() * 0.57;
    const b = 0.075 + rng() * 0.23;
    strip(
      Math.cos(angle) * r,
      Math.sin(angle) * r,
      angle,
      b,
      h,
      [0, 0.44, 0.77, 1],
      [0.017, 0.014, 0.01, 0.0001],
      rng() * 0.28,
    );
  }
  const angle = rng() * Math.PI * 2;
  strip(0, 0, angle, 0.11, 1, [0, 0.38, 0.78], [0.006, 0.004, 0.003], 0.43);
  strip(0, 0, angle, 0.11, 1, [0.78, 0.86, 1], [0.01, 0.024, 0.002], 0.72);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('hue', new T.Float32BufferAttribute(color, 1));
  geometry.setIndex(indices);
  return geometry;
}

export function banks(scene: T.Scene, sky: Weather = weather().uniforms) {
  const rng = random(69218);
  const wind = { value: 0 };
  const force = { value: 0 };
  const grass = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { wind, force, ...sky },
    vertexShader: `
      uniform float wind,force;
      attribute float hue;
      varying vec3 tint;
      ${atmosphere}
      void main(){
        vec3 base=instanceMatrix[3].xyz;
        float gust=sin(base.x*1.71+base.z*.53-wind*3.);
        float tip=position.y*position.y;
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float flutter=sin(wind*7.1-p.z*2.7-p.x*5.2);
        p.x+=tip*(.053+.12*force+.086*gust+.027*flutter);
        p.y-=tip*(.018+gust*.014);
        p.z+=tip*flutter*.033;
        float flicker=.86+.14*flutter;
        float gold=.48+.37*sin(base.z*1.1+base.x);
        vec3 stem=mix(vec3(.038,.059,.065),vec3(.128,.092,.051),gold);
        vec3 reed=mix(stem,vec3(.52,.45,.33),smoothstep(.68,1.23,hue));
        vec3 lit=reed*(1.-.27*rain)*mix(.12,1.,smoothstep(0.,.83,position.y))*flicker;
        tint=mist(lit,p);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const stone = stoneMaterial(sky);
  const pebble = new T.IcosahedronGeometry(1, 1);
  const tuft = tussock(rng);
  const item = new T.Object3D();
  for (const start of [12, -12, -36, -60, -84]) {
    const rocks = new T.InstancedMesh(pebble, stone, 110);
    const reeds = new T.InstancedMesh(
      tuft,
      grass,
      start === -36 || start === -84 ? 150 : 430,
    );
    for (const batch of [rocks, reeds]) {
      for (let i = 0; i < batch.count; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const z = start - rng() * 24;
        const inland =
          batch === rocks ? -0.21 + rng() ** 2 * 4 : 0.02 + rng() ** 1.5 * 3.85;
        const y = elevation(z, inland, side);
        item.position.set(side * (shore(z, side) + inland), y - 0.075, z);
        if (batch === rocks) {
          const size = 0.075 + rng() ** 3 * 0.71;
          item.scale.set(
            size,
            size * (0.32 + rng() * 0.54),
            size * (0.39 + rng() * 0.46),
          );
          item.rotation.set(
            rng() * 0.66 - 0.33,
            rng() * 6.28,
            rng() * 0.76 - 0.38,
          );
        } else {
          const patch = 0.72 + 0.23 * Math.sin(0.74 * z + side + inland * 0.6);
          const size = (0.44 + rng() * 0.78) * patch;
          item.scale.set(0.54 + size * 0.36, size, 0.54 + size * 0.36);
          item.rotation.set(0, rng() * 6.28, 0);
        }
        item.updateMatrix();
        batch.setMatrixAt(i, item.matrix);
      }
    }
    scene.add(new T.Mesh(terrain(start), stone), rocks, reeds);
  }
  return (time: number) => {
    wind.value = drift(time);
    force.value = gust(time);
  };
}
