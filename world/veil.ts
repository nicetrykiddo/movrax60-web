import * as T from 'three';
import { random } from './material';
import type { Weather } from './weather';

export function veil(scene: T.Scene, weather: Weather) {
  const rng = random(932);
  const points = new Float32Array(420 * 3);
  for (let i = 0; i < points.length; i++) points[i] = rng();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(points, 3));
  const uniforms = {
    ...weather,
    time: { value: 0 },
    travel: { value: 0 },
    pointer: { value: new T.Vector2() },
    pixel: { value: 1 },
    impulse: { value: new T.Vector3(0, 0, -5) },
  };
  const dust = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float time,travel,pixel,rain,snow;
      uniform vec2 pointer;
      uniform vec3 impulse;
      varying float intensity,blur,amber;
      void main(){
        float seed=position.x*94.;
        float speed=.5+1.7*position.z;
        amber=step(.61,position.y);
        float wet=rain*(1.-amber);
        float direction=mix(-1.,1.,amber);
        float z=fract(position.z+travel*.043);
        float nearEye=pow(z,4.);
        vec2 p=position.xy;
        p.x+=time*.018*speed+.025*sin(seed+time*.79)+travel*.013;
        p.y+=direction*(time*.043*speed+.017*sin(time+seed))-time*.42*wet;
        p=fract(p)*2.-1.;
        p*=1.+nearEye*.92;
        vec2 offset=p-pointer;
        p+=offset*exp(-9.*dot(offset,offset))*.26;
        p-=pointer*nearEye*.17;
        vec2 ray=p-impulse.xy;
        float age=time-impulse.z;
        float wave=exp(-48.*pow(abs(length(ray)-age*.81),2.)-age*2.8);
        p+=ray*wave*.68;
        float glow=.4+.6*pow(sin(seed+time*.73)*.5+.5,2.);
        float edge=smoothstep(0.,.32,length(p));
        float cycle=smoothstep(.0,.13,z)*(1.-smoothstep(.9,1.,z));
        intensity=glow*edge*cycle*(1.-nearEye*.7);
        intensity*=mix(.56*snow+.25*rain,.69,amber);
        blur=nearEye;
        gl_PointSize=pixel*(1.5+z*1.8+nearEye*31.+wet*5.);
        gl_Position=vec4(p,.1,1.);
      }`,
      fragmentShader: `
      uniform float rain;
      varying float intensity,blur,amber;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float wet=rain*(1.-amber);
        p.x=(p.x-.18*p.y*wet)*(1.+4.*wet);
        float r=length(p);
        float glow=mix(exp(-7.*r),exp(-26.*r*r),blur);
        float core=(1.-smoothstep(.0,.19,r))*(1.-blur);
        vec3 color=mix(vec3(.69,.81,1.),vec3(1.,.64,.26),amber);
        gl_FragColor=vec4(color,intensity*(core+glow)*(1.-smoothstep(.34,.5,r)));
      }`,
    }),
  );
  dust.frustumCulled = false;
  dust.layers.set(1);
  dust.renderOrder = 99;
  scene.add(dust);
  return {
    pulse(x: number, y: number) {
      uniforms.impulse.value.set(x, y, uniforms.time.value);
    },
    update(time: number, travel: number, x: number, y: number) {
      uniforms.time.value = time;
      uniforms.travel.value = travel;
      uniforms.pointer.value.set(x, y);
      uniforms.pixel.value = Math.min(2, devicePixelRatio);
    },
  };
}
