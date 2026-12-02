import * as THREE from 'three';

export function makeCrestDissolve(renderer: THREE.WebGLRenderer) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return;
  const geometry = new THREE.PlaneGeometry(2, 2);
  const plate = new THREE.Scene();
  const camera = new THREE.Camera();
  const flag = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const crest = flag.clone();
  const sizes = new THREE.Vector2();
  const uniforms = {
    flag: { value: flag.texture },
    crest: { value: crest.texture },
    center: { value: new THREE.Vector2() },
    amount: { value: 0 },
    aspect: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 uvOnScreen;
      void main() { uvOnScreen = uv; gl_Position = vec4(position.xy, 0., 1.); }
    `,
    fragmentShader: `
      varying vec2 uvOnScreen;
      uniform sampler2D flag, crest;
      uniform vec2 center;
      uniform float amount, aspect;

      float randomize(vec2 cell) {
        vec3 points = fract(vec3(cell.xyx) * .1031);
        points += dot(points, points.yzx + 33.33);
        return fract((points.x + points.y) * points.z);
      }

      vec4 salt(vec2 point, vec2 correction, float grid, float offset) {
        vec2 cell = floor(point * grid + offset);
        float seed = randomize(cell);
        vec2 anchor = (cell + .16 + .68 * vec2(seed, randomize(cell + 47.)) - offset) / grid;
        float flight = 1. - smoothstep(.08, .76, amount);
        vec2 wind = vec2(.17 + seed * .24, .055 * sin(anchor.y * 21. + seed * 17.));
        vec2 sampleAt = (anchor - wind * flight) / correction;
        vec4 shape = texture2D(crest, sampleAt);
        float distanceToGrain = length((point - anchor) * grid);
        float radius = mix(.06, .19, seed * seed);
        float softness = max(.025, length(fwidth(point)) * grid * .40);
        float glow = 1. - smoothstep(radius, radius + softness, distanceToGrain);
        float fade = smoothstep(.085, .27, amount) * (1. - smoothstep(.61, .96, amount));
        float alpha = glow * fade * shape.a * mix(.28, .96, seed);
        vec3 light = mix(vec3(.48,.30,.17), vec3(1.15,.86,.57), seed);
        return vec4(light * alpha, alpha);
      }

      void main() {
        vec2 correction = vec2(aspect, 1.);
        vec2 point = (uvOnScreen - center) * correction;
        float reach = length(max(center, 1. - center) * correction);
        float distanceFromCenter = length(point);
        float organic = sin(point.x * 17. + point.y * 12.) * .042
                      + sin(point.y * 27. - point.x * 9.) * .026;
        float edge = mix(-.24, reach + .28, smoothstep(.01, .72, amount)) - distanceFromCenter + organic;
        float rim = exp(-edge * edge / .007);
        vec2 refraction = point / (correction * max(.18, distanceFromCenter)) * rim * .016;
        vec4 a = texture2D(flag, uvOnScreen + refraction);
        vec4 b = texture2D(crest, uvOnScreen - refraction);
        float release = smoothstep(-.12, .13, edge);
        float solid = smoothstep(.40, .92, amount);
        vec4 exposed = a * (1. - release) + b * release * solid;
        vec2 corrected = uvOnScreen * correction;
        vec4 fine = salt(corrected, correction, 126., 74.);
        vec4 coarse = salt(corrected, correction, 68., 0.);
        vec4 grains = fine + coarse * (1. - fine.a);
        gl_FragColor = grains + exposed * (1. - grains.a);
        // Both offscreen scenes were blended over transparent black.
        gl_FragColor.rgb /= max(gl_FragColor.a, .001);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const plane = new THREE.Mesh(geometry, material);
  plane.frustumCulled = false;
  plate.add(plane);
  return {
    draw(amount: number, center: THREE.Vector2, drawFlag: () => void, drawCrest: () => void) {
      renderer.getDrawingBufferSize(sizes);
      const scale = Math.min(1, 1650 / Math.max(sizes.x, sizes.y));
      const width = Math.max(1, Math.round(sizes.x * scale));
      const height = Math.max(1, Math.round(sizes.y * scale));
      if (flag.width !== width || flag.height !== height) {
        flag.setSize(width, height);
        crest.setSize(width, height);
      }
      uniforms.center.value.copy(center);
      uniforms.amount.value = amount;
      uniforms.aspect.value = sizes.x / sizes.y;
      renderer.setRenderTarget(flag);
      renderer.clear();
      drawFlag();
      renderer.setRenderTarget(crest);
      renderer.clear();
      drawCrest();
      renderer.setRenderTarget(null);
      renderer.render(plate, camera);
    },
    dispose() {
      material.dispose();
      geometry.dispose();
      flag.dispose();
      crest.dispose();
    },
  };
}
