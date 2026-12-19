import * as T from 'three';
import type { Weather } from './weather';

export function arcade(
  scene: T.Scene,
  model: T.Group,
  stone: T.Texture,
  relief: T.Texture,
  rough: T.Texture,
  detail: T.Texture,
  weather: Weather,
) {
  const source = model.getObjectByName('Arcade') as T.Mesh<
    T.BufferGeometry,
    T.Material
  >;
  if (!source?.isMesh || !source.geometry.hasAttribute('uv'))
    throw Error('Arcade mesh missing');
  for (const map of [stone, relief, rough]) {
    map.flipY = false;
    map.anisotropy = 4;
  }
  detail.wrapS = detail.wrapT = T.RepeatWrapping;
  detail.anisotropy = 4;
  stone.colorSpace = T.SRGBColorSpace;
  source.material.dispose();
  const surface = new T.ShaderMaterial({
    uniforms: {
      ...weather,
      stone: { value: stone },
      relief: { value: relief },
      rough: { value: rough },
      detail: { value: detail },
    },
    vertexShader: `
   varying vec2 chart;
   varying vec3 point,up;
   void main(){
     chart=uv;
     point=(modelMatrix*vec4(position,1.)).xyz;
     up=normal;
     gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   }`,
    fragmentShader: `
   varying vec2 chart;
   varying vec3 point,up;
   uniform sampler2D stone,relief,rough,detail;
   uniform float dawn,dusk,rain;
   void main(){
     vec3 a=dFdx(point), b=dFdy(point);
     vec2 du=dFdx(chart),dv=dFdy(chart);
     vec3 t=cross(b,up)*du.x+cross(up,a)*dv.x;
     vec3 v=cross(b,up)*du.y+cross(up,a)*dv.y;
     float inv=inversesqrt(max(1.e-16,max(dot(t,t),dot(v,v))));
     vec2 slope=texture2D(relief,chart).xy*2.-1.;
     vec3 n=normalize(up+.46*(t*slope.x+v*slope.y)*inv);
     vec2 plane=abs(up.y)>.6?point.xz:(abs(up.x)>.6?point.zy:point.xy);
     vec3 slate=texture2D(detail,plane*.42).rgb;
     float fleck=texture2D(detail,plane*2.3).b;
     vec2 tilt=(slate.rg-.5)*.47;
     vec3 shift=abs(up.y)>.6?vec3(tilt.x,0.,tilt.y):(abs(up.x)>.6?vec3(0.,tilt.y,tilt.x):vec3(tilt,0.));
     n=normalize(n+shift);
     vec3 eye=cameraPosition-point;
     vec3 dir=normalize(eye);
     vec3 r=reflect(-dir,n);
     vec3 base=texture2D(stone,chart,-.32).rgb;
     float grain=texture2D(rough,chart).r;
     float fresnel=pow(1.-max(0.,dot(n,dir)),4.);
     float wet=(1.-grain)*(1.-grain);
     base*=.48+.76*slate.b+.28*fleck;
     float damp=smoothstep(.27,.7,texture2D(detail,plane*.14).b)*smoothstep(.89,1.,up.y);
     wet+=.42*damp;
     base*=1.-.27*damp;
     float glint=pow(max(0.,dot(r,normalize(vec3(1.,.6,-.6)))),22.);
     float spacing=abs(fract((-point.z-7.)/4.8+.5)-.5)*4.8;
     float lamp=length(vec3(abs(point.x)-3.03,point.y-.68,spacing));
     vec3 moon=vec3(.26,.46,.79)*(.014+.067*max(0.,n.y)+wet*(.05+glint*.82+fresnel*.36));
     vec3 warm=vec3(1.,.44,.15)*exp(-lamp*1.8)*(.21+wet*.24);
     vec3 c=base*1.32+moon+warm;
     vec3 bounce=vec3(0.);
     float current=-7.-4.8*clamp(floor((-point.z-7.)/4.8+.5),4.,10.);
     for(int i=0;i<3;i++){
       float z=current+float(i-1)*4.8;
       if(z< -55.1||z> -26.) continue;
       vec3 delta=vec3(point.x<0.?-3.03:3.03,.68,z)-point;
       float spec=pow(max(0.,dot(r,normalize(delta))),mix(16.,86.,1.-grain));
       bounce+=vec3(1.,.48,.19)*spec*(.16+wet*4.)/(1.+dot(delta,delta)*.48);
     }
     c+=bounce*(1.+rain);
     c*=mix(mix(vec3(.74,.84,1.),vec3(1.16,1.,.84),dawn),vec3(1.04,.72,.81),dusk);
     c+=vec3(1.,.42,.13)*exp(-lamp*3.)*.22;
     vec2 local=vec2(abs(point.x)-3.03,spacing);
     float radius=length(local);
     float height=abs(point.y-.68);
     if(radius<.143 && height<.343){
       float edge=pow(1.-clamp(dot(dir,up),0.,1.),1.4);
       float ribs=cos(atan(local.y,local.x)*48.);
       float core=exp(-height*height*18.)*(1.-.69*edge);
       float glass=.54+.46*core+.046*ribs+.13*(fleck-.5);
       c=mix(vec3(.31,.108,.024),vec3(1.11,.81,.52),glass*glass);
       c+=.18*pow(max(ribs,0.),8.);
     }else if(radius<.29 && height<.56){
       c*=vec3(.48,.38,.29)*(.73+.54*slate.b);
       c+=vec3(.34,.17,.06)*pow(abs(n.y),6.);
     }
     c=mix(c,vec3(.143,.222,.322),1.-exp(-.00032*dot(eye,eye)));
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
   }`,
  });
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(2.9, 3.3),
    new T.ShaderMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 delta;
      varying float strength;
      void main(){
        vec4 eye=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        strength=smoothstep(1.,3.,-eye.z)*(1.-smoothstep(18.,42.,-eye.z));
        eye.xyz+=normalize(-eye.xyz)*.26;
        eye.xy+=position.xy;
        delta=uv-.5;
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying vec2 delta;
      varying float strength;
      void main(){
        float d=length(vec2(delta.x,max(0.,abs(delta.y)-.07)));
        gl_FragColor=vec4(1.,.56,.24,strength*exp(-d*8.)*.165);
      }`,
    }),
    14,
  );
  const sections = new T.Group();
  for (let i = 0; i < 7; i++) {
    const bay = new T.Mesh(source.geometry, surface);
    bay.position.z = -26.2 - i * 4.8;
    sections.add(bay);
    for (let j = 0; j < 2; j++)
      glow.setMatrixAt(
        2 * i + j,
        new T.Matrix4().makeTranslation(
          j === 0 ? -3.03 : 3.03,
          0.68,
          bay.position.z,
        ),
      );
  }
  scene.add(sections, glow);
  return () => {
    stone.dispose();
    relief.dispose();
    rough.dispose();
    detail.dispose();
  };
}
