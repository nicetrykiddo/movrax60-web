import * as T from 'three';
import { random } from './material';

const { smoothstep, lerp, damp } = T.MathUtils;
const steps = 76;

export function lights(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  count: number,
) {
  const rng = random(346);
  const path = new Float32Array(count * steps * 3);
  const seeds = new Float32Array(count * steps * 3);
  for (let i = 0; i < count * steps; i++) {
    seeds[i * 3] = (i % steps) / (steps - 1);
    seeds[i * 3 + 1] = rng();
    seeds[i * 3 + 2] = Math.floor(i / steps);
  }
  const geometry = new T.BufferGeometry();
  const points = new T.BufferAttribute(path, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', points);
  geometry.setAttribute('seed', new T.BufferAttribute(seeds, 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      pixel: { value: 1 },
      rise: { value: 0 },
      hot: { value: -1 },
    },
    vertexShader: `
   uniform float time,pixel,rise,hot;
   attribute vec3 seed;
   varying float glow,core,chosen;
   void main(){
     float tail=seed.x;
     core=1.-step(.001,tail);
     chosen=1.-step(.25,abs(seed.z-hot));
     float t=time*2.+seed.y*82.;
     vec3 p=position+vec3(sin(t),cos(t*.79),sin(t*.58))*.16*tail*seed.y;
     vec4 eye=modelViewMatrix*vec4(p,1.);
     float weight=1.-tail;
     float target=step(-.5,hot);
     float f=rise*mix(1.,.4+1.16*chosen,target);
     glow=(.34+.35*seed.y+core*.52)*weight*weight*f;
     gl_PointSize=clamp(pixel*(2.+weight*4.+core*91.)*(1.+chosen*.54)*8./max(3.,-eye.z),1.,182.);
     gl_Position=projectionMatrix*eye;
   }`,
    fragmentShader: `
   varying float glow,core,chosen;
   void main(){
     vec2 v=gl_PointCoord-.5;
     float d=length(v);
     vec3 c=mix(vec3(1.,.54,.16),vec3(.43,.89,1.),chosen);
     float rays=exp(-abs(v.y)*310.-abs(v.x)*17.)+.44*exp(-abs(v.x)*296.-abs(v.y)*23.);
     float center=exp(-d*d*1260.);
     vec3 star=c*(exp(-d*10.)*.63+exp(-d*32.)+rays)+vec3(1.6,1.45,1.09)*center;
     gl_FragColor=vec4(mix(c*exp(-d*d*26.),star,core),glow*(1.-smoothstep(.36,.5,d)));
   }`,
  });
  const wisps = new T.Points(geometry, mat);
  wisps.renderOrder = 60;
  wisps.frustumCulled = false;
  scene.add(wisps);
  const point = new T.Vector3();
  const origin = new T.Vector3();
  const target = new T.Vector3();
  const doorway = new T.Vector3();
  const empty = new Array<number>(count).fill(0);
  let last = 0;
  return (
    p: number,
    time: number,
    pole: T.Vector3,
    portrait: boolean,
    hover: number,
  ) => {
    const rise = smoothstep(p, 0.055, 0.46) * (1 - smoothstep(p, 2.81, 3));
    wisps.visible = rise > 0;
    if (!wisps.visible) return;
    mat.uniforms.time.value = time;
    mat.uniforms.pixel.value = Math.min(2, devicePixelRatio);
    mat.uniforms.rise.value = rise;
    mat.uniforms.hot.value = hover;
    const h = Math.tan(T.MathUtils.degToRad(camera.fov * 0.5));
    const w = h * camera.aspect;
    const dt = Math.min(0.06, time - last);
    last = time;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const phase = u * 6.28;
      const join = smoothstep(p, 1.02, 1.41) * (1 - smoothstep(p, 1.46, 1.71));
      empty[i] = damp(empty[i], Number(i === hover), 6, dt);
      for (let j = 0; j < steps; j++) {
        const tail = j / (steps - 1);
        const spin = time * 0.39 + p * 4.7 + phase * 0.72 - tail * 0.63;
        const osc = Math.sin(spin * 2.2 + phase);
        const depth =
          6.3 + u * 7 + tail * 3 + Math.cos(spin) * 0.8 - empty[i] * 1.65;
        let x = 0.12 + u * 0.71 + 0.085 * Math.sin(spin * 1.7);
        let y = -0.49 + u * 1.01 + 0.23 * osc + Math.cos(spin * 2) * 0.09;
        if (portrait) {
          x = (u - 0.5) * 1.53;
          y = 0.42 + osc * 0.22;
        }
        point
          .set((x - 0.077 * tail) * w * depth, y * h * depth, -depth)
          .applyMatrix4(camera.matrixWorld);
        doorway.set(
          (i % 2 ? 1 : -1) * (0.095 + Math.sin(spin) * 0.062),
          0.2 + u * 5 + 0.25 * osc - tail * 0.72,
          -25.34 + tail * 2,
        );
        point.lerp(doorway, join);
        origin.copy(pole);
        target.copy(pole);
        const launch = smoothstep(p - 0.09 * u - 0.11 * tail, 0.055, 0.55);
        point.lerp(origin, 1 - launch);
        point.lerp(target, smoothstep(p - u * 0.16 - tail * 0.12, 2.42, 2.76));
        point.toArray(path, (i * steps + j) * 3);
      }
    }
    points.needsUpdate = true;
  };
}
