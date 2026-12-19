import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ClothSimulation, clothShader } from './cloth-response';
import { mountCrestInspection } from './crest-inspection';
import { makeCrestDissolve } from './crest-dissolve';
import { makeCinemaOptics } from './cinema-optics';
import { makeHoist } from './flag-hoist';
import { flagSurface, hoistPivot } from './flag-surface';
import { FlagGrip } from './flag-grip';
import { makeSilkWeave } from './woven-silk';
import { chapter, position, stops } from './flag-track';
import { hall, type Story } from './world/hall';
const clamp = THREE.MathUtils.clamp,
  lerp = THREE.MathUtils.lerp;
const smooth = (a: number, b: number, x: number) =>
  THREE.MathUtils.smoothstep(x, a, b);

const wizardOutline = [
  [0.37, 0.771],
  [0.305, 0.731],
  [0.354, 0.726],
  [0.353, 0.682],
  [0.235, 0.526],
  [0.276, 0.448],
  [0.2, 0.369],
  [0.233, 0.322],
  [0.203, 0.266],
  [0.275, 0.245],
  [0.344, 0.202],
  [0.408, 0.243],
  [0.544, 0.253],
  [0.576, 0.206],
  [0.578, 0.249],
  [0.691, 0.281],
  [0.63, 0.398],
  [0.791, 0.531],
  [0.792, 0.728],
  [0.707, 0.722],
  [0.637, 0.615],
];
function isWizard(uv?: THREE.Vector2) {
  if (!uv) return false;
  let inside = false;
  for (
    let i = 0, j = wizardOutline.length - 1;
    i < wizardOutline.length;
    j = i++
  ) {
    const [a, b] = wizardOutline[i];
    const [c, d] = wizardOutline[j];
    if (b > uv.y !== d > uv.y && uv.x < a + ((c - a) * (uv.y - b)) / (d - b))
      inside = !inside;
  }
  return inside;
}

function shadeSilk(
  material: THREE.MeshStandardMaterial,
  woven: boolean,
  cloth: ClothSimulation,
  weave: THREE.DataTexture,
  handLight: THREE.Vector4,
  clothRecoil: THREE.Vector4,
  opening: THREE.IUniform<number>,
) {
  material.side = THREE.DoubleSide;
  const brocade = material.name === 'Copper brocade';
  if (material.name === 'Oxblood silk') material.color.setHex(0xb21a24);
  if (brocade) material.color.setHex(0xf4e5d1);
  if (material.name === 'Mulberry reverse') material.color.setHex(0x9b1b22);
  const physical = material instanceof THREE.MeshPhysicalMaterial;
  const useWeave = physical && woven;
  if (physical) {
    const clothRoughness = brocade ? 0.53 : 0.64;
    material.roughness = woven ? clothRoughness : 0.68;
    material.sheen = woven ? 0.78 : 0.51;
    material.sheenRoughness = woven ? 0.57 : 0.66;
    material.sheenColor
      .copy(material.color)
      .lerp(new THREE.Color(0.47, 0.44, 0.49), 0.22);
    if (useWeave) {
      material.anisotropy = brocade ? 0.49 : 0.37;
      material.anisotropyRotation = Math.PI / 2;
      if (brocade) material.color.multiplyScalar(0.84);
    } else {
      material.anisotropy = 0;
      if (material.name === 'Honey silk binding') {
        material.roughness = 0.44;
        material.sheen = 0.83;
        material.sheenRoughness = 0.46;
        material.sheenColor.lerp(new THREE.Color(0xffe5bf), 0.38);
      }
    }
  }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clothDelta = { value: cloth.delta };
    shader.uniforms.clothRotation = { value: cloth.rotation };
    shader.uniforms.fringeRotation = { value: cloth.fringe };
    shader.vertexShader =
      clothShader +
      'varying vec2 loomUV; varying vec2 fabricUV;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
        vec4 rotation = sampleCloth(clothRotation, true);
        if (_cloth.z > 0.) rotation = sampleFringe(rotation);
        objectNormal = rotateWithCloth(objectNormal, rotation);`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        loomUV = uv;
        fabricUV = _cloth.xy;
        transformed = clothRest + sampleCloth(clothDelta, false).xyz + rotateWithCloth(clothOffset, rotation);`,
        );
    shader.uniforms.opening = opening;
    shader.fragmentShader =
      'uniform float opening; varying vec2 fabricUV;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if(opening>0.){
          vec2 d=(fabricUV-.5)*vec2(1.27,1.);
          float thread=sin(d.x*2820.)*.005+sin(d.y*2410.)*.006;
          float radius=length(d)+sin(atan(d.x,d.y)*18.)*.011+thread;
          if(radius<opening) discard;
        }`,
      );
    if (!useWeave) return;
    shader.uniforms.silkWeave = { value: weave };
    shader.uniforms.handLight = { value: handLight };
    shader.uniforms.clothRecoil = { value: clothRecoil };
    shader.fragmentShader =
      'uniform sampler2D silkWeave; uniform vec4 handLight; uniform vec4 clothRecoil; varying vec2 loomUV;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec2 repeats = vec2(164., 132.);
        vec4 silkSample = texture2D(silkWeave, loomUV * repeats);
        vec2 yarnFootprint = fwidth(loomUV * repeats * 8.);
        float yarnDetail = 1. - smoothstep(.28, .95, max(yarnFootprint.x, yarnFootprint.y));
        float dyeVariation = 0.024 * sin(loomUV.x * 224. + 0.6 * sin(loomUV.y * 71.))
                           + 0.018 * sin(loomUV.y * 192. - 0.7 * sin(loomUV.x * 29.));
        diffuseColor.rgb *= ${brocade ? '0.66 + 0.65' : '0.78 + 0.44'} * silkSample.b + dyeVariation;
`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
        float faceAngle = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
        float foldFade = smoothstep(.035, .24, faceAngle);
        vec2 silkSlope = (silkSample.rg * 2. - 1.) * (.15 + .18 * yarnDetail) * foldFade;
        normal = normalize(normal + silkSlope.x * tbn[0] + silkSlope.y * tbn[1]);
        ${brocade ? 'diffuseColor.rgb *= mix(vec3(.72,.65,.70), gl_FrontFacing ? vec3(1.) : vec3(.48,.35,.45), foldFade);' : ''}`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        vec2 offset = (fabricUV - handLight.xy) * vec2(1.06, 1.);
        float lightFalloff = exp(-dot(offset, offset) * mix(38., 83., handLight.w));
        float recoil = 0.;
        if (clothRecoil.w > 0.) {
          vec2 recoilUV = (fabricUV - clothRecoil.xy) * vec2(1.17, .85);
          float front = length(recoilUV) - .64 * clothRecoil.z;
          float wave = exp(-front * front * 420.) - .36 * exp(-(front + .047) * (front + .047) * 465.);
          recoil = wave * clothRecoil.w * smoothstep(0., .10, clothRecoil.z)
                 * (1. - smoothstep(.26, .94, clothRecoil.z));
        }
        roughnessFactor += (0.52 - silkSample.b) * 0.24 - lightFalloff * handLight.z * .19 - recoil * .20;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
        float yarnLight = lightFalloff * handLight.z * (.43 + .57 * silkSample.b);
        totalEmissiveRadiance += vec3(.10, .14, .20) * yarnLight
                               + vec3(.17, .105, .069) * max(recoil, 0.);`,
        )
        .replace(
          '#include <lights_physical_fragment>',
          THREE.ShaderChunk.lights_physical_fragment.replace(
            'vec2 anisotropyV = anisotropyVector;',
            'vec2 yarnAxis = mix(vec2(1., 0.), vec2(0., 1.), silkSample.a);\n' +
              'vec2 anisotropyV = mix(anisotropyVector * .64, normalize(yarnAxis) * length(anisotropyVector), yarnDetail * foldFade);',
          ),
        );
  };
  material.customProgramCacheKey = () =>
    useWeave ? (brocade ? 'brocade' : 'twill') : 'yarn';
  material.defines = { ...material.defines, USE_UV: '' };
}

export function mountTextile(viewport: HTMLElement, story: Story) {
  const surface = document.createElement('div');
  surface.className = 'loom';
  surface.setAttribute('aria-hidden', 'true');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'),
    owner = new AbortController(),
    { signal } = owner;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    viewport.dataset.failed = '';
    return () => {};
  }
  viewport.prepend(surface);
  surface.append(renderer.domElement);
  renderer.setClearColor(0x1b1b1b, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  const weave = makeSilkWeave(renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(35, 1, 0.1, 65);
  const world = hall(scene, camera, story);
  const optics = makeCinemaOptics();
  const dissolve = makeCrestDissolve(renderer);
  const key = new THREE.DirectionalLight(0xfff1de, 2.43);
  key.position.set(-4.4, 5.1, 3.35);
  key.target.position.set(1.8, 1.6, 0);
  const rim = new THREE.DirectionalLight(0xabc9ec, 2.17);
  rim.position.set(4, 3, -4);
  const bounce = new THREE.HemisphereLight(0xd3deed, 0x252634, 0.93);
  const pole = makeHoist();
  scene.add(key, key.target, rim, bounce, pole);

  const simulation = new ClothSimulation();
  const cloth = new THREE.Group();
  cloth.name = 'Hoist pivot';
  cloth.position.copy(hoistPivot);
  simulation.collider.visible = false;
  cloth.add(simulation.collider);
  scene.add(cloth);
  const ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2();
  function releaseResources(root: THREE.Object3D) {
    const materials = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(
          (mat) => materials.add(mat),
        );
      }
    });
    materials.forEach((mat) => mat.dispose());
  }
  const handLight = new THREE.Vector4(0.56, 0.5, 0, 0);
  const handTarget = new THREE.Vector2(0.56, 0.5);
  const clothRecoil = new THREE.Vector4(0.56, 0.5, 1, 0);
  const opening = { value: 0 };
  const impact = new THREE.Vector2(0.52, 0.4);
  let brocade: THREE.MeshStandardMaterial | undefined;
  let film: HTMLElement | null = null,
    grab: HTMLElement | null = null;
  let crest: ReturnType<typeof mountCrestInspection>;
  let routeInputs = new AbortController();
  let ready = false,
    disposed = false,
    frame = 0,
    last = 0,
    progress = 0,
    reading = 0;
  let tilt = 0,
    vertical = 0;
  let look = 0,
    pointer = 0,
    width = 1,
    height = 1,
    quality = 1,
    slow = 0;
  let shots: HTMLElement[] = [];
  let ranks: HTMLElement[] = [];
  let metric = '#' + story.rank;
  let drag: {
    x: number;
    y: number;
    id: number;
    grip: FlagGrip | null;
    started: number;
    moved: boolean;
    held: boolean;
    wizard: boolean;
  } | null = null;
  let inView = viewport.getBoundingClientRect().bottom > 0;
  let hoveringSilk = false;
  let modelLoaded = false;
  let openingRendered = false;
  let crestVisible = false;
  let crestMix = 0;
  function cancelGrab() {
    simulation.release();
    drag = null;
    film?.removeAttribute('data-cloth-pressed');
    requestDraw();
  }
  function activate() {
    const visible = ready && !!film;
    if (!visible && drag) cancelGrab();
    if (!visible && film?.dataset.crest) crest?.close();
    surface.toggleAttribute('data-ready', visible);
    film?.toggleAttribute('data-loom', visible);
    document.body.classList.toggle('has-silk', visible);
  }
  function requestDraw() {
    if (!frame && !disposed && !document.hidden && ready && film && inView)
      frame = requestAnimationFrame(draw);
  }
  function scroll() {
    if (!film) return;
    const next = position();
    progress = next;
    reading = chapter(next);
    if (ranks.length) {
      const panel = Math.min(
        ranks.length - 1,
        Math.round(scrollY / Math.max(1, innerHeight)),
      );
      metric = ranks[panel].innerText;
    }
    shots.forEach((shot, i) => {
      const t = next - stops[i].at;
      const enter = i ? smooth(-0.058, 0, t) : 1;
      const leave = i === 0 ? smooth(0, 0.036, t) : smooth(0.091, 0.142, t);
      shot.style.setProperty('--exposure', String(enter * (1 - leave)));
      shot.style.setProperty('--lift', 36 * (1 - enter) - 32 * leave + 'px');
      shot.style.setProperty(
        '--size',
        String(0.94 + enter * 0.06 + leave * 0.055),
      );
    });
    const name = stops[reading].id;
    if (film.dataset.scene !== name) {
      film.dataset.scene = name;
      film.querySelectorAll('.trail a').forEach((el, i) => {
        if (i === reading) el.setAttribute('aria-current', 'location');
        else el.removeAttribute('aria-current');
      });
    }
    if (reading !== 1) world.hover(-1);
    if (next > 0.055) crestMix = 0;
    if (next > 0.055 && drag) cancelGrab();
    if (film?.dataset.crest && next > 0.035) crest?.close();
    if (reading !== 0 || next > 0.055) {
      hoveringSilk = false;
      clothRecoil.w = 0;
      film?.removeAttribute('data-crest-hover');
      film?.removeAttribute('data-cloth-hover');
    }
    requestDraw();
  }
  function resize() {
    width = Math.max(1, surface.clientWidth);
    height = Math.max(1, surface.clientHeight);
    renderer.setPixelRatio(
      Math.max(
        0.7,
        Math.min(devicePixelRatio, width < 730 ? 1.65 : 1.4, 1650 / width) *
          quality,
      ),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    scroll();
  }
  let lightTime = 0;
  function draw(now: number) {
    frame = 0;
    if (disposed || document.hidden || !ready || !film || !inView) return;
    const elapsed = last ? now - last : 16,
      dt = Math.min(elapsed / 1000, 0.05);
    last = now;
    const quiet = reduce.matches;
    const charge = Math.sin(progress * Math.PI) ** 2;
    const cameraTime = quiet ? stops[reading].at : progress;
    const ending = cameraTime > 0.81;
    opening.value = ending ? 0 : smooth(0.093, 0.125, cameraTime) * 0.46;
    cloth.visible = pole.visible = cameraTime < 0.152 || ending;
    cloth.position.z = hoistPivot.z + (ending ? -72 : 0);
    pole.position.z = ending ? -72 : 0;
    const outro = smooth(0.48, 1, cameraTime);
    key.intensity = lerp(2.43, 2.12, outro);
    bounce.intensity = lerp(0.93, 0.86, outro);
    rim.intensity = lerp(2.17, 2.5, outro);
    if (!quiet) {
      if (clothRecoil.w > 0) {
        clothRecoil.z += dt * 2.5;
        if (clothRecoil.z >= 1) clothRecoil.w = 0;
      }
      if (cloth.visible)
        simulation.advance(dt, charge * 1.15 + (hoveringSilk ? 0.4 : 0));
      lightTime += dt;
      rim.intensity += 0.22 * Math.sin(lightTime * 0.7) + charge * 0.55;
    }
    look = lerp(look, quiet ? 0 : pointer, quiet ? 1 : 1 - Math.exp(-dt * 10));
    tilt = THREE.MathUtils.damp(tilt, quiet ? 0 : vertical, 7, dt);
    world.update(
      cameraTime,
      lightTime,
      quiet ? 1 : dt,
      look,
      tilt,
      ndc,
      metric,
    );
    if (brocade) {
      const glow = film.hasAttribute('data-crest-hover') ? 0.16 : 0;
      brocade.emissiveIntensity = quiet
        ? glow
        : THREE.MathUtils.damp(brocade.emissiveIntensity, glow, 14, dt);
    }
    renderer.autoClear = false;
    renderer.clear();
    const showingCrest = film.dataset.crest === 'open';
    const holding = !!drag?.grip;
    const lightStrength =
      reading !== 0 || showingCrest
        ? 0
        : holding
          ? 0.88
          : hoveringSilk
            ? 0.4
            : 0;
    const { damp } = THREE.MathUtils;
    const follow = handLight.z < 0.025 || holding ? 1 : 1 - Math.exp(-dt * 34);
    handLight.x = lerp(handLight.x, handTarget.x, follow);
    handLight.y = lerp(handLight.y, handTarget.y, follow);
    handLight.z = quiet
      ? 0
      : damp(
          handLight.z,
          lightStrength,
          lightStrength > handLight.z ? 27 : 14,
          dt,
        );
    handLight.w = quiet ? 0 : damp(handLight.w, Number(holding), 22, dt);
    if (showingCrest !== crestVisible && !quiet)
      optics.strike(impact.x, impact.y);
    crestVisible = showingCrest;
    crestMix = quiet
      ? Number(showingCrest)
      : clamp(
          crestMix +
            (showingCrest ? 1.45 : -2.2) * Math.min(elapsed / 1000, 0.2),
          0,
          1,
        );
    const sweep = quiet ? 0 : progress;
    const aspect = width / height;
    const exposure = 1 + charge * 0.65;
    if (dissolve && crest && crestMix > 0 && crestMix < 1) {
      optics.draw(renderer, lightTime, aspect, exposure, false, sweep);
      dissolve.draw(
        crestMix,
        impact,
        () => renderer.render(scene, camera),
        () => {
          crest?.draw(width, height, now, dt, quiet, true);
        },
      );
    } else {
      if (!crest?.draw(width, height, now, dt, quiet))
        renderer.render(scene, camera);
      optics.draw(renderer, lightTime, aspect, exposure, false, sweep, true);
    }
    optics.draw(renderer, lightTime, aspect, 1, true, sweep);
    renderer.autoClear = true;
    if (!openingRendered) {
      openingRendered = true;
      film.dispatchEvent(new Event('flag:ready'));
    }
    if (elapsed > 36 && elapsed < 1800) slow++;
    else slow = Math.max(0, slow - 1);
    if (slow > 22 && quality > 0.73) {
      quality = Math.max(0.73, quality - 0.12);
      slow = 0;
      resize();
    }
    if (!quiet) requestDraw();
    else last = 0;
  }
  function setRay(x: number, y: number) {
    ndc.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    ray.setFromCamera(ndc, camera);
  }
  function bind() {
    routeInputs.abort();
    crest?.dispose();
    routeInputs = new AbortController();
    const options = { signal: routeInputs.signal };
    film = document.querySelector('main');
    visibility.disconnect();
    visibility.observe(
      film?.querySelector('.roster-heading, .screening, .salt-cover') ??
        viewport,
    );
    grab = document.querySelector('.grab');
    shots = Array.from(document.querySelectorAll('.chapter'));
    ranks = Array.from(document.querySelectorAll('.projected-rank'));
    metric = '#' + story.rank;
    world.hover(-1);
    crestMix = 0;
    crestVisible = false;
    crest = film
      ? mountCrestInspection(film, renderer, requestDraw, releaseResources)
      : undefined;
    drag = null;
    hoveringSilk = false;
    handLight.z = handLight.w = clothRecoil.w = 0;
    pointer = 0;
    simulation.reset();
    function linkUnderPointer(e: MouseEvent) {
      if (!isSceneTarget(e.target) || !film?.classList.contains('home'))
        return null;
      setRay(e.clientX, e.clientY);
      if (progress > 0.46 && progress < 0.61 && world.intersects(ray, 'vault'))
        return '#featured .scene-link';
      if (progress > 0.72 && progress < 0.842 && world.intersects(ray, 'book'))
        return '#notes .scene-link';
      return null;
    }
    function atOpening() {
      return reading === 0 && progress <= 0.055;
    }
    function isSceneTarget(target: EventTarget | null) {
      return (
        target instanceof Element &&
        film?.contains(target) &&
        (target === grab ||
          !target.closest('a, button, [role="dialog"], .member-sheet'))
      );
    }
    const targetPoint = new THREE.Vector3();
    const onSeal = (e: MouseEvent) => {
      if (
        !ready ||
        !inView ||
        progress < 0.18 ||
        progress > 0.38 ||
        !(e.target instanceof Element)
      )
        return -1;
      const label = e.target.closest<HTMLElement>('[data-seal]');
      if (label) return Number(label.dataset.seal);
      if (!isSceneTarget(e.target)) return -1;
      setRay(e.clientX, e.clientY);
      return world.hit(ray);
    };
    document.addEventListener(
      'click',
      (e) => {
        if (!isSceneTarget(e.target)) return;
        const link = linkUnderPointer(e);
        if (link) film?.querySelector<HTMLElement>(link)?.click();
        const index = onSeal(e);
        if (index >= 0)
          film
            ?.querySelector<HTMLElement>('[data-seal="' + index + '"]')
            ?.click();
      },
      options,
    );
    document.addEventListener(
      'pointermove',
      (e) => {
        const index = onSeal(e);
        world.hover(index);
        film?.toggleAttribute(
          'data-over-seal',
          index >= 0 || !!linkUnderPointer(e),
        );
        if (reduce.matches && reading === 1) requestDraw();
      },
      options,
    );
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (
          !ready ||
          !film ||
          film.dataset.crest === 'open' ||
          drag ||
          !e.isPrimary ||
          e.button !== 0 ||
          !atOpening() ||
          !isSceneTarget(e.target)
        )
          return;
        setRay(e.clientX, e.clientY);
        const hit = ray.intersectObject(simulation.collider, false)[0];
        if (!hit?.uv) return;
        handTarget.copy(hit.uv);
        film.toggleAttribute('data-cloth-pressed', !reduce.matches);
        let grip = null;
        if (hit?.uv && !reduce.matches) {
          const origin = simulation.grab(hit.uv.x, hit.uv.y);
          const view = camera.getWorldDirection(new THREE.Vector3());
          const up = new THREE.Vector3().setFromMatrixColumn(
            camera.matrixWorld,
            1,
          );
          const anchor = flagSurface(0, hit.uv.y, new THREE.Vector3());
          grip = new FlagGrip(origin, hit.point, anchor, view, up);
          const pull = grip.target(ray.ray, targetPoint);
          if (pull) simulation.pull(pull);
        }
        drag = {
          x: e.clientX,
          y: e.clientY,
          id: e.pointerId,
          grip,
          started: e.timeStamp,
          moved: false,
          held: false,
          wizard: atOpening() && isWizard(hit?.uv),
        };
        requestDraw();
      },
      options,
    );
    document.addEventListener(
      'pointermove',
      (e) => {
        if (
          ready &&
          film &&
          !drag &&
          e.pointerType === 'mouse' &&
          atOpening() &&
          film.dataset.crest !== 'open'
        ) {
          setRay(e.clientX, e.clientY);
          const hit =
            isSceneTarget(e.target) &&
            ray.intersectObject(simulation.collider, false)[0];
          hoveringSilk = !!(hit && hit.uv);
          if (hit && hit.uv) handTarget.copy(hit.uv);
          film.toggleAttribute('data-cloth-hover', !!hit);
          film.toggleAttribute('data-crest-hover', !!hit && isWizard(hit.uv));
          requestDraw();
        }
        if (!drag || drag.id !== e.pointerId) return;
        if (
          !drag.moved &&
          Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7
        ) {
          drag.moved = true;
          drag.held ||= e.timeStamp - drag.started > 180;
        }
        const { grip } = drag;
        if (grip && drag.moved && !reduce.matches) {
          setRay(e.clientX, e.clientY);
          const pull = grip.target(ray.ray, targetPoint);
          if (pull) simulation.pull(pull);
        }
        requestDraw();
      },
      options,
    );
    document.addEventListener(
      'touchmove',
      (e) => {
        if (!drag?.grip || e.touches.length !== 1 || !e.cancelable) return;
        if (!drag.moved && e.timeStamp - drag.started > 180) drag.held = true;
        if (drag.held) e.preventDefault();
      },
      { ...options, passive: false },
    );
    function release(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      if (
        e.type === 'pointerup' &&
        drag.grip &&
        drag.moved &&
        atOpening() &&
        !reduce.matches
      ) {
        const travel = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
        clothRecoil.set(
          handTarget.x,
          handTarget.y,
          0,
          lerp(0.24, 0.63, smooth(10, 140, travel)),
        );
      }
      if (
        e.type === 'pointerup' &&
        !drag.moved &&
        drag.wizard &&
        atOpening() &&
        isSceneTarget(e.target)
      ) {
        setRay(e.clientX, e.clientY);
        if (isWizard(ray.intersectObject(simulation.collider, false)[0]?.uv)) {
          impact.set(e.clientX / width, 1 - e.clientY / height);
          if (!reduce.matches) optics.strike(impact.x, impact.y);
          crest?.toggle();
        }
      }
      cancelGrab();
    }
    window.addEventListener('pointerup', release, options);
    window.addEventListener('pointercancel', release, options);
    window.addEventListener('blur', cancelGrab, options);
    document.documentElement.addEventListener(
      'pointerleave',
      () => {
        hoveringSilk = false;
        film?.removeAttribute('data-crest-hover');
        film?.removeAttribute('data-cloth-hover');
        requestDraw();
      },
      options,
    );
    activate();
    scroll();
  }
  new GLTFLoader().load(
    '/models/standard.glb',
    (gltf) => {
      if (disposed) {
        releaseResources(gltf.scene);
        return;
      }
      const yarnMaterials = new Set<THREE.MeshStandardMaterial>();
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !obj.geometry.hasAttribute('uv'))
          yarnMaterials.add(obj.material);
      });
      const wovenVariants = new Map<
        THREE.MeshStandardMaterial,
        THREE.MeshStandardMaterial
      >();
      const configured = new Set<THREE.MeshStandardMaterial>();
      let hasBinding = true;
      gltf.scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        if (!obj.geometry.getAttribute('_cloth')) {
          hasBinding = false;
          return;
        }
        obj.geometry.translate(-hoistPivot.x, -hoistPivot.y, -hoistPivot.z);
        simulation.bindMesh(obj.geometry);
        obj.frustumCulled = false;
        const woven = obj.geometry.hasAttribute('uv');
        if (woven && yarnMaterials.has(obj.material)) {
          const source = obj.material as THREE.MeshStandardMaterial;
          if (!wovenVariants.has(source))
            wovenVariants.set(source, source.clone());
          obj.material = wovenVariants.get(source)!;
        }
        if (!configured.has(obj.material)) {
          shadeSilk(
            obj.material,
            woven,
            simulation,
            weave,
            handLight,
            clothRecoil,
            opening,
          );
          if (woven && obj.material.name === 'Copper brocade') {
            brocade = obj.material;
            obj.material.emissive.setHex(0xffaf77);
            obj.material.emissiveIntensity = 0;
          }
          configured.add(obj.material);
        }
      });
      if (!hasBinding) {
        viewport.dataset.failed = '';
        releaseResources(gltf.scene);
        return;
      }
      cloth.add(gltf.scene);
      modelLoaded = true;
      ready = true;
      activate();
      resize();
    },
    undefined,
    () => {
      ready = false;
      viewport.dataset.failed = '';
      activate();
    },
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      if (inView && e.pointerType === 'mouse' && !drag) {
        pointer = (e.clientX / width) * 2 - 1;
        vertical = (e.clientY / height) * 2 - 1;
        ndc.set(pointer, -vertical);
        if (!reduce.matches)
          optics.point(e.clientX / width, 1 - e.clientY / height);
      }
    },
    { signal },
  );
  window.addEventListener('scroll', scroll, { passive: true, signal });
  document.addEventListener('flag:route', bind, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      last = 0;
      requestDraw();
    },
    { signal },
  );
  reduce.addEventListener(
    'change',
    () => {
      if (reduce.matches) {
        if (drag) cancelGrab();
        clothRecoil.w = 0;
        simulation.reset();
      }
      requestDraw();
    },
    { signal },
  );
  renderer.domElement.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      ready = false;
      activate();
    },
    { signal },
  );
  renderer.domElement.addEventListener(
    'webglcontextrestored',
    () => {
      ready = modelLoaded;
      activate();
      resize();
    },
    { signal },
  );
  const visibility = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      last = 0;
      if (inView) requestDraw();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    { rootMargin: '100px 0px' },
  );
  const observer = new ResizeObserver(resize);
  observer.observe(surface);
  bind();
  return () => {
    disposed = true;
    routeInputs.abort();
    owner.abort();
    observer.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(frame);
    ready = false;
    activate();
    cloth.remove(simulation.collider);
    simulation.dispose();
    weave.dispose();
    world.dispose();
    optics.dispose();
    dissolve?.dispose();
    crest?.dispose();
    releaseResources(scene);
    renderer.dispose();
    surface.remove();
  };
}
