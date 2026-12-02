import {
  BufferGeometry, Float32BufferAttribute, Mesh, OrthographicCamera, PlaneGeometry, Points, Scene, ShaderMaterial, Vector2,
  type WebGLRenderer,
} from 'three';

export function makeCinemaOptics() {
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const geometry = new PlaneGeometry(2, 2);
  const aim = new Vector2(.68, .38);
  const uniforms = {
    pointer: { value: new Vector2(.68, .38) },
    origin: { value: new Vector2(.68, .38) },
    phase: { value: 0 },
    impulse: { value: -4 },
    aspect: { value: 1 },
    exposure: { value: 1 },
    front: { value: 0 },
    scroll: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 plate;
      void main() { plate = uv; gl_Position = vec4(position.xy, 1., 1.); }
    `,
    fragmentShader: `
      varying vec2 plate;
      uniform vec2 pointer, origin;
      uniform float phase, impulse, aspect, exposure, front, scroll;

      float band(float x,float blur) { return exp(-x*x/blur); }

      // Five-by-five marks, packed into integers so the sweep needs no texture.
      float scanMark(vec2 grid) {
        const uint marks[8] = uint[8](0x427c84u, 0x1151151u, 0x454544u, 0x1041041u,
                                     0x7c00u, 0x1000u, 0x1f8d63fu, 0x1555555u);
        vec2 cell = floor(grid);
        ivec2 pixel = ivec2(floor(fract(grid) * 7.)) - 1;
        if (any(lessThan(pixel, ivec2(0))) || any(greaterThanEqual(pixel, ivec2(5)))) return 0.;
        int index = int(mod(abs(cell.x * 17. + cell.y * 29. + floor(scroll * 16.) * 3.), 8.));
        return float((marks[index] >> uint(pixel.x + pixel.y * 5)) & 1u);
      }

      void main() {
        vec2 p = plate - .5;
        float age = max(0., phase - impulse);
        float distanceFromHit = length((plate - origin) * vec2(aspect, 1.));
        float wave = band(distanceFromHit - age * .53, .012)
          * sin(distanceFromHit * 31. - age * 15.) * exp(-age * 3.4);
        float sway = (pointer.x - .5) * .29 + (pointer.y - .5) * .10;
        if (front < .5) {
          float lane = p.x + .34 - .27 * sin(p.y * 3.2 + .52 + phase * .19 + sway);
          lane += .029 * sin(p.y * 7.1 - phase*.26) + .067 * wave;
          float key = band(lane, .0038) * smoothstep(-.60, -.09, -p.y) * .32;
          key += band(lane - .03, .053) * .16;
          float fill = band(p.x - .60 + .22 * sin(p.y * 4. - phase * .22), .022) * .38;
          vec3 color = mix(vec3(.12,.22,.34),vec3(.21,.37,.55), clamp(fill,0.,1.));
          // The water below the flag catches scattered red between the dark ripples.
          float height = mix(.22, .13, smoothstep(.72, 1.42, aspect));
          float bank = p.x - (pointer.x - .5) * .045;
          bank += .021 * sin(plate.y * 64. - phase * .7) + wave * .012;
          float ribbon = band(bank, .020) * band(plate.y - height, .006);
          float ripples = pow(.5 + .5 * sin(plate.y * 237. + sin(p.x * 29.) * 1.4 + phase * 1.1), 3.);
          float reflection = ribbon * ripples * .18 * (1. - scroll);
          float light = (key + fill) * exposure;
          color = mix(color, vec3(.55,.16,.18), reflection / max(.001, reflection + light));
          gl_FragColor = vec4(color, light + reflection);
          return;
        }

        // This layer sits in front of the cloth. Keep the center optically clear.
        float edge = smoothstep(.28, .54, abs(p.x));
        edge = max(edge * .60, smoothstep(.19, .52, -p.y));
        float glass = band(p.y + .51 - .27 * sin(p.x*4.2 + .5+sway) + wave * .052, .006);
        float rim = band(p.x - .52 - .08*sin(p.y*5.3 + .4 + phase*.23), .003);
        float glint = max(0., wave) * .21 * smoothstep(.0, .08, age);
        vec3 filmColor = mix(vec3(.15,.23,.34),vec3(.38,.53,.68), clamp(rim,0.,1.));
        float flare = (glass * .20 + rim * .14) * edge + glint;
        if (scroll > .16 && scroll < .79) {
          float sweep = smoothstep(.16, .33, scroll) * (1. - smoothstep(.61, .79, scroll));
          float path = p.y + p.x * .78 - mix(-.65, .77, scroll)
                     + sin(p.x * 4.8 + scroll * 3.) * .13;
          flare += (band(path, .0016) * .13 + band(path, .030) * .14) * sweep;
          if (abs(path) < .145) {
            float gridSize = clamp(aspect * 49., 29., 58.);
            float glyph = scanMark(plate * vec2(aspect, 1.) * gridSize);
            float ink = glyph * band(path, .0068) * sweep * .24;
            filmColor = mix(filmColor, vec3(.66,.63,.57), ink * 3.2);
            flare += ink;
          }
        }
        gl_FragColor = vec4(filmColor, flare);
      }
    `,
  });
  scene.add(new Mesh(geometry, material));

  const motesGeometry = new BufferGeometry();
  const motes = Array.from({ length: 42 }, (_, i) => [
    (i * .61803399) % 1, (i * .41421356 + .2) % 1, (i * .32471795 + .3) % 1,
  ]).flat();
  motesGeometry.setAttribute('position', new Float32BufferAttribute(motes, 3));
  const moteMaterial = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      uniform vec2 pointer;
      uniform float phase, aspect;
      varying float strength;

      void main() {
        float depth = position.z;
        float speed = .014 + depth * .022;
        vec2 p = vec2(position.x + sin(phase * .33 + depth * 16.) * .048,
          fract(position.y + phase * speed));
        vec2 fromPointer = p - pointer;
        float lift = exp(-dot(fromPointer * vec2(aspect, 1.), fromPointer * vec2(aspect, 1.)) * 24.);
        p += fromPointer * lift * .47;
        float side = smoothstep(.15, .45, abs(p.x - .5));
        float breath = .55 + .45 * sin(phase * 1.32 + position.y * 56.);
        strength = side * smoothstep(.02, .19, p.y) * (1. - smoothstep(.80, .99, p.y))
          * breath * (.22 + lift * .48);
        gl_Position = vec4(p * 2. - 1., 0., 1.);
        gl_PointSize = 1. + depth * 3.5;
      }
    `,
    fragmentShader: `
      varying float strength;
      void main() {
        float falloff = max(0., 1. - length(gl_PointCoord - .5) * 2.);
        gl_FragColor = vec4(.77,.82,.86, strength * falloff * falloff);
      }
    `,
  });
  const suspendedDust = new Points(motesGeometry, moteMaterial);
  suspendedDust.frustumCulled = false;
  scene.add(suspendedDust);

  return {
    point(x: number, y: number) { aim.set(x, y); },
    strike(x: number, y: number) {
      uniforms.origin.value.set(x, y);
      uniforms.impulse.value = uniforms.phase.value;
    },
    draw(renderer: WebGLRenderer, now: number, aspect: number, exposure: number, foreground: boolean, scroll: number, behindOpaque = false) {
      if (!foreground) uniforms.pointer.value.lerp(aim, .13);
      suspendedDust.visible = foreground;
      material.depthTest = behindOpaque;
      uniforms.phase.value = now;
      uniforms.aspect.value = aspect;
      uniforms.exposure.value = exposure;
      uniforms.front.value = Number(foreground);
      uniforms.scroll.value = scroll;
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      motesGeometry.dispose();
      moteMaterial.dispose();
    },
  };
}
