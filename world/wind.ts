import * as T from 'three';
import { random } from './material';

export function gust(t: number) {
  return 0.72 + 0.42 * Math.sin(t * 1.3) + 0.21 * Math.sin(0.57 * t + 0.82);
}

export function drift(t: number) {
  return (
    0.72 * t -
    (0.42 / 1.3) * Math.cos(1.3 * t) -
    (0.21 / 0.57) * Math.cos(0.57 * t + 0.82)
  );
}

export function flurries(scene: T.Scene, uniforms: Record<string, T.IUniform>) {
  const rng = random(632);
  const cloud = new T.BufferGeometry();
  const points = new Float32Array(1200 * 3);
  for (let i = 0; i < points.length; i++) points[i] = rng();
  cloud.setAttribute('position', new T.BufferAttribute(points, 3));
  const snow = new T.Points(
    cloud,
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      transparent: true,
      vertexShader: `
      uniform float time,wind;
      varying float alpha;
      void main(){
        float phase=position.z*26.;
        float speed=.55+position.x*.59;
        float x=mod(position.x*40.+wind*1.42+.27*sin(time+phase),40.)-20.;
        float y=mod(position.y*19.-speed*time,19.)-6.;
        float z=-60.-position.z*32.+.35*cos(phase+.74*time);
        vec4 eye=viewMatrix*vec4(x,y,z,1.);
        gl_Position=projectionMatrix*eye;
        float d=-eye.z;
        gl_PointSize=clamp(15.*speed/max(d,.2),1.4,4.);
        alpha=.58*smoothstep(1.,5.,d)*(1.-smoothstep(18.,42.,d))*smoothstep(-3.,0.,y);
      }`,
      fragmentShader: `
      varying float alpha;
      void main(){
        gl_FragColor=vec4(.86,.92,1.,alpha*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));
      }`,
    }),
  );
  snow.frustumCulled = false;
  scene.add(snow);
}
