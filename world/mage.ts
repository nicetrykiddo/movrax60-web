import * as T from 'three';

type Section = [number, number, number, number, number, number?];
type Vertex = [number, number, number, number, number];
const { sin, cos, PI } = Math;
const scale = 2.45 / 189;
const { smoothstep } = T.MathUtils;

export function mage() {
  const root = new T.Group();
  const positions: number[] = [],
    thread: number[] = [],
    index: number[] = [];
  function patch(
    kind: number,
    rows: number,
    fn: (a: number, v: number) => Vertex,
    cols = 64,
  ) {
    const start = positions.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < cols; i++) {
        const [x, y, z, shade, wave] = fn((i / cols - 0.5) * 2 * PI, j / rows);
        positions.push(
          (x - 111) * scale - 0.23 * smoothstep(x, 162, 226),
          (227 - y) * scale,
          z * scale,
        );
        thread.push(x, y, kind, shade, wave);
        if (!j) continue;
        const k = start + j * cols + i,
          l = start + j * cols + ((i + 1) % cols);
        index.push(k - cols, k, l, l, l - cols, k - cols);
      }
    }
  }
  function drape(
    kind: number,
    knots: Section[],
    fold: number,
    shade: (v: number, a: number, x: number, y: number) => number,
    wind: number,
    cols = 64,
  ) {
    const n = knots.length - 1;
    patch(
      kind,
      4 * n,
      (a, t) => {
        const k = Math.min(n - 1, Math.floor(t * n)),
          v = t * n - k;
        const read = (i: number) => {
          const p = knots[Math.max(k - 1, 0)][i] ?? 0,
            q = knots[k][i] ?? 0,
            r = knots[k + 1][i] ?? 0,
            s = knots[Math.min(n, k + 2)][i] ?? 0;
          return (
            q +
            0.5 *
              v *
              (r -
                p +
                v * (2 * p - 5 * q + 4 * r - s + v * (3 * (q - r) + s - p)))
          );
        };
        const x0 = read(0),
          y0 = read(1),
          x1 = read(2),
          y1 = read(3),
          depth = read(4);
        const h = Math.min(1, depth / 20);
        const warp =
          kind === 0
            ? 0.28 * sin(3 * a + t * 6) + t * 0.41
            : 0.18 * sin(3 * a + t * 3) - t * 0.47;
        const theta = a + warp;
        const ripple =
          (0.64 * sin(7 * theta + t) +
            0.32 * sin(12 * theta - t * 2) +
            0.21 * cos(17 * a + 3 * t)) *
          fold *
          h;
        const crease =
          kind === 0
            ? smoothstep(t, 0, 0.8)
            : kind === 1
              ? 1 - smoothstep(t, 0.46, 0.83)
              : 1;
        const r = ripple * (0.28 + 0.72 * crease);
        const u = 0.5 + 0.5 * sin(a);
        const turn =
          kind === 2 ? smoothstep(t, 0.14, 0.48) * cos(a) * depth : 0;
        const x =
          x0 +
          (x1 - x0) * u +
          sin(a) * r * 0.62 -
          (x0 > 120 ? 0.57 : -0.14) * turn;
        const y =
          y0 +
          (y1 - y0) * u +
          (kind === 0 ? 3 * sin(5 * a + 1) * t * t + r * t : 0) -
          (x0 > 120 ? 0 : 0.45) * turn;
        const z = read(5) + cos(a) * (depth + r);
        return [
          x,
          y,
          z,
          shade(t, a, x, y) * (0.92 + 0.08 * sin(7 * theta + t)),
          wind * (kind === 0 ? t * t : kind === 1 ? (1 - t) ** 2 : sin(t * PI)),
        ];
      },
      cols,
    );
  }
  const plain = () => 1;
  for (const x of [79, 144]) {
    drape(
      4,
      [
        [x - 4, 197, x + 5, 197, 6],
        [x - 5, 216, x + 6, 216, 8],
        [x - 8, 222, x + 9, 222, 11, 3],
        [x - 7, 226.7, x + 8, 226.7, 11, 4],
        [x, 227, x + 0.1, 227, 0, 4],
      ],
      0,
      (v) => 0.31 + 0.5 * smoothstep(v, 0.3, 0.76),
      0,
      32,
    );
  }
  drape(
    0,
    [
      [71, 111, 151, 99, 32],
      [63, 131, 159, 117, 40],
      [58, 150, 166, 151, 47],
      [40, 176, 184, 179, 56],
      [22, 213, 195, 208, 57],
      [35, 218, 184, 211, 53],
      [48, 212, 174, 209, 38],
    ],
    7.3,
    (v, a, x, y) =>
      (0.22 + 0.78 * smoothstep(y, 123, 164)) *
      (1 - 0.94 * smoothstep(v, 0.75, 0.91)) *
      (0.58 + 0.42 * smoothstep(x, 53, 93)),
    1,
    112,
  );
  drape(
    1,
    [
      [57, 58, 58, 57, 0.15],
      [57.5, 54, 61, 52, 2],
      [63, 47, 71, 50, 5],
      [76, 40, 81, 55, 8],
      [87, 38.5, 81, 65, 13],
      [99, 44, 77, 70, 18],
      [117, 53, 63, 83, 28],
      [142, 63, 49, 106, 38],
      [163, 84, 56, 117, 43],
      [161, 108, 75, 125, 37],
      [141, 119, 92, 124, 19],
    ],
    1.35,
    (v, a, x, y) => 0.57 + 0.43 * (1 - smoothstep(y, 94, 118)),
    0.68,
    96,
  );
  drape(
    2,
    [
      [146, 98, 158, 117, 20],
      [170, 93, 173, 148, 22],
      [187, 79, 190, 135, 25],
      [202, 57, 221, 122, 29],
      [207, 54, 225, 120, 27],
      [208, 58, 223, 116, 24],
      [202, 64, 216, 112, 19],
      [191, 80, 202, 115, 12],
      [189, 97, 190, 99, 0],
    ],
    2.5,
    (v) => 0.93 - 0.9 * smoothstep(v, 0.5, 0.66),
    0.18,
  );
  drape(
    3,
    [
      [191, 82, 202, 92, 6],
      [205, 69, 213, 80, 8],
      [220, 55, 224, 68, 7],
      [230, 50, 232, 56, 3.4],
      [233, 50, 233, 51, 0.2],
    ],
    0,
    (v) => 0.41 + 0.59 * smoothstep(v, 0.27, 0.72),
    0,
    32,
  );
  drape(
    2,
    [
      [63, 118, 87, 121, 14, 9],
      [46, 145, 82, 145, 23, 17],
      [25, 166, 76, 174, 27, 23],
      [20, 175, 70, 193, 28, 25],
      [25, 182, 64, 196, 25, 24],
      [27, 176, 65, 189, 22, 23],
      [43, 165, 63, 174, 15, 17],
      [49, 155, 51, 156, 0.2, 15],
    ],
    2.65,
    (v) => 0.96 - 0.94 * smoothstep(v, 0.54, 0.73),
    0.39,
  );
  patch(
    5,
    34,
    (a, v) => {
      const f = cos(a);
      const u = sin(a);
      const w =
        63 +
        7 * sin(PI * v) +
        5 * sin(2 * PI * v + 2 * a) +
        3 * sin(3.5 * v * PI);
      const y =
        102 -
        13 * u +
        v * 27 +
        Math.max(0, f) * (7 + 9 * sin(2 * a + 0.19) + 4 * sin(a * 4 + v * 3));
      const z =
        f *
          (43 +
            6 * sin(v * PI) +
            4 * sin(2 * a + 6 * v) +
            3 * sin(v * PI * 3.35 + 2 * a)) +
        3;
      return [
        105 + u * w,
        y,
        z,
        0.63 + 0.37 * sin(PI * v) + 0.14 * sin(v * PI * 3.35 + 2 * a),
        0.3 * v,
      ];
    },
    96,
  );

  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  const data = new T.InterleavedBuffer(new Float32Array(thread), 5);
  mesh.setAttribute('fabric', new T.InterleavedBufferAttribute(data, 4, 0));
  mesh.setAttribute('wave', new T.InterleavedBufferAttribute(data, 1, 4));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  const uniforms = { time: { value: 0 }, wind: { value: 0 } };
  const cloth = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
    attribute vec4 fabric;
    attribute float wave;
    uniform float time,wind;
    varying vec4 weave;
    varying vec3 eye,up;
    varying float front;
    void main(){
      vec3 p=position;
      float b=sin(time*1.58);
      float phase=3.4*p.x+time*2.+p.y*2.;
      float flow=(.7+.27*clamp(wind,0.,2.))*wave;
      float lift=smoothstep(.28,1.8,p.y)*(1.-smoothstep(.42,1.21,p.x));
      p.x+=flow*(.047*sin(phase)-.04)+.013*b*lift;
      p.y+=.014*lift*b+flow*.029*cos(phase);
      p.z+=flow*(.055*cos(phase)+.022*sin(phase*2.));
      vec3 n=normal;
      n.xy-=n.z*flow*vec2(3.4,2.)*(-.055*sin(phase)+.044*cos(2.*phase));
      up=mat3(modelMatrix)*n;
      vec4 world=modelMatrix*vec4(p,1.);
      eye=cameraPosition-world.xyz;
      weave=fabric;
      front=position.z;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `
    varying vec4 weave;
    varying vec3 eye,up;
    varying float front;
    float ink(vec2 p,float w,float r,float slope){
      float x=p.x/w;
      float line=p.y-slope*p.x-x*x;
      float arc=length(vec2((p.x-w*.11)/r,line/(r*.83)));
      float d=min(max(abs(line)-1.47,abs(p.x)-w),max((arc-1.)*r,-line));
      float aa=max(.3,fwidth(d)*.52);
      return 1.-smoothstep(-aa,aa,d);
    }
    void main(){
      vec3 n=normalize(up),v=normalize(eye);
      if(dot(n,v)<0.) n=-n;
      float rim=pow(max(0.,1.-dot(n,v)),2.5);
      float key=max(0.,dot(n,normalize(vec3(-.45,.56,.86))));
      float light=max(0.,dot(n,normalize(vec3(.9,.83,-.53))));
      float fuzz=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
      vec3 c=vec3(.95,.814,.62)*(vec3(.18,.204,.27)+vec3(.92,.81,.68)*key);
      c+=vec3(.37,.66,.94)*(light*.88+rim*(.22+.68*light));
      c*=weave.w*(.952+.096*fuzz);
      if(abs(weave.z-1.)<.1 && front>.0){
        vec2 p=weave.xy;
        float black=ink(p-vec2(102.,82.),15.6,7.8,-.246);
        black=max(black,ink(p-vec2(144.,75.5),9.3,5.95,-.074));
        vec2 q=p-vec2(128.8,87.3);
        float smile=max(abs(q.y+.069*q.x*q.x+.155*q.x)-1.1,abs(q.x)-6.5);
        black=max(black,1.-smoothstep(-.34,.34,smile));
        c=mix(c,vec3(.006,.004,.003),black);
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  root.add(new T.Mesh(mesh, cloth));
  return {
    root,
    dispose() {
      mesh.dispose();
      cloth.dispose();
    },
    update(time: number, wind: number) {
      uniforms.time.value = time;
      uniforms.wind.value = wind;
    },
  };
}
