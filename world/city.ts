import * as T from 'three';
import { random } from './material';
import type { Weather } from './weather';

export function city(scene: T.Scene, weather: Weather) {
  const rand = random(7721);
  const clock = { value: 0 };
  const stone = new T.ShaderMaterial({
    uniforms: { ...weather, time: clock },
    vertexShader: `
    attribute vec4 detail;
    varying vec3 point;
    varying vec2 cells;
    varying vec2 face;
    void main(){
      vec3 p=position;
      if(detail.x<0.) p.y+=(.5-p.y)*p.x*(detail.x+1.);
      else p.xz*=mix(1., detail.x, p.y+.5);
      point=(instanceMatrix*vec4(p,1.)).xyz;
      face=detail.zw;
      cells=vec2(uv.x*detail.y,(.5-p.y)*length(instanceMatrix[1].xyz)*.86);
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
    fragmentShader: `
    uniform float time,dawn,dusk,rain;
    varying vec3 point;
    varying vec2 face;
    varying vec2 cells;
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    void main(){
      vec3 n=normalize(cross(dFdx(point),dFdy(point)));
      vec3 dir=cameraPosition-point;
      float d=length(dir);
      float rim=pow(max(0.,1.-abs(dot(n,normalize(dir)))),3.);
      float moon=max(dot(n,normalize(vec3(.84,.64,-.48))),0.);
      float seed=face.y;
      vec2 edge=abs(fract(cells)-.5);
      float block=hash(floor(cells*vec2(2.,6.))+seed);
      float strut=smoothstep(.38,.5,edge.x);
      float ambient=.35+.65*smoothstep(.0,.22,cells.y);
      float overhang=1.-.52*smoothstep(.35,.5,edge.y);
      float erosion=hash(floor(point.xy*18.)+floor(point.z*14.5));
      float shade=(.24+.58*block+.4*seed+.35*erosion)*ambient;
      vec3 frost=vec3(.13,.38,.54)*(moon*moon*.61+rim*.16);
      vec3 c=vec3(.004,.01,.024)+frost;
      c*=shade*(.54+.46*overhang+.27*strut);
      if(face.x<-.5){
        c*=.27+.19*strut;
        c+=frost*(.53*strut+.08);
      }else if(face.x<0.){
        c+=vec3(.095,.053,.031)*(.09+moon+rim)*(.3+max(n.y,.0));
      }else if(face.x>.0){
        vec2 q=fract(cells)-.5;
        float lit=hash(floor(cells)+seed*13.);
        float aa=clamp(fwidth(cells.x)*.49,.035,.35);
        float arch=max(abs(q.x)-.122,max(q.y-.17,-q.y-.29+abs(q.x)));
        float window=1.-smoothstep(-aa,aa,arch);
        c*=1.-.86*window;
        float lamp=smoothstep(.73,.98,lit+face.x*.22);
        float flare=exp(-12.*length(q*vec2(1.,.62)));
        float flicker=.91+.09*sin(time*2.9+lit*95.);
        c+=vec3(1.,.447,.131)*lamp*(.85*window+.61*flare)*flicker*(1.-dawn*.62);
      }
      vec3 tint=mix(mix(vec3(1.),vec3(1.3,.98,.74),dawn),vec3(1.23,.73,.79),dusk);
      float altitude=point.y+1.6*sin(.39*point.x+.42*point.z-time*.17)+1.2*sin(.61*point.z-.74*point.x+time*.13);
      float vapor=exp(-.20*max(-3.,altitude+4.))*smoothstep(1.,78.,d);
      float depth=1.-exp(-d*(.00061+.0028*rain)-vapor*1.17);
      vec3 mist=mix(mix(vec3(.03,.094,.16),vec3(.36,.33,.292),dawn),vec3(.238,.105,.159),dusk);
      gl_FragColor=vec4(mix(c*tint,mist*(.74+.42*vapor),depth),1.);
      #include <colorspace_fragment>
    }`,
  });
  const forms = [
    new T.CylinderGeometry(1, 1, 1, 8),
    new T.CylinderGeometry(1, 1, 1, 4).rotateY(Math.PI / 4),
  ];
  const parts = forms.map(() => ({
    matrices: [] as T.Matrix4[],
    details: [] as number[],
  }));
  const beacons: number[] = [];
  const step = Math.PI / 4;
  const pivot = new T.Object3D();
  function piece(
    x: number,
    z: number,
    y: number,
    h: number,
    w: number,
    ratio = 1,
    lit = 0,
    square = false,
    depth = w,
  ) {
    const group = parts[Number(square)];
    pivot.position.set(x, y + h / 2, z);
    pivot.scale.set(w, h, depth);
    pivot.updateMatrix();
    group.matrices.push(pivot.matrix.clone());
    group.details.push(
      ratio,
      (square ? 4 : 8) * Math.max(1, Math.round(0.87 * w)),
      lit,
      rand(),
    );
  }
  function pinnacle(
    x: number,
    z: number,
    top: number,
    r: number,
    base: number,
  ) {
    const h = top - r * 3.6;
    piece(x, z, base, h - base, r, 1, 0.31);
    if (r > 0.7) {
      piece(x, z, h - r * 1.97, r * 0.14, r * 1.1, 0.98, -0.1);
      piece(x, z, h - r * 2.21, r * 0.06, r * 1.06, 0.98, -0.1);
      for (let i = 0; i < 8; i++) {
        const u = x + Math.sin(i * step) * r;
        const v = z + Math.cos(i * step) * r;
        piece(u, v, base, h - base + r * 0.2, r * 0.097, 0.83, 0, true);
        piece(u, v, h + r * 0.09, r * 1.04, r * 0.137, 0.01, -1, true);
      }
      piece(x, z, h + 1.55 * r, r * 0.11, r * 0.57, 0.98, -0.1);
      piece(x, z, h + 2.79 * r, r * 0.13, r * 0.19, 0.77, -0.1);
    }
    piece(x, z, h - 0.28 * r, 0.34 * r, r, 1.27, -0.2);
    piece(x, z, h, 0.65 * r, r * 1.22, 0.62, -1);
    piece(x, z, h + 0.6 * r, 2.53 * r, 0.79 * r, 0.06, -1);
    piece(x, z, h + 3.02 * r, 0.58 * r, 0.08 * r, 0.1, -0.2, true);
  }
  function cathedral(x: number, z: number, top: number, r: number) {
    const crown = top - r * 6;
    piece(x, z, -26, 26 + crown, r * 1.6, 0.89, 0.35);
    piece(x, z, crown - r * 1.2, r * 1.45, r * 1.38, 1.17, 0.92);
    piece(x, z, crown + 0.18 * r, 0.52 * r, 1.63 * r, 0.58, -1);
    pinnacle(x, z, top, r, crown + 0.43 * r);
    for (let i = 0; i < 8; i++) {
      const u = Math.sin(i * step),
        v = Math.cos(i * step);
      const h = crown + (i % 2 === 0 ? 2.65 : 1.71) * r;
      pinnacle(x + u * r * 1.42, z + v * r * 1.42, h, 0.34 * r, -17);
      piece(
        x + u * r * 1.78,
        z + v * r * 1.78,
        -23,
        23 + crown - r * 1.6,
        0.33 * r,
        0.6,
        0,
        true,
      );
      piece(
        x + u * r * 1.78,
        z + v * r * 1.78,
        crown - r * 1.6,
        1.58 * r,
        0.24 * r,
        0,
        -1,
        true,
      );
    }
    for (const y of [crown + 0.13 * r, crown - r * 1.3, crown - r * 2.9]) {
      piece(x, z, y, r * 0.12, r * 1.66, 1, -0.2);
    }
    beacons.push(x, crown - 0.33 * r, z + 1.82 * r);
  }
  function span(x: number, z: number, end: number, y: number) {
    const w = Math.abs(x - end);
    piece((x + end) * 0.5, z, y, 0.44, w * 0.71, 1, 0, true, 0.68);
    const rise = (u: number) =>
      w * (0.58 - Math.sqrt(0.3364 - 0.21 * u * u - 0.11 * u));
    for (const k of [1, -1]) {
      const center = (x + end) * 0.5;
      for (let i = 0; i < 8; i++) {
        const u = (i + 0.5) / 8;
        const a = rise(i / 8),
          b = rise((i + 1) / 8);
        const h = 0.14 + 0.5 * (a + b);
        piece(
          center + k * w * 0.5 * u,
          z,
          y - h - 0.02,
          h + 0.24,
          w * 0.0444,
          -1 - (k * (b - a) * Math.SQRT1_2) / (h + 0.24),
          0,
          true,
          0.49,
        );
      }
    }
  }
  cathedral(32, -88, 25, 1.94);
  cathedral(25, -87, 16.8, 1.24);
  cathedral(39, -91, 19, 1.51);
  cathedral(31, -81, 14.1, 1.19);
  cathedral(46, -97, 13.7, 1.19);
  span(25, -87, 32, 7.1);
  span(32, -89.5, 39, 5.2);
  cathedral(-33, -76, 17, 1.68);
  cathedral(-24, -76, 11.8, 1.35);
  span(-24, -76, -33, 2.65);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const z = -26 - j * 17 + rand() * 3;
      const x = s * (13 + rand() * 4);
      const h = (2 + rand() * 6.9) * (j === 0 ? 0.53 : 0.82);
      const end = x + s * (8 + rand() * 4);
      pinnacle(x, z, h, 0.86, -26);
      pinnacle(end, z, h + rand() * 6, 0.95, -26);
      span(x, z, end, h - 6.3);
      for (let i = 0; i < 22; i++) {
        const u = x + s * rand() * 38;
        const v = z - rand() * 12;
        const near = Math.exp(-Math.hypot(u - 32, v + 88) * 0.08);
        const y = -8 + rand() * 6 + near * 14;
        const r = 0.37 + rand() * 0.73;
        if (rand() < 0.33) pinnacle(u, v, y + 4, r * 0.56, -26);
        else {
          piece(u, v, -26, 26 + y, r, 1, 0.53, true);
          piece(u, v, y, r * (1 + rand()), 1.17 * r, 0.02, -1, true);
        }
      }
    }
  }
  for (const [i, geometry] of forms.entries()) {
    const { matrices, details } = parts[i];
    geometry.setAttribute(
      'detail',
      new T.InstancedBufferAttribute(new Float32Array(details), 4),
    );
    const mesh = new T.InstancedMesh(geometry, stone, matrices.length);
    matrices.forEach((matrix, j) => mesh.setMatrixAt(j, matrix));
    scene.add(mesh);
  }
  const lights = new T.BufferGeometry();
  lights.setAttribute('position', new T.Float32BufferAttribute(beacons, 3));
  scene.add(
    new T.Points(
      lights,
      new T.ShaderMaterial({
        uniforms: { time: clock },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
      uniform float time;
      varying float glow;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(3200./max(1.,-p.z),12.,100.);
        glow=.74+.12*sin(time*2.+position.x)+.1*sin(time*4.);
      }`,
        fragmentShader: `
      varying float glow;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.43,.099,glow*(exp(-d*12.)*.67+exp(-d*d*1150.)));
      }`,
      }),
    ),
  );
  return (time: number) => {
    clock.value = time;
  };
}
