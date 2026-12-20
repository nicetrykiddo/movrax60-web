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
  const points = new Float32Array(5700 * 3);
  for (let i = 0; i < points.length; i++) points[i] = rng();
  cloud.setAttribute('position', new T.BufferAttribute(points, 3));
  const snow = new T.Points(
    cloud,
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      transparent: true,
      vertexShader: `
      uniform float time,wind,snow,rain;
      varying float alpha;
      void main(){
        float phase=position.z*26.;
        float speed=.55+position.x*.59;
        float x=mod(position.x*40.+wind*1.42+.27*sin(time+phase),40.)-20.;
        float y=mod(position.y*19.-speed*(1.+rain*9.)*time,19.)-6.;
        float z=12.-position.z*98.+.35*cos(phase+.74*time);
        vec4 eye=viewMatrix*vec4(x,y,z,1.);
        gl_Position=projectionMatrix*eye;
        float d=-eye.z;
        gl_PointSize=clamp((33.+rain*74.)*speed/max(d,.2),1.6,7.+rain*14.);
        alpha=(.81*snow+.44*rain)*smoothstep(1.,5.,d)*(1.-smoothstep(18.,42.,d))*smoothstep(-1.55,-1.,y);
      }`,
      fragmentShader: `
      uniform float rain;
      varying float alpha;
      void main(){
        vec2 drop=gl_PointCoord-.5;
        drop.x=(drop.x-.18*rain*drop.y)*(1.+rain*6.);
        gl_FragColor=vec4(.86,.92,1.,alpha*(1.-smoothstep(.07,.5,length(drop))));
      }`,
    }),
  );
  snow.frustumCulled = false;
  snow.layers.set(1);
  scene.add(snow);
}
