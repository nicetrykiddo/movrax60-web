import {
  Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2,
  type WebGLRenderer,
} from 'three';

export function makeCinemaOptics() {
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const geometry = new PlaneGeometry(2, 2);
  const uniforms = {
    pointer: { value: new Vector2(.68, .38) },
    origin: { value: new Vector2(.68, .38) },
    phase: { value: 0 },
    impulse: { value: -4 },
    aspect: { value: 1 },
    exposure: { value: 1 },
    front: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 plate;
      void main() { plate = uv; gl_Position = vec4(position.xy, 0., 1.); }
    `,
    fragmentShader: `
      varying vec2 plate;
      uniform vec2 pointer, origin;
      uniform float phase, impulse, aspect, exposure, front;

      float band(float x,float blur) { return exp(-x*x/blur); }

      void main() {
        vec2 p = plate - .5;
        float age = max(0., phase - impulse);
        float distanceFromHit = length((plate - origin) * vec2(aspect, 1.));
        float wave = band(distanceFromHit - age * .53, .012)
          * sin(distanceFromHit * 31. - age * 15.) * exp(-age * 3.4);
        float sway = (pointer.x - .5) * .29 + (pointer.y - .5) * .10;
        float lane = p.x + .34 - .27 * sin(p.y * 3.2 + .52 + phase * .19 + sway);
        lane += .029 * sin(p.y * 7.1 - phase*.26) + .067 * wave;
        float key = band(lane, .0038) * smoothstep(-.60, -.09, -p.y) * .32;
        key += band(lane - .03, .053) * .16;
        float fill = band(p.x - .60 + .22 * sin(p.y * 4. - phase * .22), .022) * .38;

        // This layer sits in front of the cloth. Keep the center optically clear.
        float edge = smoothstep(.28, .54, abs(p.x));
        edge = max(edge * .60, smoothstep(.19, .52, -p.y));
        float glass = band(p.y + .51 - .27 * sin(p.x*4.2 + .5+sway) + wave * .052, .006);
        float rim = band(p.x - .52 - .08*sin(p.y*5.3 + .4 + phase*.23), .003);
        float glint = max(0., wave) * .21 * smoothstep(.0, .08, age);
        float flare = (glass * .20 + rim * .14) * edge + glint;
        float bloom = (key + fill) * exposure;
        vec3 backColor = mix(vec3(.43,.23,.18),vec3(.64,.32,.20), clamp(fill,0.,1.));
        vec3 filmColor = mix(vec3(.35,.13,.10),vec3(.75,.40,.24), clamp(rim,0.,1.));
        gl_FragColor = vec4(mix(backColor, filmColor, front), mix(bloom, flare, front));
      }
    `,
  });
  scene.add(new Mesh(geometry, material));

  return {
    point(x: number, y: number) { uniforms.pointer.value.set(x, y); },
    strike(x: number, y: number) {
      uniforms.origin.value.set(x, y);
      uniforms.impulse.value = uniforms.phase.value;
    },
    draw(renderer: WebGLRenderer, now: number, aspect: number, exposure: number, foreground: boolean) {
      uniforms.phase.value = now;
      uniforms.aspect.value = aspect;
      uniforms.exposure.value = exposure;
      uniforms.front.value = Number(foreground);
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
