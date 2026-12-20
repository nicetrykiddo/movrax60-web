import * as T from 'three';
import { drift, flurries } from './wind';
import type { Weather } from './weather';
import { random } from './material';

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

export function range(scene: T.Scene, weather: Weather) {
  const sky = new T.Mesh(
    new T.SphereGeometry(260, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...weather, time: { value: 0 }, wind: { value: 0 } },
      vertexShader: `varying vec3 ray;
 void main(){ray=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 varying vec3 ray;
 uniform float time,wind,dawn,dusk,rain,snow;
${noiseFunctions}
 void main(){
 vec3 r=normalize(ray);
 vec3 sun=normalize(vec3(.59,.323,-1.));
 float d=length(r-sun);
 float f=exp(-abs(r.y)*6.);
 vec3 c=mix(vec3(.006,.019,.049),vec3(.46,.57,.69),f);
 vec2 uv=r.xz/(max(.025,r.y+.13))*.89;
 vec2 drift=vec2(.011*wind,0.);
 float n=fbm(uv*vec2(1.6,3.1)-drift);
 float cirrus=fbm(uv*vec2(2.,8.)-drift*.62);
 n=.73*n+.27*cirrus;
 c=mix(c,vec3(.022,.047,.102),.76*smoothstep(.39,.75,n));
 c+=vec3(.84,.64,.46)*exp(-d*4.3)*(1.45-n);
 c+=vec3(1.,.92,.78)*(.67*exp(-d*29.)+1.-smoothstep(.014,.015,d))*(1.-smoothstep(.53,.75,n));
 c+=.2*pow(hash(floor(uv*390.)),550.)*smoothstep(.22,.45,r.y);
 c=mix(c,vec3(.045,.082,.128),1.-smoothstep(-.22,.02,r.y));
 vec3 night=c*vec3(.102,.21,.45);
 night+=vec3(.49,.66,.95)*exp(-d*14.);
 night+=vec3(.95,.95,.85)*(1.-smoothstep(.013,.014,d));
 vec3 dawnSky=c*vec3(1.,.79,.735)+vec3(.32,.12,.035)*f;
 vec3 duskSky=c*vec3(.63,.36,.48)+vec3(.64,.153,.082)*exp(-d*3.);
 c=mix(mix(night,dawnSky,dawn),duskSky,dusk);
 c*=1.-rain*.47;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = 5;
  scene.add(sky);
  const uniforms = sky.material.uniforms;
  flurries(scene, uniforms);
  const haze = new T.Mesh(
    new T.PlaneGeometry(182,44),
    new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
        varying vec3 point;
        void main(){
          point=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
      fragmentShader:`
        varying vec3 point;
        uniform float wind,dawn,dusk;
        ${noiseFunctions}
        void main(){
          float d=length(cameraPosition-point);
          vec2 st=vec2(point.x*.09+point.z*.037-wind*.029,point.y*.24+point.z*.19);
          float vapor=fbm(st+noise(st*.48));
          float h=point.y+3.2-8.*(vapor-.45);
          float alpha=(1.-smoothstep(-6.,3.6,h))*smoothstep(6.,20.,d);
          vec3 moon=mix(vec3(.024,.069,.136),vec3(.35,.53,.61),dawn);
          vec3 tint=mix(moon,vec3(.28,.134,.18),dusk);
          float edge=exp(-abs(h+1.6)*.32);
          gl_FragColor=vec4(tint*(.43+.92*vapor+edge*.63),alpha*.91);
          #include <colorspace_fragment>
        }`,
    }),
  );
  for (const z of [-9,-23,-40,-57,-78]) {
    const sheet=haze.clone();
    sheet.position.set(0,-12,z);
    scene.add(sheet);
  }
  const air = `
    uniform float time,wind,dawn,dusk,rain,snow;
    varying vec3 point;
    ${noiseFunctions}
    vec3 haze(vec3 c) {
      vec3 ray=point-cameraPosition;
      float dist=length(ray);
      float glow=pow(max(0.,dot(normalize(ray),normalize(vec3(.59,.323,-1.)))),12.);
      vec3 air=vec3(.126,.211,.318)+glow*vec3(.46,.35,.29);
      float density=.0021*max(0.,dist-16.)*exp(-max(0.,point.y)*.078);
      vec2 flow=point.xz*.048-vec2(wind*.024,0.);
      float plume=noise(flow)*.62+noise(flow*2.9)*.28+noise(flow*6.)*.1;
      float veil=1.-smoothstep(-10.,5.,point.y+8.-plume*12.);
      float mist=veil*smoothstep(5.,42.,dist)*(.17+.59*plume);
      float banks=0.;
      for(int i=0;i<5;i++){
        vec3 samplePoint=cameraPosition+ray*(.3+.145*float(i));
        vec2 q=samplePoint.xz*vec2(.042,.091)-vec2(wind*.036,0.);
        float cloud=noise(q)+.37*noise(q*3.2)+.18*noise(q*8.);
        float altitude=samplePoint.y-1.8+3.*sin(samplePoint.z*.19);
        banks+=smoothstep(.65,1.26,cloud)*exp(-.066*altitude*altitude);
      }
      mist+=banks*.43*smoothstep(15.,88.,dist);
      vec3 grade=mix(mix(vec3(.2,.35,.58),vec3(1.1,.83,.72),dawn),vec3(.85,.45,.55),dusk);
      air*=grade;
      c*=grade;
      return mix(c,air,1.-exp(-density-mist-rain*.31));
    }
  `;
  function install(data: ArrayBuffer, strata: T.Texture) {
    const heights = new Int16Array(data);
    const geo = new T.PlaneGeometry(288, 144, 512, 256);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i), heights[i] / 512, pos.getY(i) - 133);
    }
    strata.anisotropy = 4;
    const rock = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { ...uniforms, strata: { value: strata } },
        vertexShader: `
        varying vec2 chart;
        varying vec3 point;
        void main(){
          chart=uv;
          point=position;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
        fragmentShader: `
        uniform sampler2D strata;
        varying vec2 chart;
        ${air}
        void main(){
          vec3 s=texture2D(strata,chart,-.4).rgb;
          float fleck=noise(vec2(point.x*6.,point.y*15.+point.z*2.));
          float ice=smoothstep(.025,.77,s.b+.22*(fleck-.5));
          vec3 base=mix(vec3(.023,.034,.046),vec3(.49,.63,.84),ice);
          vec3 light=vec3(.22,.34,.5)*s.r*s.r+vec3(1.38,1.11,.91)*s.g;
          gl_FragColor=vec4(haze(base*light*(.87+.26*fleck)),1.);
          #include <colorspace_fragment>
        }`,
      }),
    );
    rock.material.addEventListener('dispose', () => strata.dispose());
    scene.add(rock);
    const rng = random(94);
    const fir = new T.BufferGeometry();
    const vertices: number[] = [],
      weights: number[] = [];
    for (let level = 0; level < 6; level++) {
      const y = level * 0.126;
      for (let j = 0; j < 9; j++) {
        const a = (j * 2 * Math.PI) / 9;
        const r = (1 - y) * (0.12 + rng() * 0.11);
        vertices.push(
          0,
          y + 0.36,
          0,
          Math.sin(a) * r,
          y,
          Math.cos(a) * r,
          Math.sin(a + 0.97) * r,
          y + 0.04,
          Math.cos(a + 0.97) * r,
        );
        weights.push(1, 0.26 + rng() * 0.35, 0.25);
      }
    }
    fir.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    fir.setAttribute('shade', new T.Float32BufferAttribute(weights, 1));
    const forest = new T.InstancedMesh(
      fir,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms,
        vertexShader: `
        attribute float shade;
        varying float value;
        varying vec3 point;
        uniform float time,wind,dawn,dusk,rain,snow;
        void main(){
          point=(instanceMatrix*vec4(position,1.)).xyz;
          float wave=sin(.72*point.x+.27*point.z-wind*1.9);
          point.x+=position.y*position.y*(.049+.042*wave);
          value=shade;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
        fragmentShader: `
        varying float value;
        ${air}
        void main(){
          gl_FragColor=vec4(haze(vec3(.014,.036,.043)*value),1.);
          #include <colorspace_fragment>
        }`,
      }),
      2600,
    );
    const tree = new T.Object3D();
    let count = 0;
    for (let i = 0; i < 7600 && count < 2600; i++) {
      const ix = 131 + Math.floor(rng() * 250),
        iz = 13 + Math.floor(rng() * 94);
      const y = heights[iz * 513 + ix] / 512;
      if (y > 4 || y < -11) continue;
      const size = 0.72 + rng() * 1.65;
      tree.position.set((ix - 256) * 0.5625, y - 0.3, -61 - iz * 0.5625);
      tree.rotation.y = rng() * 6.28;
      tree.scale.set(size * 0.81, size, size * 0.81);
      tree.updateMatrix();
      forest.setMatrixAt(count++, tree.matrix);
    }
    forest.count = count;
    scene.add(forest);
  }
  return {
    install,
    update(time: number) {
      uniforms.time.value = time;
      uniforms.wind.value = drift(time);
    },
  };
}
