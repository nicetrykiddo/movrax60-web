import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Weather } from './weather';
import { drift } from './wind';

const shader = {
  uniforms: {
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    color: { value: null },
    time: { value: 0 },
    wind: { value: 0 },
    hull: { value: new T.Vector3() },
    lamp: { value: new T.Vector3() },
    touch: { value: new T.Vector3(0, 0, -8) },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 reflection;
    varying vec3 point;
    void main(){
      reflection=textureMatrix*vec4(position,1.);
      point=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time, wind;
    uniform vec3 touch,hull,lamp;
    uniform float rain,dawn,dusk;
    varying vec4 reflection;
    varying vec3 point;
    float random(vec2 p){
      vec3 q=fract(vec3(p.xyx)*.1031);
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float wave(vec2 p){
      vec2 f=fract(p),i=floor(p);
      f=f*f*(3.-2.*f);
      return mix(mix(random(i),random(i+vec2(1.,0.)),f.x),
                 mix(random(i+vec2(0.,1.)),random(i+1.),f.x),f.y);
    }
    void main(){
      vec2 p=point.xz;
      vec3 eye=cameraPosition-point;
      float dist=length(eye);
      float fade=1.-smoothstep(6.,60.,dist);
      float chop=wave(p*vec2(1.7,9.)+vec2(-wind*.46,time*.66));
      float fine=wave(p*vec2(6.,28.)-vec2(wind*.9,time*1.2));
      float swell=wave(p*vec2(.55,2.)-vec2(wind*.23,time*.38));
      float radius=length(p-touch.xy);
      float age=time-touch.z;
      float ring=sin(radius*20.-age*10.)*exp(-pow(abs(radius-age*.68)*2.1,2.)-age*.88);
      vec2 cell=p*2.7;
      float hit=fract(time*1.7+random(floor(cell)));
      float drop=length(fract(cell)-.5);
      float splash=sin(40.*(drop-hit*.48))*exp(-90.*pow(abs(drop-hit*.48),2.))*(1.-hit)*rain;
      vec2 local=mat2(cos(hull.z),sin(hull.z),-sin(hull.z),cos(hull.z))*(p-hull.xy);
      float waterline=length(local/vec2(3.04,.53));
      float wash=max(0.,abs(local.y)-.48-.25*max(0.,-local.x));
      float wake=sin(wash*13.-time*3.6)*smoothstep(.0,1.,-local.x)*exp(-wash*2.+min(0.,local.x)*.34);
      float pole=abs(waterline-1.);
      float ripple=sin(pole*16.-time*3.)*exp(-pole*1.8);
      float tilt=(chop-.5)+.62*(swell-.5)+fade*(.44*(fine-.5)+ring*.65+ripple*.52+wake*.5+splash*.43);
      vec2 uv=reflection.xy/reflection.w;
      uv+=vec2((fine-.5)*.011,tilt*.067)*(.14+.86*fade);
      vec3 image=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
      float fresnel=pow(1.-max(0.,eye.y/dist),3.);
      vec3 deep=mix(vec3(.002,.009,.017),vec3(.022,.049,.071),swell);
      vec3 water=mix(deep,image,.29+.56*fresnel);
      water+=vec3(.22,.3,.39)*pow(max(0.,tilt),6.)*.14;
      vec3 lampRay=lamp-cameraPosition;
      float lightDistance=length(eye.xz+lampRay.xz*(eye.y/(eye.y+lamp.y+1.55)));
      water+=vec3(1.,.4,.074)*exp(-lightDistance*3.)*(.32+.57*chop);
      water*=.28+.72*smoothstep(.65,1.43,waterline);
      water+=.067*abs(splash)*fade;
      water=mix(water,vec3(.044,.098,.18)+vec3(.24,.14,.08)*dawn+vec3(.19,.045,.036)*dusk,smoothstep(24.,118.,dist)*.72);
      gl_FragColor=vec4(water,1.);
      #include <colorspace_fragment>
    }`,
};

export function water(scene: T.Scene, weather: Weather) {
  const surface = new Reflector(new T.PlaneGeometry(290, 211), {
    textureWidth: 640,
    textureHeight: 384,
    multisample: 0,
    shader,
  });
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, -1.55, -79);
  surface.renderOrder = -1;
  scene.add(surface);
  const uniforms = (surface.material as T.ShaderMaterial).uniforms;
  Object.assign(uniforms, weather);
  const render = surface.onBeforeRender;
  const view = new T.Matrix4();
  const lens = new T.Matrix4();
  let last = -1;
  surface.onBeforeRender = function (...args) {
    const [renderer, , camera] = args;
    const now = uniforms.time.value;
    const stationary =
      view.equals(camera.matrixWorld) && lens.equals(camera.projectionMatrix);
    if (stationary && now > last && now - last < 0.048) return;
    if (last < 0 && !renderer.extensions.has('EXT_color_buffer_float'))
      surface.getRenderTarget().texture.type = T.UnsignedByteType;
    view.copy(camera.matrixWorld);
    lens.copy(camera.projectionMatrix);
    last = now;
    const overlays = scene.children.filter(
      (o) => o.renderOrder === 99 && o.visible,
    );
    for (const child of overlays) child.visible = false;
    try {
      render.apply(surface, args);
    } finally {
      for (const child of overlays) child.visible = true;
    }
  };
  const waterPlane = new T.Plane(new T.Vector3(0, 1, 0), 1.55);
  const hit = new T.Vector3();
  return {
    ripple(ray: T.Ray) {
      if (ray.intersectPlane(waterPlane, hit))
        uniforms.touch.value.set(hit.x, hit.z, uniforms.time.value);
    },
    update(time: number, boat: T.Group, lamp: T.Vector3, hand: T.Vector3) {
      uniforms.time.value = time;
      uniforms.wind.value = drift(time);
      uniforms.hull.value.set(
        boat.position.x,
        boat.position.z,
        boat.rotation.y,
      );
      uniforms.lamp.value.copy(lamp);
      if (hand.z > 0.4)
        uniforms.touch.value.set(
          boat.position.x + hand.x * 2 - 1,
          boat.position.z + 0.65,
          time - 0.5,
        );
    },
    dispose() {
      surface.getRenderTarget().dispose();
    },
  };
}
