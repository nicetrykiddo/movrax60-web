import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mountCrestInspection } from './crest-inspection';
import { makeCrestDissolve } from './crest-dissolve';
import { FlagGrip } from './flag-grip';
import { chapter, position, stops } from './flag-track';
import type { Conditions } from './world/weather';
import { hall } from './world/hall';
import { gust } from './world/wind';
import { towers } from './world/keep';
const { clamp, damp } = THREE.MathUtils;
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

export function mountTextile(viewport: HTMLElement) {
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
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(30, 1, 0.06, 60);
  const dissolve = makeCrestDissolve(renderer);
  let world: ReturnType<typeof hall>;
  let simulation: ReturnType<typeof hall>['simulation'];
  const handLight = new THREE.Vector3(0.5, 0.5, 0);
  const handTarget = new THREE.Vector2(0.5, 0.5);
  const impact = new THREE.Vector2(0.52, 0.4);
  const ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2();
  function releaseResources(root: THREE.Object3D) {
    const materials = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(
          (mat) => materials.add(mat),
        );
      }
    });
    const textures = new Set<THREE.Texture>();
    materials.forEach((mat) => {
      for (const item of Object.values(mat))
        if (item instanceof THREE.Texture) textures.add(item);
      mat.dispose();
    });
    textures.forEach((t) => t.dispose());
  }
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
  let progressView = 0;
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
  let paused = false;
  let crestMix = 0;
  function cancelGrab() {
    simulation?.release();
    drag = null;
    film?.removeAttribute('data-cloth-pressed');
    requestDraw();
  }
  function activate() {
    const visible = ready && !!film;
    if (!visible && drag) cancelGrab();
    if (!visible && film?.dataset.crest) crest?.close();
    surface.toggleAttribute('data-ready', visible && openingRendered);
    film?.toggleAttribute('data-loom', visible);
    document.body.classList.toggle('has-silk', visible);
  }
  function requestDraw() {
    clearTimeout(idle);
    if (!frame && !disposed && !document.hidden && ready && film && inView)
      frame = requestAnimationFrame(draw);
  }
  function scroll() {
    if (!film) return;
    const next = position();
    if (film.classList.contains('home')) {
      const top = -film.getBoundingClientRect().top;
      for (const item of film.querySelectorAll<HTMLElement>('.chapter')) {
        const start = item.offsetTop;
        const end = start + Math.max(0, item.offsetHeight - innerHeight);
        const offset = top - clamp(top, start, end);
        const fraction = Math.abs(offset) / innerHeight;
        const opacity = 1 - smooth(0.14, 0.46, fraction);
        item.style.setProperty('--show', String(opacity));
        item.style.setProperty(
          '--pin',
          Math.abs(offset) < innerHeight ? offset * 0.94 + 'px' : '0px',
        );
        item.toggleAttribute('data-away', opacity < 0.15);
      }
    }
    if (progress !== next)
      document.dispatchEvent(new CustomEvent('flight:move', { detail: next }));
    progress = next;
    reading = chapter(next);
    film.dataset.scene = stops[reading].id;
    film.style.setProperty('--journey', String(next / (stops.length - 1)));
    if (next > 0.055) crestMix = 0;
    if (next > 0.31 && drag) cancelGrab();
    if (film?.dataset.crest && next > 0.035) crest?.close();
    if (!atFlag()) {
      hoveringSilk = false;

      film?.removeAttribute('data-crest-hover');
      film?.removeAttribute('data-cloth-hover');
    }
    requestDraw();
  }
  function atFlag() {
    return (
      !!film?.classList.contains('home') &&
      Math.max(progress, progressView) < 0.31
    );
  }
  function resize() {
    width = Math.max(1, surface.clientWidth);
    height = Math.max(1, surface.clientHeight);
    renderer.setPixelRatio(
      Math.max(
        0.46,
        Math.min(devicePixelRatio, 2, Math.sqrt(3350000 / (width * height))) *
          quality,
      ),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    scroll();
  }
  let intro = 0;
  let steer = 0;
  let helm:
    | { id: number; start: number; y: number; target: number }
    | undefined;
  let lightTime = 0;
  let idle = 0;
  function draw(now: number) {
    frame = 0;
    if (disposed || document.hidden || !ready || !film || !inView) return;
    const elapsed = last ? now - last : 16,
      dt = Math.min(elapsed / 1000, 0.05);
    last = now;
    const quiet = reduce.matches;
    const still = quiet || paused;
    progressView = still
      ? progress
      : damp(progressView, progress, 12, elapsed / 1000);
    if (Math.abs(progressView - progress) < 0.0004) progressView = progress;
    const cameraTime = quiet ? reading : progressView;
    const showing = film.dataset.crest === 'open';
    if (!still) {
      simulation.advance(dt, gust(lightTime));
      lightTime += Math.min(0.14, elapsed / 1000);
    }
    look = damp(look, still ? 0 : pointer, 7, dt);
    tilt = damp(tilt, still ? 0 : vertical, 7, dt);
    if (Math.abs(look - pointer) < 0.0005) look = pointer;
    if (Math.abs(tilt - vertical) < 0.0005) tilt = vertical;
    const strength =
      still || showing || !atFlag() ? 0 : drag ? 1 : hoveringSilk ? 0.48 : 0;
    handLight.set(
      handTarget.x,
      handTarget.y,
      still ? 0 : damp(handLight.z, strength, 15, dt),
    );
    steer = still ? 0 : damp(steer, helm?.target ?? 0, 6, dt);
    if (still || progress > 0.005) intro = 1;
    else if (!drag) intro = Math.min(1, intro + elapsed / 3000);
    const changing = world.climate.advance(elapsed / 1000, still);
    world.update(
      cameraTime,
      lightTime,
      look,
      -tilt,
      handLight,
      height <= 530,
      width / height <= 1.05,
      1 - (1 - intro) ** 3,
      steer,
    );
    renderer.autoClear = false;
    renderer.clear();
    crestMix = still
      ? Number(showing)
      : clamp(
          crestMix + (showing ? 1.45 : -2.2) * Math.min(elapsed / 1000, 0.2),
          0,
          1,
        );
    if (dissolve && crest && crestMix > 0 && crestMix < 1) {
      dissolve.draw(
        crestMix,
        impact,
        () => renderer.render(scene, camera),
        () => {
          crest?.draw(width, height, now, dt, still, true);
        },
      );
    } else if (!crest?.draw(width, height, now, dt, still))
      renderer.render(scene, camera);
    renderer.autoClear = true;
    if (!openingRendered) {
      openingRendered = true;
      activate();
      film.dispatchEvent(new Event('flag:ready'));
    }
    if (!still && elapsed > 36 && elapsed < 4000)
      slow += elapsed > 120 ? 10 : 1;
    else slow = Math.max(0, slow - 1);
    if (slow >= 20 && quality > 0.53) {
      quality = Math.max(0.53, quality - (elapsed > 100 ? 0.27 : 0.125));
      slow = 0;
      resize();
    }
    if (!still) {
      if (
        quality <= 0.54 &&
        !changing &&
        !drag &&
        !helm &&
        Math.abs(steer) < 0.01 &&
        !showing &&
        progressView === progress &&
        intro === 1
      ) {
        idle = window.setTimeout(requestDraw, 120);
      } else requestDraw();
    } else last = 0;
  }
  function setRay(x: number, y: number) {
    ndc.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    ray.setFromCamera(ndc, camera);
    world.localRay(ray.ray);
  }
  function bind() {
    routeInputs.abort();
    crest?.dispose();
    routeInputs = new AbortController();
    const options = { signal: routeInputs.signal };
    film = document.querySelector('main');
    visibility.disconnect();
    visibility.observe(
      film?.querySelector('.roster-heading, .screening') ?? viewport,
    );
    grab = document.querySelector('.grab');
    paused = !!document.querySelector('.wind[aria-pressed=true]');
    crestMix = 0;

    crest = film
      ? mountCrestInspection(film, renderer, requestDraw, releaseResources)
      : undefined;
    drag = null;
    hoveringSilk = false;
    handLight.z = 0;
    pointer = 0;
    simulation?.reset();
    film?.querySelectorAll('.player-row').forEach((row, index) => {
      for (const event of ['pointerenter', 'focusin', 'pointerdown'])
        row.addEventListener(
          event,
          () => {
            world?.highlight(index);
            requestDraw();
          },
          options,
        );
      for (const event of ['pointerleave', 'focusout', 'pointercancel'])
        row.addEventListener(
          event,
          () => {
            world?.highlight(-1);
            requestDraw();
          },
          options,
        );
    });
    function atOpening() {
      return reading === 0 && progress < 0.03;
    }
    function isSceneTarget(target: EventTarget | null) {
      return (
        target instanceof Element &&
        film?.contains(target) &&
        (target === grab ||
          !target.closest(
            'a,button,input,select,label,table,[role="dialog"],.caption',
          ))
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
          !atFlag() ||
          !isSceneTarget(e.target)
        )
          return;
        setRay(e.clientX, e.clientY);
        const hit = ray.intersectObject(simulation.collider, false)[0];
        if (!hit?.uv) return;
        handTarget.copy(hit.uv);
        film.toggleAttribute('data-cloth-pressed', !reduce.matches);
        let grip = null;
        if (hit?.uv && !reduce.matches && !paused) {
          const origin = simulation.grab(hit.uv.x, hit.uv.y);
          const view = world.localDirection(
            camera.getWorldDirection(new THREE.Vector3()),
          );
          const up = new THREE.Vector3().setFromMatrixColumn(
            camera.matrixWorld,
            1,
          );
          const anchor = simulation.surfacePoint(
            0,
            hit.uv.y,
            new THREE.Vector3(),
          );
          grip = new FlagGrip(
            origin,
            hit.point,
            anchor,
            view,
            world.localDirection(up),
          );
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
          atFlag() &&
          film.dataset.crest !== 'open'
        ) {
          setRay(e.clientX, e.clientY);
          const hit =
            isSceneTarget(e.target) &&
            ray.intersectObject(simulation.collider, false)[0];
          hoveringSilk = !!(hit && hit.uv);
          if (hit && hit.uv) handTarget.copy(hit.uv);
          film.toggleAttribute('data-cloth-hover', !!hit);
          film.toggleAttribute(
            'data-crest-hover',
            atOpening() && !!hit && isWizard(hit.uv),
          );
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
        if (
          drag.held &&
          Math.abs(e.touches[0].clientX - drag.x) >
            Math.abs(e.touches[0].clientY - drag.y)
        )
          e.preventDefault();
      },
      { ...options, passive: false },
    );
    function release(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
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
    progressView = progress;
  }
  const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const maps = new THREE.TextureLoader();
  async function landscape() {
    const [data, map] = await Promise.allSettled([
      fetch('/keep/ridge.bin').then((r) => r.arrayBuffer()),
      maps.loadAsync('/keep/strata.webp'),
    ]);
    if (map.status === 'rejected') return;
    if (
      disposed ||
      !world ||
      data.status === 'rejected' ||
      data.value.byteLength !== 513 * 257 * 2
    ) {
      map.value.dispose();
      return;
    }
    world.landscape(data.value, map.value);
    surface.dataset.range = '';
    requestDraw();
  }
  async function load() {
    const [cloth, light, relief] = await Promise.allSettled([
      models.loadAsync('/models/silk.glb'),
      maps.loadAsync('/silk/light.webp'),
      maps.loadAsync('/silk/normal.webp'),
    ]);
    if (
      disposed ||
      cloth.status === 'rejected' ||
      light.status === 'rejected' ||
      relief.status === 'rejected'
    ) {
      if (cloth.status === 'fulfilled') releaseResources(cloth.value.scene);
      if (light.status === 'fulfilled') light.value.dispose();
      if (relief.status === 'fulfilled') relief.value.dispose();
      if (!disposed) viewport.dataset.failed = '';
      return;
    }
    const flag = cloth.value.scene.getObjectByName('Flag') as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.Material
    >;
    world = hall(scene, camera, flag, light.value, relief.value);
    const settings = document.querySelector<HTMLElement>('.conditions');
    if (settings)
      world.climate.set({
        hour: settings.dataset.hour as Conditions['hour'],
        sky: settings.dataset.sky as Conditions['sky'],
      });
    simulation = world.simulation;
    void landscape();
    modelLoaded = true;
    ready = true;
    activate();
    resize();
    progressView = progress;
    const [model, stone, normal, rough, detail] = await Promise.allSettled([
      models.loadAsync('/models/arcade.glb'),
      maps.loadAsync('/keep/stone.webp'),
      maps.loadAsync('/keep/relief.webp'),
      maps.loadAsync('/keep/rough.webp'),
      maps.loadAsync('/keep/slate.webp'),
    ]);
    if (
      disposed ||
      model.status === 'rejected' ||
      stone.status === 'rejected' ||
      normal.status === 'rejected' ||
      rough.status === 'rejected' ||
      detail.status === 'rejected'
    ) {
      if (model.status === 'fulfilled') releaseResources(model.value.scene);
      for (const map of [stone, normal, rough, detail])
        if (map.status === 'fulfilled') map.value.dispose();
      return;
    }
    world.install(
      model.value.scene,
      stone.value,
      normal.value,
      rough.value,
      detail.value,
    );
    surface.dataset.arcade = '';
    requestDraw();
    const [tower, slate] = await Promise.allSettled([
      models.loadAsync('/models/tower.glb'),
      maps.loadAsync('/keep/tower.webp'),
    ]);
    if (
      disposed ||
      tower.status === 'rejected' ||
      slate.status === 'rejected'
    ) {
      if (tower.status === 'fulfilled') releaseResources(tower.value.scene);
      if (slate.status === 'fulfilled') slate.value.dispose();
      return;
    }
    towers(scene, tower.value.scene, slate.value);
    surface.dataset.towers = '';
    requestDraw();
  }
  load().catch(() => {
    if (!disposed && !ready) viewport.dataset.failed = '';
  });
  document.addEventListener(
    'flag:pause',
    (e) => {
      paused = (e as CustomEvent<boolean>).detail;
      if (paused && drag) cancelGrab();
      requestDraw();
    },
    { signal },
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      if (inView && e.pointerType === 'mouse' && !drag) {
        pointer = (e.clientX / width) * 2 - 1;
        vertical = (e.clientY / height) * 2 - 1;
        ndc.set(pointer, -vertical);
        if (!paused && !reduce.matches) requestDraw();
      }
    },
    { signal },
  );
  document.addEventListener(
    'sky:weather',
    (e) => {
      world?.climate.set((e as CustomEvent<Conditions>).detail);
      requestDraw();
    },
    { signal },
  );
  const splashPoint = new THREE.Vector2();

  function trail(e: PointerEvent) {
    if (
      !ready ||
      !inView ||
      paused ||
      reduce.matches ||
      drag ||
      film?.dataset.crest ||
      !film?.contains(e.target as Node)
    )
      return;
    if (
      e.type === 'pointerdown' &&
      e.isPrimary &&
      e.button === 0 &&
      e.target instanceof Element &&
      !e.target.closest(
        'a,button,.caption,input,select,.profile,.member-slide,table',
      )
    ) {
      helm = { id: e.pointerId, start: e.clientX, y: e.clientY, target: 0 };
    }
    if (helm?.id === e.pointerId && e.type === 'pointermove') {
      const dx = e.clientX - helm.start;
      const dy = e.clientY - helm.y;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) helm = undefined;
      else {
        helm.target = clamp(dx / (width * 0.22), -1, 1);
        requestDraw();
      }
    }
    if (e.type !== 'pointerdown') return;
    splashPoint.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2);
    world.pulse(splashPoint.x, splashPoint.y);
    requestDraw();
  }
  for (const name of ['pointerup', 'pointercancel', 'blur']) {
    window.addEventListener(
      name,
      () => {
        helm = undefined;
      },
      { signal },
    );
  }
  window.addEventListener('pointerdown', trail, { signal, passive: true });
  window.addEventListener('pointermove', trail, { signal, passive: true });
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

        simulation?.reset();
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
    { rootMargin: '-82px 0px 0px' },
  );
  const observer = new ResizeObserver(resize);
  observer.observe(surface);
  bind();
  return () => {
    disposed = true;
    clearTimeout(idle);
    routeInputs.abort();
    owner.abort();
    observer.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(frame);
    ready = false;
    activate();
    world?.dispose();
    dissolve?.dispose();
    crest?.dispose();
    releaseResources(scene);
    renderer.dispose();
    surface.remove();
  };
}
