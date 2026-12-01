import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ClothSimulation, clothShader } from './cloth-response';
import { mountCrestInspection } from './crest-inspection';
import { makeCinemaOptics } from './cinema-optics';
import { makeHoist } from './flag-hoist';
import { flagSurface, hoistPivot } from './flag-surface';
import { FlagGrip } from './flag-grip';
import { makeSilkWeave } from './woven-silk';
import { cameraPose, filmProgress, hemMarks, readingIndex, stops } from './flag-track';
const clamp = THREE.MathUtils.clamp,
  lerp = THREE.MathUtils.lerp;
const smooth = (a: number, b: number, x: number) =>
  THREE.MathUtils.smoothstep(x, a, b);

// The mascot's silhouette from art/pin/outline.json in the flag's UV space.
const wizardOutline = [
  [.37, .771], [.305, .731], [.354, .726], [.353, .682], [.235, .526],
  [.276, .448], [.2, .369], [.233, .322], [.203, .266], [.275, .245],
  [.344, .202], [.408, .243], [.544, .253], [.576, .206], [.578, .249],
  [.691, .281], [.63, .398], [.791, .531], [.792, .728], [.707, .722],
  [.637, .615],
];
function isWizard(uv?: THREE.Vector2) {
  if (!uv) return false;
  let inside = false;
  for (let i = 0, j = wizardOutline.length - 1; i < wizardOutline.length; j = i++) {
    const [a, b] = wizardOutline[i];
    const [c, d] = wizardOutline[j];
    if ((b > uv.y) !== (d > uv.y) && uv.x < a + (c - a) * (uv.y - b) / (d - b))
      inside = !inside;
  }
  return inside;
}

// Use the top yarn's direction for the elongated highlights at close range.
function shadeSilk(
  material: THREE.MeshStandardMaterial,
  woven: boolean,
  cloth: ClothSimulation,
  weave: THREE.DataTexture,
) {
  material.side = THREE.DoubleSide;
  const brocade = material.name === 'Copper brocade';
  if (material.name === 'Oxblood silk') material.color.setHex(0xba1820);
  if (brocade) material.color.setHex(0xffe7c2);
  if (material.name === 'Mulberry reverse') material.color.setHex(0x9b1b22);
  const physical = material instanceof THREE.MeshPhysicalMaterial;
  const useWeave = physical && woven;
  if (physical) {
    const clothRoughness = brocade ? 0.51 : 0.61;
    material.roughness = woven ? clothRoughness : 0.68;
    material.sheen = woven ? 0.78 : 0.51;
    material.sheenRoughness = woven ? 0.57 : 0.66;
    material.sheenColor
      .copy(material.color)
      .lerp(new THREE.Color(0.57, 0.37, 0.28), 0.28);
    if (useWeave) {
      material.anisotropy = brocade ? 0.49 : 0.37;
      material.anisotropyRotation = Math.PI / 2;
      if (brocade) material.color.multiplyScalar(0.84);
    } else {
      material.anisotropy = 0;
      if (material.name === 'Honey silk binding') {
        // Satin's low crowns catch a narrow highlight as a fold turns.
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
      'varying vec2 loomUV;\n' +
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
        transformed = clothRest + sampleCloth(clothDelta, false).xyz + rotateWithCloth(clothOffset, rotation);`,
        );
    if (!useWeave) return;
    shader.uniforms.silkWeave = { value: weave };
    shader.fragmentShader =
      'uniform sampler2D silkWeave; varying vec2 loomUV;\n' +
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
        roughnessFactor += (0.52 - silkSample.b) * 0.24;`,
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

export function mountTextile() {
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
    return () => {};
  }
  document.body.prepend(surface);
  surface.append(renderer.domElement);
  renderer.setClearColor(0x1b1b1b, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  const weave = makeSilkWeave(renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(35, 1, 0.1, 65);
  const optics = makeCinemaOptics();
  const key = new THREE.DirectionalLight(0xfffaf4, 2.8);
  key.position.set(-4.4, 5.1, 3.35);
  key.target.position.set(1.8, 1.6, 0);
  const rim = new THREE.DirectionalLight(0xffffff, 2.4);
  rim.position.set(4, 3, -4);
  const bounce = new THREE.HemisphereLight(0xeeeeee, 0x252525, 1.05);
  scene.add(key, key.target, rim, bounce, makeHoist());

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
  const target = new THREE.Vector3(),
    angles = new THREE.Vector3(),
    glint = new THREE.Vector3();
  const impact = new THREE.Vector2(.52, .40);
  const pose: number[] = [];
  const stitchMaterials = new Map<number, THREE.MeshStandardMaterial>();
  let brocade: THREE.MeshStandardMaterial | undefined;
  let film: HTMLElement | null = null,
    grab: HTMLButtonElement | null = null;
  let crest: ReturnType<typeof mountCrestInspection>;
  let routeInputs = new AbortController();
  let ready = false,
    disposed = false,
    frame = 0,
    last = 0,
    progress = 0,
    reading = 0;
  let look = 0,
    pointer = 0,
    width = 1,
    height = 1,
    quality = 1,
    slow = 0;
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
  let ignoreClick = false;
  let touchedTeamLabel = false;
  let modelLoaded = false;
  let openingRendered = false;
  let crestVisible = false;
  function activate() {
    const visible = ready && !!film;
    if (!visible && film?.dataset.crest) crest?.close();
    surface.toggleAttribute('data-ready', visible);
    document.body.classList.toggle('has-silk', visible);
  }
  function requestDraw() {
    if (!frame && !disposed && !document.hidden && ready && film)
      frame = requestAnimationFrame(draw);
  }
  function scroll() {
    const next = filmProgress();
    progress = next;
    reading = readingIndex(next);
    if (film?.dataset.crest && (reading !== 0 || (next > .067 && next < 1.21))) crest?.close();
    if (reading !== 0 || (next > .17 && next < 1.21)) {
      film?.removeAttribute('data-crest-hover');
      film?.removeAttribute('data-cloth-hover');
    }
    if (grab) {
      const label =
        reading === 2
          ? 'Open the team sheet'
          : reading === 3
            ? 'Return to the flag'
            : '';
      if (label) {
        grab.setAttribute('aria-label', label);
        grab.removeAttribute('aria-hidden');
        grab.tabIndex = 0;
      } else {
        grab.removeAttribute('aria-label');
        grab.setAttribute('aria-hidden', 'true');
        grab.tabIndex = -1;
      }
    }
    requestDraw();
  }
  function resize() {
    width = Math.max(1, surface.clientWidth);
    height = Math.max(1, surface.clientHeight);
    renderer.setPixelRatio(
      Math.max(
        1,
        Math.min(devicePixelRatio, width < 730 ? 1.75 : 1.6) * quality,
      ),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    scroll();
  }
  let lightTime = 0;
  function draw(now: number) {
    frame = 0;
    if (disposed || document.hidden || !ready || !film) return;
    const elapsed = last ? now - last : 16,
      dt = Math.min(elapsed / 1000, 0.05);
    last = now;
    const quiet = reduce.matches;
    if (!quiet) {
      simulation.advance(dt);
      lightTime += dt;
      rim.intensity = 2.4 + 0.22 * Math.sin(lightTime * 0.7);
    }
    look = lerp(look, quiet ? 0 : pointer, quiet ? 1 : 1 - Math.exp(-dt * 10));
    const cameraTime = quiet ? stops[reading].at : progress;
    cameraPose(cameraTime, pose);
    let [u, v, yaw, pitch, dist, fx, fy] = pose;
    flagSurface(u, v, target);
    const portrait = width < 730 && height > width * 0.86;
    if (portrait) {
      const wideShot =
        1 - smooth(0.02, 0.26, cameraTime) + smooth(0.825, 1, cameraTime);
      dist *= Math.max(1, 0.48 / camera.aspect) * (1.35 + 0.67 * wideShot);
      fx = 0.51;
      fy = 0.3 + 0.075 * (1 - wideShot);
    } else if (camera.aspect < 1.55) {
      dist *= 1.55 / camera.aspect;
      fx = Math.min(0.77, fx + 0.04);
    }
    const opening = Math.max(1 - smooth(.015, .25, cameraTime), smooth(1.08, 1.24, cameraTime));
    const openingY = portrait ? .53 : height <= 540 ? .65 : .625;
    dist = lerp(dist, Math.max(height <= 540 ? 10.75 : 9.55, 7.75 / camera.aspect), opening);
    fx = lerp(fx, .532, opening);
    fy = lerp(fy, openingY, opening);
    const a = ((yaw + look * 1.7) * Math.PI) / 180,
      b = (pitch * Math.PI) / 180;
    angles.set(
      Math.sin(a) * Math.cos(b),
      Math.sin(b),
      Math.cos(a) * Math.cos(b),
    );
    camera.position.copy(target).addScaledVector(angles, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    camera.fov = 36;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = 1 - 2 * fx;
    camera.projectionMatrix.elements[9] = 2 * fy - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    for (const [index, material] of stitchMaterials) {
      const closeness = 1 - smooth(0, 0.085, Math.abs(progress - hemMarks[index]));
      material.emissiveIntensity = quiet ? 0 : closeness * 0.36;
    }
    if (brocade) {
      const glow = film.hasAttribute('data-crest-hover') ? .16 : 0;
      brocade.emissiveIntensity = quiet ? glow : THREE.MathUtils.damp(brocade.emissiveIntensity, glow, 14, dt);
    }
    if (reading === 0 && film.dataset.crest !== 'open') {
      simulation.surfacePoint(.78, .743, glint).add(hoistPivot).project(camera);
      film.style.setProperty('--crest-x', Math.round((glint.x + 1) * width / 2) + 'px');
      film.style.setProperty('--crest-y', Math.round((1 - glint.y) * height / 2) + 'px');
    }
    renderer.autoClear = false;
    renderer.clear();
    const showingCrest = film.dataset.crest === 'open';
    if (showingCrest !== crestVisible && !quiet) optics.strike(impact.x, impact.y);
    crestVisible = showingCrest;
    optics.draw(renderer, lightTime, width / height, reading === 0 ? 1 : .52, false);
    if (!crest?.draw(width, height, now, dt, quiet)) renderer.render(scene, camera);
    optics.draw(renderer, lightTime, width / height, 1, true);
    renderer.autoClear = true;
    if (!openingRendered) {
      openingRendered = true;
      film.dispatchEvent(new Event('flag:ready'));
    }
    if (elapsed > 30 && elapsed < 160) slow++;
    else slow = Math.max(0, slow - 1);
    if (slow > 26 && quality > 0.78 && devicePixelRatio > 1) {
      quality = Math.max(0.78, quality - 0.11);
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
    film = document.querySelector('.film');
    grab = document.querySelector('.grab');
    crest = film ? mountCrestInspection(film, renderer, requestDraw, releaseResources) : undefined;
    drag = null;
    pointer = 0;
    ignoreClick = false;
    touchedTeamLabel = false;
    simulation.reset();
    function atOpening() {
      return reading === 0 && (progress <= .17 || progress >= 1.21);
    }
    function isSceneTarget(target: EventTarget | null) {
      return (
        target instanceof Element &&
        (target === grab ||
          !target.closest('a, button, [role="dialog"], .member-sheet'))
      );
    }
    const targetPoint = new THREE.Vector3();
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
          !isSceneTarget(e.target)
        )
          return;
        ignoreClick = false;
        touchedTeamLabel = false;
        setRay(e.clientX, e.clientY);
        const hit = ray.intersectObject(simulation.collider, false)[0];
        if (!hit?.uv && e.target !== grab) return;
        if (hit?.uv && reading === 2) {
          const { x: u, y: v } = hit.uv;
          touchedTeamLabel = u > 0.62 && u < 0.89 && v > 0.19 && v < 0.38;
        }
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
        if (ready && film && !drag && e.pointerType === 'mouse' && atOpening() && film.dataset.crest !== 'open') {
          setRay(e.clientX, e.clientY);
          const hit = isSceneTarget(e.target) && ray.intersectObject(simulation.collider, false)[0];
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
    // Quick vertical swipes stay native. Holding the cloth before dragging
    // gives touch users a way to pull up or down without scrolling the page.
    document.addEventListener(
      'touchmove',
      (e) => {
        if (!drag?.grip || e.touches.length !== 1 || !e.cancelable) return;
        if (!drag.moved && e.timeStamp - drag.started > 180) drag.held = true;
        if (drag.held) e.preventDefault();
      },
      { ...options, passive: false },
    );
    function cancelGrab() {
      simulation.release();
      drag = null;
      requestDraw();
    }
    function release(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      ignoreClick = e.type === 'pointercancel' || drag.moved;
      if (!ignoreClick && drag.wizard && atOpening() && isSceneTarget(e.target)) {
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
    document.documentElement.addEventListener('pointerleave', () => {
      film?.removeAttribute('data-crest-hover');
      film?.removeAttribute('data-cloth-hover');
      requestDraw();
    }, options);
    document.addEventListener(
      'click',
      (e) => {
        if (!film || !isSceneTarget(e.target)) return;
        if (ignoreClick) {
          ignoreClick = false;
          return;
        }
        const keyboard = e.detail === 0 && e.target === grab;
        if (!keyboard && e.detail === 0) return;
        const openTeam = reading === 2 && (keyboard || touchedTeamLabel);
        touchedTeamLabel = false;
        if (openTeam) {
          film.querySelector<HTMLAnchorElement>('#team .action')?.click();
        } else if (keyboard && reading === 3) {
          film.querySelector<HTMLAnchorElement>('.return-top')?.click();
        }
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
        const mark = obj.name.match(/^Mark_([1-5])$/);
        if (mark && obj.material instanceof THREE.MeshStandardMaterial) {
          obj.material.emissive.setHex(0xf5deb9);
          stitchMaterials.set(Number(mark[1]) - 1, obj.material);
        }
        if (woven && yarnMaterials.has(obj.material)) {
          // A shared GLB material needs separate shaders on the woven crest
          // and on the raised trim, since only one has cloth UVs.
          const source = obj.material as THREE.MeshStandardMaterial;
          if (!wovenVariants.has(source))
            wovenVariants.set(source, source.clone());
          obj.material = wovenVariants.get(source)!;
        }
        if (!configured.has(obj.material)) {
          shadeSilk(obj.material, woven, simulation, weave);
          if (woven && obj.material.name === 'Copper brocade') {
            brocade = obj.material;
            obj.material.emissive.setHex(0xffaf77);
            obj.material.emissiveIntensity = 0;
          }
          configured.add(obj.material);
        }
      });
      if (!hasBinding) {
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
      activate();
    },
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse' && !drag) {
        pointer = (e.clientX / width) * 2 - 1;
        if (!reduce.matches) optics.point(e.clientX / width, 1 - e.clientY / height);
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
        drag = null;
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
  const observer = new ResizeObserver(resize);
  observer.observe(surface);
  bind();
  return () => {
    disposed = true;
    routeInputs.abort();
    owner.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    ready = false;
    activate();
    cloth.remove(simulation.collider);
    simulation.dispose();
    weave.dispose();
    optics.dispose();
    crest?.dispose();
    releaseResources(scene);
    renderer.dispose();
    surface.remove();
  };
}
