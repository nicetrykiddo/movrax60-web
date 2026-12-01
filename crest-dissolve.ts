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

      void main() {
        vec2 correction = vec2(aspect, 1.);
        vec2 point = (uvOnScreen - center) * correction;
        float reach = length(max(center, 1. - center) * correction);
        float distanceFromCenter = length(point);
        float organic = sin(point.x * 17. + point.y * 12.) * .042
                      + sin(point.y * 27. - point.x * 9.) * .026;
        float edge = mix(-.22, reach + .28, amount) - distanceFromCenter + organic;
        float rim = exp(-edge * edge / .007);
        vec2 refraction = point / (correction * max(.18, distanceFromCenter)) * rim * .023;
        vec4 a = texture2D(flag, uvOnScreen + refraction);
        vec4 b = texture2D(crest, uvOnScreen - refraction);
        gl_FragColor = mix(a, b, smoothstep(-.16, .16, edge));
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
