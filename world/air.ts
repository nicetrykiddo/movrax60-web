import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random, metal } from './material';

export function atmosphere(scene: T.Group, texture: T.Texture) {
  const next = random(513);
  const grain = new Uint8Array(256 * 256);
  for (let i = 0; i < grain.length; i++) grain[i] = next() * 255;
  const noise = new T.DataTexture(grain, 256, 256, T.RedFormat);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.magFilter = noise.minFilter = T.LinearFilter;
  noise.needsUpdate = true;
  const uniforms = {
    noiseTex: { value: noise },
    time: { value: 0 },
    travel: { value: 0 },
    drift: { value: 0 },
    ratio: { value: 1 },
  };
  const mist = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
      varying vec2 v;
      void main(){v=uv; gl_Position=vec4(position.xy,1.,1.);}
    `,
      fragmentShader: `
      varying vec2 v;
      uniform sampler2D noiseTex;
      uniform float time, travel, drift, ratio;
      float noise(vec2 p){return texture2D(noiseTex,p/256.).r;}
      float fog(vec2 p){
        return noise(p)*.55+noise(p*2.1)*.25+noise(p*4.9)*.12+noise(p*10.1)*.08;
      }
      void main(){
        vec2 p=(v-.5)*vec2(ratio,1.);
        float slope=p.x-.68*p.y-.15+drift*.03;
        float ray=noise(vec2(slope*18.,8.+time*.035))*.55+noise(vec2(slope*80.,4.+time*.012))*.18;
        float smoke=fog(p*5.+vec2(time*.09,travel*12.));
        float density=.24+smoke*.87;
        float halo=exp(-dot(p*vec2(1.,1.21),p*vec2(1.,1.21))*2.9);
        float sun=exp(-pow(abs(slope)*2.1,2.))*smoothstep(-.48,.49,p.y);
        vec3 col=vec3(.018,.022,.032)+vec3(.24,.24,.26)*halo*density;
        col+=vec3(.68,.48,.305)*sun*(.32+ray)*density;
        col+=vec3(.39,.072,.024)*exp(-abs(p.y+.19)*6.)*smoke;
        col*=.4+.66*smoothstep(-.55,-.03,p.y);
        col+=(noise(gl_FragCoord.xy)-.5)*.023;
        gl_FragColor=vec4(col,1.);
      }
    `,
    }),
  );
  mist.frustumCulled = false;
  mist.renderOrder = -100;
  scene.add(mist);
  const haze = new T.Mesh(
    mist.geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: T.AdditiveBlending,
      vertexShader: mist.material.vertexShader,
      fragmentShader: `
      varying vec2 v;
      uniform sampler2D noiseTex;
      uniform float time,travel,drift,ratio;
      float noise(vec2 p){return texture2D(noiseTex,p/256.).r;}
      void main(){
        vec2 q=(v-.5)*vec2(ratio,1.);
        vec2 p=q+vec2(.17+drift*.024,0.);
        float a=(p.x-.67*p.y)/(1.32-p.y);
        float ray=noise(vec2(14.*a,time*.042))*noise(vec2(a*37.,8.43));
        float streaks=noise(vec2(139.*a,1.3))*.32+ray;
        float cone=exp(-5.*abs(a-.2))*smoothstep(-.38,.50,q.y);
        float clouds=noise(q*6.+vec2(travel*19.+time*.03,.1))*noise(q*12.-time*.06);
        vec3 color=vec3(1.,.73,.49)*cone*(streaks*.48+.1);
        float veil=exp(-abs(q.y+.217-.11*clouds)*9.)*clouds;
        color+=vec3(.8,.24,.11)*veil*(.1+.8*smoothstep(.18,.8,abs(q.x)));
        color+=vec3(.62,.67,.82)*clouds*.09;
        color+=(noise(gl_FragCoord.xy+floor(time*12.))-.5)*.032;
        gl_FragColor=vec4(color,1.);
      }
    `,
    }),
  );
  haze.frustumCulled = false;
  haze.renderOrder = 3;
  scene.add(haze);
  const columns: T.BufferGeometry[] = [];
  const trims: T.BufferGeometry[] = [];
  for (let row = 0; row < 20; row++) {
    const z = -4.6 * row - 2;
    for (const side of [-1, 1]) {
      const x = side * (7.45 + next() * 1.8);
      const size = 0.5 + next() * 0.49;
      columns.push(new T.BoxGeometry(size * 2, 28, 1.4).translate(x, 0, z));
      for (let i = -3; i <= 3; i++) {
        columns.push(
          new T.BoxGeometry(0.065, 28, 0.24).translate(
            x + i * size * 0.28,
            0,
            z + 0.74,
          ),
        );
      }
      for (const y of [-3.8, -3.57, 4.5, 4.87]) {
        trims.push(
          new T.BoxGeometry(size * 2.1, 0.075, 1.86).translate(x, y, z),
        );
      }
      const cable = new T.CatmullRomCurve3([
        new T.Vector3(x, 9, z),
        new T.Vector3(x * 0.75, -1 + next() * 4, z - 2),
        new T.Vector3(x * 0.82, -1.2 + next() * 2, z - 5),
        new T.Vector3(x, 7, z - 9),
      ]);
      columns.push(new T.TubeGeometry(cable, 32, 0.03, 6));
    }
  }
  const stone = metal(texture, 0x211f25, 0.93);
  const bronze = metal(texture, 0x734937);
  scene.add(
    new T.Mesh(mergeGeometries(columns), stone),
    new T.Mesh(mergeGeometries(trims), bronze),
  );
  const dust = new T.BufferGeometry();
  const particles = Array.from({ length: 4200 }, () => [
    (next() - 0.5) * 16,
    (next() - 0.5) * 11,
    10 - next() * 96,
  ]).flat();
  dust.setAttribute('position', new T.Float32BufferAttribute(particles, 3));
  const flecks = new T.Points(
    dust,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader: `
      uniform float time;
      varying float power;
      void main(){
        vec3 p=position;
        p.x+=sin(p.z+time*.35)*.16;
        p.y+=sin(p.x*4.+time*.43+p.z)*.32;
        vec4 view=modelViewMatrix*vec4(p,1.);
        float d=-view.z;
        float scale=fract(p.x*23.+position.y);
        power=smoothstep(.08,.95,d)*(1.-smoothstep(5.,16.,d))*(.15+.82*scale);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((6.+scale*14.)/d,1.,29.);
      }
    `,
      fragmentShader: `
      varying float power;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.73,.49,power*(1.-smoothstep(.01,.49,r)));
      }
    `,
    }),
  );
  scene.add(flecks);
  return {
    update(time: number, p: number, look: number, ratio: number) {
      uniforms.time.value = time;
      uniforms.travel.value = p;
      uniforms.drift.value = look;
      uniforms.ratio.value = ratio;
    },
    dispose() {
      noise.dispose();
    },
  };
}
