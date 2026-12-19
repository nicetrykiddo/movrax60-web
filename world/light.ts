import * as T from 'three';
import type { ClothSimulation } from '../cloth-response';

export function silk(
  sim: ClothSimulation,
  light: T.Texture,
  relief: T.Texture,
) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      displacement: { value: sim.delta },
      rotationField: { value: sim.rotation },
      light: { value: light },
      relief: { value: relief },

      hand: { value: new T.Vector3(0.5, 0.5, 0) },
      zoom: { value: 0 },
      depth: { value: 7 },
      binding: { value: 0 },
      dim: { value: 0 },
    },
    vertexShader: `
      varying vec2 st;
      varying vec3 orig, facing, world;
      varying float distanceToEye;
      uniform sampler2D displacement, rotationField;
      uniform sampler2D light;
      uniform float binding;
      vec4 sampleField(sampler2D field,vec2 f){
        vec2 size=vec2(textureSize(field,0));
        vec2 cell=f*(size-1.);
        vec2 t=fract(cell);
        ivec2 p=ivec2(cell);
        ivec2 hi=ivec2(size)-1;
        vec4 a=texelFetch(field,p,0);
        vec4 b=texelFetch(field,min(p+ivec2(1,0),hi),0);
        vec4 c=texelFetch(field,min(p+ivec2(0,1),hi),0);
        vec4 d=texelFetch(field,min(p+1,hi),0);
        return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);
      }
      void main(){
        st=vec2(uv.x,1.-uv.y);
        vec4 turn=normalize(sampleField(rotationField,st));
        orig=normal;
        facing=normal+2.*cross(turn.xyz,cross(turn.xyz,normal)+turn.w*normal);
        vec3 texel=textureLod(light,st,3.).rgb;
        float raised=smoothstep(.025,.15,texel.g)*smoothstep(.0,.09,min(st.y,1.-st.y));
        world=position+sampleField(displacement,st).xyz+facing*raised*.016;
        vec3 cover=vec3((st-.5)*vec2(4.66,3.53),-.012-.04*exp(-abs(st.x-.5)*76.));
        world=mix(world,cover,binding);
        facing=mix(facing,vec3(0.,0.,1.),binding);
        vec4 view=modelViewMatrix*vec4(world,1.);
        distanceToEye=-view.z;
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader: `
      varying vec2 st;
      varying vec3 orig, facing, world;
      varying float distanceToEye;
      uniform sampler2D light, relief;
      uniform vec3 hand;
      uniform float zoom,depth,dim;
      vec3 yarn(vec3 n,vec3 weave){
        vec3 east=normalize(cross(vec3(0.,1.,0.),n));
        return normalize(n + .37*(east*weave.x+cross(n,east)*weave.y));
      }
      void main(){
        float coc=abs(distanceToEye-depth);
        float shift=smoothstep(.08,.72,coc)*smoothstep(.1,.65,zoom);
        vec3 color=texture2D(light,st,-.36+shift*1.94).rgb;
        vec3 weave=texture2D(relief,st,-.12+shift*1.4).xyz*2.-1.;
        vec3 N=yarn(normalize(facing),weave);
        vec3 N0=yarn(normalize(orig),weave);
        vec3 eye=normalize(cameraPosition-world);
        vec3 key=normalize(vec3(-2.6,3.69,1.98)-world);
        vec3 strip=normalize(vec3(4.5,.57,1.)-world);
        float keyShift=max(dot(N,key),0.)-max(dot(N0,key),0.);
        float rimShift=max(dot(N,strip),0.)-max(dot(N0,strip),0.);
        vec3 diffuse=clamp(vec3(1.+.95*keyShift)+vec3(.22,.35,.52)*rimShift,.30,2.45);
        float grazing=pow(1.-clamp(dot(N,eye),0.,1.),3.);
        float grain=dot(weave.xy,vec2(.25,.16));
        float sheen=pow(max(0.,dot(N,normalize(eye+strip))),23.);
        vec2 offset=(st-hand.xy)*vec2(1.32,1.);
        float edge=exp(-dot(offset,offset)*67.)*hand.z;
        color*=diffuse*(1.+grain*.16);
        color+=vec3(.36,.59,.94)*(grazing*.14+sheen*.044);
        color+=edge*(.019+color*.17)*(.86+grain);
        color*=mix(vec3(1.),vec3(.245,.266,.32),dim);
        if(!gl_FrontFacing) color*=vec3(.49,.39,.45);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}
