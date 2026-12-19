import * as T from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const noiseFunctions = ` float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
 vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fbm(vec2 p){
 float v=0.,a=.53;
 for(int i=0;i<6;i++){
 v+=noise(p)*a;p=mat2(1.78,1.1,-1.1,1.78)*p+17.;a*=.49;
 }
 return v;
 }
`;

export function range(scene: T.Scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(260, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 varying vec3 ray;
 uniform float time;
${noiseFunctions}
 void main(){
 vec3 r=normalize(ray);
 vec3 sun=normalize(vec3(.44,.19,-1.));
 float d=length(r-sun);
 float f=exp(-abs(r.y)*6.);
 vec3 c=mix(vec3(.009,.022,.062),vec3(.45,.63,.85),f);
 vec2 uv=r.xz/(max(.025,r.y+.13))*.89;
 float n=fbm(uv+vec2(.011*time,.0));
 c=mix(c,vec3(.022,.047,.102),.76*smoothstep(.39,.75,n));
 c+=vec3(.36,.51,.69)*exp(-d*5.)*(1.45-n);
 c+=vec3(1.,.92,.78)*(.67*exp(-d*29.)+1.-smoothstep(.023,.024,d))*(1.-smoothstep(.53,.75,n));
 c+=.3*pow(hash(floor(gl_FragCoord.xy)),550.)*smoothstep(.12,.32,r.y);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = 5;
  scene.add(sky);
  const noise = new ImprovedNoise();
  for (let layer = 0; layer < 3; layer++) {
    const geo = new T.PlaneGeometry(340, 65, 294, 75);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getY(i) + 32.5;
      let ridge = 0;
      for (let j = 1; j < 55; j *= 2)
        ridge +=
          Math.abs(noise.noise(x * 0.056 * j, z * 0.053 * j, layer + 4.73)) *
          Math.pow(j, -0.86);
      const h =
        (0.23 + ridge) *
          Math.pow(Math.sin((z / 65) * Math.PI), 1.6) *
          (13 + layer * 5) +
        0.09 * Math.abs(x) -
        11;
      pos.setXYZ(i, x, h, -71 - z - layer * 24);
    }
    geo.computeVertexNormals();
    const normals = geo.getAttribute('normal');
    const dye = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
    for (let i = 0; i < pos.count; i++) {
      const altitude = pos.getY(i);
      const snow = T.MathUtils.smoothstep(
        altitude +
          normals.getY(i) * 6 +
          noise.noise(pos.getX(i), altitude, pos.getZ(i)) * 2,
        4,
        9,
      );
      const shade = 0.135 + 0.89 * snow;
      dye.setXYZ(i, shade * 0.9, shade, shade * 1.12);
    }
    geo.setAttribute('color', dye);
    const rock = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        vertexColors: true,
        color: 0x73839a,
        roughness: 1,
      }),
    );
    scene.add(rock);
  }
  const cloud = new T.Mesh(
    new T.PlaneGeometry(350, 350),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: sky.material.uniforms,
      vertexShader: `varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 uniform float time;
 varying vec2 p;
 ${noiseFunctions}
 void main(){
 vec2 q=p*.1+vec2(time*.017,0.);
 float f=fbm(q+fbm(q*1.75));
 gl_FragColor=vec4(mix(vec3(.034,.076,.157),vec3(.49,.67,.85),f),smoothstep(.15,.75,f));
 #include <colorspace_fragment>
 }`,
    }),
  );
  cloud.rotation.x = -Math.PI / 2;
  cloud.position.set(0, -4.1, -65);
  scene.add(cloud);
  return (time: number) => {
    sky.material.uniforms.time.value = time;
  };
}
