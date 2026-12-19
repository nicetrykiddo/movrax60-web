import * as T from 'three';

export function arcade(
  scene: T.Scene,
  model: T.Group,
  stone: T.Texture,
  relief: T.Texture,
  rough: T.Texture,
) {
  const source = model.getObjectByName('Arcade') as T.Mesh<
    T.BufferGeometry,
    T.Material
  >;
  if (!source?.isMesh || !source.geometry.hasAttribute('uv')) throw Error('Arcade mesh missing');
  for (const map of [stone, relief, rough]) {
    map.flipY = false;
    map.anisotropy = 4;
  }
  stone.colorSpace = T.SRGBColorSpace;
  source.material.dispose();
  const surface = new T.ShaderMaterial({
    uniforms: {
      stone: { value: stone },
      relief: { value: relief },
      rough: { value: rough },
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
   uniform sampler2D stone,relief,rough;
   void main(){
     vec3 a=dFdx(point), b=dFdy(point);
     vec2 du=dFdx(chart),dv=dFdy(chart);
     vec3 t=cross(b,up)*du.x+cross(up,a)*dv.x;
     vec3 v=cross(b,up)*du.y+cross(up,a)*dv.y;
     float inv=inversesqrt(max(1.e-16,max(dot(t,t),dot(v,v))));
     vec2 slope=texture2D(relief,chart).xy*2.-1.;
     vec3 n=normalize(up+.46*(t*slope.x+v*slope.y)*inv);
     vec3 eye=cameraPosition-point;
     vec3 dir=normalize(eye);
     vec3 r=reflect(-dir,n);
     vec3 base=texture2D(stone,chart,-.32).rgb;
     float grain=texture2D(rough,chart).r;
     float fresnel=pow(1.-max(0.,dot(n,dir)),4.);
     float wet=(1.-grain)*(1.-grain);
     float glint=pow(max(0.,dot(r,normalize(vec3(1.,.6,-.6)))),22.);
     float spacing=abs(fract((-point.z-7.)/4.8+.5)-.5)*4.8;
     float lamp=length(vec3(abs(point.x)-3.03,point.y-.68,spacing));
     vec3 moon=vec3(.26,.46,.79)*(.014+.067*max(0.,n.y)+wet*(.05+glint*.82+fresnel*.36));
     vec3 warm=vec3(1.,.44,.15)*exp(-lamp*1.8)*(.21+wet*.24);
     vec3 c=base*1.32+moon+warm;
     c=mix(c,vec3(.143,.222,.322),1.-exp(-.00032*dot(eye,eye)));
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
   }`,
  });
  const sections = new T.Group();
  for (let i = 0; i < 11; i++) {
    const bay = new T.Mesh(source.geometry, surface);
    bay.position.z = -7 - i * 4.8;
    sections.add(bay);
  }
  scene.add(sections);
  return () => {
    stone.dispose();
    relief.dispose();
    rough.dispose();
  };
}
