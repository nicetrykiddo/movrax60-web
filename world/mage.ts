import * as T from 'three';

type Point = [number, number, number, number?];
const { sin, cos, PI, pow } = Math;
const turn = 2 * PI;

export function mage() {
  const root = new T.Group();
  const positions: number[] = [],
    cloth: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const wool = 0,
    gilt = 1,
    hide = 2,
    lining = 3,
    mantle = 4,
    braid = 5;
  function patch(
    kind: number,
    columns: number,
    rows: number,
    point: (u: number, v: number) => Point,
  ) {
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        const u = i / columns,
          v = j / rows;
        const [x, y, z, sail = 0] = point(u, v);
        const n = positions.length / 3,
          m = n - columns - 1;
        positions.push(x, y, z);
        cloth.push(kind, sail);
        uv.push(u, v);
        if (i && j) indices.push(m - 1, m, n, n, n - 1, m - 1);
      }
  }
  function ellipsoid(
    kind: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    patch(kind, 16, 10, (u, v) => [
      x + w * sin(turn * u) * sin(PI * v),
      y + h * cos(PI * v),
      z + d * cos(turn * u) * sin(PI * v),
    ]);
  }
  function taper(kind: number, knots: number[][], pleats = 0) {
    patch(kind, 32, knots.length - 1, (u, v) => {
      const [x, y, z, w, d] = knots[Math.round(v * (knots.length - 1))];
      const a = turn * u,
        r = 1 + pleats * (sin(9 * a + 3 * v) + 0.34 * cos(14 * a - 2 * v));
      return [x + sin(a) * w * r, y, z + cos(a) * d * r];
    });
  }
  function sleeve(
    kind: number,
    start: T.Vector3,
    end: T.Vector3,
    shape: number[],
    folds = 0,
  ) {
    const axis = end.clone().sub(start).normalize();
    const normal = axis
      .clone()
      .cross(new T.Vector3(0, 0, 1))
      .normalize();
    const tangent = axis.clone().cross(normal);
    patch(kind, 24, shape.length - 1, (u, v) => {
      const a = turn * u,
        r =
          shape[Math.round(v * (shape.length - 1))] *
          (1 + folds * sin(a * 6 + v * 3.2));
      const c = start
        .clone()
        .lerp(end, v)
        .addScaledVector(normal, r * sin(a))
        .addScaledVector(tangent, r * cos(a));
      return [c.x, c.y, c.z];
    });
  }

  for (const sign of [-1, 1]) {
    const x = sign * 0.208,
      z = sign * 0.084;
    ellipsoid(hide, x, 0.083, z - 0.058, 0.119, 0.083, 0.2);
    taper(hide, [
      [x, 0.03, z, 0.116, 0.13],
      [x, 0.15, z, 0.114, 0.125],
      [x, 0.21, z, 0.1, 0.093],
      [x, 0.46, z, 0.122, 0.125],
      [x, 0.485, z, 0.129, 0.13],
      [x, 0.51, z, 0.102, 0.099],
      [x * 0.6, 0.88, 0, 0.126, 0.17],
    ]);
    taper(gilt, [
      [x, 0.43, z, 0.121, 0.125],
      [x, 0.444, z, 0.125, 0.128],
    ]);
    const shoulder = new T.Vector3(sign * 0.247, 1.694, 0);
    const elbow = new T.Vector3(
      sign * (sign === 1 ? 0.439 : 0.345),
      1.333,
      0.012,
    );
    const wrist = new T.Vector3(
      sign * (sign === 1 ? 0.565 : 0.35),
      sign === 1 ? 1.38 : 0.982,
      sign === 1 ? -0.092 : -0.08,
    );
    sleeve(
      wool,
      shoulder,
      elbow,
      [0.162, 0.18, 0.156, 0.136, 0.158, 0.134, 0.16, 0.12],
      0.102,
    );
    sleeve(hide, elbow, wrist, [0.094, 0.095, 0.099, 0.077, 0.078]);
    sleeve(
      wool,
      elbow,
      wrist.clone().lerp(elbow, 0.28),
      [0.115, 0.118, 0.12, 0.148, 0.126, 0.132, 0.117],
      0.092,
    );
    sleeve(
      gilt,
      wrist.clone().lerp(elbow, 0.24),
      wrist.clone().lerp(elbow, 0.12),
      [0.089, 0.085, 0.088],
    );
    ellipsoid(
      hide,
      wrist.x + sign * 0.036,
      wrist.y + (sign === 1 ? 0 : -0.05),
      wrist.z - 0.01,
      0.078,
      0.09,
      0.064,
    );
    if (sign === 1)
      for (let i = 0; i < 4; i++)
        ellipsoid(hide, 0.652, 1.325 + i * 0.033, -0.103, 0.04, 0.019, 0.043);
  }
  taper(
    wool,
    [
      [0, 0.17, 0, 0.446, 0.32],
      [0, 0.39, 0, 0.417, 0.31],
      [0, 0.73, 0, 0.307, 0.233],
      [0, 1, 0, 0.252, 0.2],
      [0, 1.24, 0, 0.189, 0.144],
      [0, 1.52, 0, 0.234, 0.176],
      [0, 1.69, 0, 0.323, 0.185],
      [0, 1.803, 0, 0.124, 0.14],
    ],
    0.083,
  );
  taper(hide, [
    [0, 1.07, 0, 0.253, 0.196],
    [0, 1.12, 0, 0.25, 0.198],
    [0, 1.2, 0, 0.228, 0.172],
  ]);
  ellipsoid(hide, 0, 1.954, -0.036, 0.168, 0.227, 0.177);

  for (let i = 0; i < 19; i++) {
    patch(wool, 8, 7, (u, v) => {
      const a = (i - 9) * 0.151 + 0.03 * sin(i * 4.2 + 6 * v);
      const curl = 0.022 * v * sin(i * 8.53) + 0.015 * sin(v * 5 + i);
      const r = 0.166 + curl + 0.052 * v;
      const l = 0.224 + 0.031 * sin(i * 14.7);
      const radius = 0.036 * (1.01 - v * v);
      return [
        sin(a) * r + sin(u * turn) * radius - v * v * 0.099,
        2.075 - l * v,
        cos(a) * r + cos(u * turn) * radius + 0.047,
        v * 0.042,
      ];
    });
  }

  function cape(u: number, v: number): Point {
    const a = (u - 0.5) * (3.7 - v * 0.76);
    const t = pow(v, 2.15);
    const fold =
      0.064 * sin(a * 10 + v * 0.76) +
      0.043 * cos(6 * a - 3 * v + 0.4) +
      0.013 * sin(23 * a + v * 3);
    const w =
      0.224 + 0.17 * Math.sin(Math.min(1, v * 6) * PI * 0.62) + t * 0.32;
    const left = (1 - u) * t;
    return [
      sin(a) * (w + fold * v) - left * (0.45 + 0.2 * cos(a * 3)),
      1.767 -
        v * 1.587 +
        0.064 * sin(a * 3) * v +
        left * 0.31 +
        fold * t * 0.73,
      cos(a) * (0.2 + fold * (0.6 + v) + v * 0.118) +
        t * (0.33 + 0.14 * sin(a)) +
        0.042,
      t,
    ];
  }
  patch(mantle, 88, 32, cape);
  for (const side of [0, 1]) {
    patch(lining, 8, 30, (u, v) => {
      const [x, y, z, s] = cape(side === 0 ? u * 0.064 : 1 - u * 0.064, v);
      return [x, y + 0.018, z - 0.014, s];
    });
  }

  for (let i = 0; i < 3; i++) {
    patch(i === 0 ? lining : wool, 68, 10, (u, v) => {
      const a = turn * u;
      const ripple =
        0.026 * sin(8 * a + v * 4 + i) + 0.01 * sin(13 * a + v * 2);
      const r =
        0.174 + 0.137 * v + i * 0.052 + 0.023 * sin(v * PI) + ripple * 0.6;
      return [
        sin(a) * r,
        1.922 -
          v * 0.118 -
          0.064 * i -
          (0.033 + 0.077 * v) * cos(a) +
          ripple * 0.42 -
          0.032 * sin(a),
        cos(a) * (r * 0.82 + 0.049) + 0.065,
      ];
    });
  }
  for (let i = 0; i < 2; i++) {
    patch(i === 0 ? lining : braid, 46, 7, (u, v) => {
      const f = u * (1.29 - i * 0.295),
        w = v - 0.5;
      return [
        -0.136 - f + 0.044 * sin(7 * f) + w * 0.042,
        1.812 -
          f * (0.335 + 0.38 * i) +
          0.091 * sin(f * 6 + i) +
          w * (0.147 - i * 0.036) +
          u * u * (0.238 - 0.225 * i) +
          pow(u, 9) * Math.abs(w) * 0.081,
        0.17 + 0.24 * u + 0.09 * sin(7.8 * f - i) + w * 0.115,
        u * 0.9,
      ];
    });
  }

  function brim(a: number, r: number): Point {
    const edge = pow(r, 1.5);
    return [
      sin(a) * (0.201 + 0.437 * r) * (1 + 0.038 * sin(3 * a)),
      2.101 -
        0.092 * r +
        0.083 * sin(a + 0.54) * r +
        0.057 * cos(3 * a - 1) * edge +
        0.019 * sin(a * 6) * edge -
        0.027 * sin(PI * r),
      cos(a) * (0.186 + 0.366 * r) - 0.018,
    ];
  }
  patch(wool, 84, 12, (u, v) => brim(u * turn, v));
  patch(gilt, 84, 3, (u, v) => {
    const [x, y, z] = brim(u * turn, 0.974 + v * 0.026);
    return [x, y + 0.006 - 0.004 * v, z];
  });
  patch(gilt, 84, 2, (u, v) => {
    const [x, y, z] = brim(u * turn, 1);
    return [x, y + 0.002 - 0.017 * v, z];
  });
  patch(wool, 60, 32, (u, v) => {
    const a = u * turn,
      r =
        (0.288 * (1 - v) + 0.003) *
        (1 +
          0.062 * sin(a * 6 + v * 11) +
          0.044 * cos(a * 11 - v * 4.7) +
          0.071 * sin(v * 28 + 2 * sin(a)));
    const bend = pow(v, 2.34);
    const radius = v * 0.7;
    return [
      -0.47 * bend + 0.018 * sin(v * 13) + sin(a) * r * cos(radius),
      2.001 +
        1.25 * v -
        0.48 * v * v -
        0.124 * pow(v, 10) +
        0.034 * sin(a + v * 7) * (1 - v) +
        r * sin(a) * sin(radius),
      cos(a) * r * 0.91 - 0.011 + 0.052 * sin(v * 5),
    ];
  });
  for (const [kind, base, height] of [
    [hide, 0, 0.113],
    [gilt, 0, 0.014],
    [gilt, 0.102, 0.01],
  ]) {
    patch(kind, 56, 4, (u, v) => {
      const a = turn * u,
        h = base + v * height;
      const r = 0.316 - 0.295 * h + (kind === gilt ? 0.004 : 0);
      return [
        sin(a) * r,
        2.071 + h + 0.039 * sin(a + 0.42),
        cos(a) * r * 0.948 - 0.006,
      ];
    });
  }
  ellipsoid(gilt, -0.112, 2.101, 0.265, 0.048, 0.053, 0.021);
  ellipsoid(lining, -0.112, 2.101, 0.284, 0.031, 0.039, 0.016);

  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('thread', new T.Float32BufferAttribute(cloth, 2));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const uniforms = { time: { value: 0 }, wind: { value: 0 } };
  const surface = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
    attribute vec2 thread;
    varying vec3 facing,eye,point;
    varying vec2 chart;
    varying float fabric;
    uniform float time,wind;
    void main(){
      chart=uv;
      fabric=thread.x;
      vec3 p=position;
      float flow=.56+.32*clamp(wind,0.,2.);
      float phase=p.x*6.+p.y*3.+time*2.65;
      float ripple=thread.y*flow;
      p.z+=ripple*(.129*sin(phase)+.05*cos(phase*1.85-time));
      p.x-=ripple*(.065+.08*cos(phase*.58));
      p.y+=ripple*(.054*sin(phase*1.15)+.059);
      p.x+=smoothstep(1.4,2.,p.y)*.011*sin(time*1.32);
      p.y+=smoothstep(1.4,2.,p.y)*.012*sin(time*1.64);
      vec3 n=normal;
      n.xy-=ripple*n.z*(.129*cos(phase)-.093*sin(phase*1.85-time))*vec2(6.,3.);
      point=position;
      facing=mat3(modelMatrix)*n;
      vec4 world=modelMatrix*vec4(p,1.);
      eye=cameraPosition-world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `
    varying vec3 facing,eye,point;
    varying vec2 chart;
    varying float fabric;
    float seam(float x,float w){
      float a=fwidth(x)*.73+.0001;
      return 1.-smoothstep(w-a,w+a,abs(x));
    }
    void main(){
      vec3 n=normalize(facing),v=normalize(eye);
      if(dot(v,n)<0.) n=-n;
      float metal=float(abs(fabric-1.)<.1);
      float leather=float(abs(fabric-2.)<.1);
      float red=float(abs(fabric-3.)<.1 || fabric>4.5);
      if(fabric>3.5 && fabric<4.5){
        float x=abs(chart.x-.5),y=chart.y;
        float hem=min(.5-x,1.-y);
        float border=seam(hem-.027,.008)+seam(hem-.049,.002);
        border+=seam(hem-.063,.003)*smoothstep(.16,.42,sin(168.*(x+y)));
        float chevron=y+x*.78;
        float diamond=x*1.53+abs(y-.438);
        float stitch=seam(chevron-.73,.004)+seam(chevron-.714,.002);
        stitch+=seam(chevron-.698,.003)*smoothstep(.3,.56,cos(243.*x));
        stitch+=seam(x+abs(y-.436)*.36-.106,.002);
        stitch+=seam(x*1.6+abs(y-.567)-.038,.003);
        stitch+=seam(diamond-.142,.005)+seam(diamond-.099,.003);
        stitch+=seam(x*3.+abs(y-.438)*.58-.057,.012);
        metal=clamp(border+.8*stitch,0.,1.);
      }else if(fabric>4.5) metal=seam(abs(chart.y-.5)-.395,.044);
      float grain=fract(sin(dot(floor(point*382.),vec3(34.11,61.67,25.8)))*1637.01);
      vec3 base=mix(vec3(.011,.019,.038),vec3(.026,.014,.013),leather);
      base=mix(base,vec3(.175,.014,.022),red);
      base=mix(base,vec3(.66,.36,.099),metal)*(.75+.41*grain);
      vec3 key=normalize(vec3(.88,.72,-.82));
      vec3 fire=normalize(vec3(-1.4,.08,-.38));
      vec3 moon=vec3(.41,.75,1.15);
      vec3 torch=vec3(1.,.42,.131);
      float edge=pow(1.-max(0.,dot(v,n)),3.);
      float occlusion=smoothstep(.04,.30,point.y)*(.42+.58*smoothstep(1.39,1.96,point.y));
      float keyLight=max(dot(n,key),0.);
      float warm=max(dot(n,fire),0.);
      float shine=mix(10.,76.,metal);
      float gloss=pow(max(0.,dot(n,normalize(key+v))),shine);
      vec3 c=base*(vec3(.32,.36,.45)+moon*keyLight*1.8+torch*warm*.98);
      c+=moon*(gloss*(.028+metal*1.1)+edge*keyLight*.62);
      c+=torch*(edge*warm*.32+metal*.095);
      c*=occlusion;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  root.add(new T.Mesh(geometry, surface));
  return {
    root,
    update(time: number, wind: number) {
      uniforms.time.value = time;
      uniforms.wind.value = wind;
    },
  };
}
