import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function mountCrestInspection(
  film: HTMLElement,
  renderer: THREE.WebGLRenderer,
  invalidate: () => void,
  disposeModel: (object: THREE.Object3D) => void,
) {
  const frame = film.querySelector<HTMLElement>('.opening-stage');
  const handle = film.querySelector<HTMLElement>('.crest-turn');
  const toggle = film.querySelector<HTMLButtonElement>('.crest-toggle');
  const status = film.querySelector<HTMLElement>('.crest-status');
  if (!frame || !handle || !toggle || !status) return;

  const owner = new AbortController();
  const options = { signal: owner.signal };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { clamp, damp, euclideanModulo } = THREE.MathUtils;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 12);
  camera.position.z = 5;
  const pivot = new THREE.Group();
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const key = new THREE.DirectionalLight(0xffe1cb, 1.85);
  const edge = new THREE.DirectionalLight(0xff795d, 2.1);
  key.position.set(-3, 4, 5);
  edge.position.set(3, .4, -3);
  const bounce = new THREE.HemisphereLight(0xd1e2f5, 0x352b26, .65);
  scene.add(key, edge, bounce, pivot);

  let model: THREE.Object3D | undefined;
  let reflections: THREE.WebGLRenderTarget | undefined;
  let finish: THREE.Texture | undefined;
  let requested = false;
  let loading = false;
  let since = 0;
  let yaw = -.30;
  let pitch = -.17;
  let hoverYaw = 0;
  let hoverPitch = 0;
  let drift = 0;
  let drag: { id: number; x: number; y: number; at: number; travel: number } | undefined;
  let fit = 0;
  let lastRect: DOMRect | undefined;

  const open = () => {
    film.dataset.crest = 'open';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Return to the flag');
    status.textContent = 'Team crest revealed.';
    handle.hidden = false;
    if (document.activeElement === toggle) handle.focus({ preventScroll: true });
    yaw = -.30;
    pitch = -.17;
    hoverYaw = hoverPitch = drift = 0;
    pivot.rotation.set(pitch, yaw, -.08);
    since = performance.now();
    invalidate();
  };

  const close = (returnFocus = false) => {
    requested = false;
    if (drag && handle.hasPointerCapture(drag.id)) handle.releasePointerCapture(drag.id);
    drag = undefined;
    delete film.dataset.crest;
    handle.removeAttribute('data-dragging');
    handle.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Reveal the crest');
    status.textContent = '';
    if (returnFocus) toggle.focus({ preventScroll: true });
    invalidate();
  };

  const toggleCrest = async () => {
    if (requested) {
      close();
      return;
    }
    requested = true;
    if (model) {
      open();
      return;
    }
    film.dataset.crest = 'loading';
    status.textContent = 'Loading the crest…';
    if (loading) return;
    loading = true;
    try {
      const response = await fetch('/models/crest.glb', {
        signal: AbortSignal.any([owner.signal, AbortSignal.timeout(12_000)]),
      });
      if (!response.ok) throw new Error('Crest model unavailable');
      const bytes = await response.arrayBuffer();
      const { scene: object } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '/models/');
      if (owner.signal.aborted) {
        disposeModel(object);
        return;
      }
      // The Blender pin lies flat in XY, with its enamel facing +Z.
      object.rotation.x = Math.PI / 2;
      const bounds = new THREE.Box3().setFromObject(object);
      const size = bounds.getSize(new THREE.Vector3());
      const unit = 2 / Math.max(size.x, size.y);
      object.scale.setScalar(unit);
      object.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-unit);
      model = object;
      pivot.add(model);
      if (requested) open();
      // Paint the model with the direct lights before compiling the reflection capture.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (owner.signal.aborted) return;
        const generator = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        reflections = generator.fromScene(room, .035);
        scene.environment = reflections.texture;
        scene.environmentIntensity = .65;
        room.dispose();
        generator.dispose();
        invalidate();
      }));
      new THREE.TextureLoader().load('/scenes/crest-finish.webp', (texture) => {
        if (owner.signal.aborted) {
          texture.dispose();
          return;
        }
        finish = texture;
        texture.flipY = false;
        const materialSet = new Set<THREE.MeshStandardMaterial>();
        object.traverse((part) => {
          if (part instanceof THREE.Mesh && part.geometry.hasAttribute('uv') &&
              part.material instanceof THREE.MeshStandardMaterial && part.material.metalness > .45) {
            materialSet.add(part.material);
          }
        });
        for (const material of materialSet) {
          material.roughnessMap = texture;
          material.roughness = Math.min(.65, material.roughness + .13);
          material.needsUpdate = true;
        }
        invalidate();
      });
    } catch {
      if (!owner.signal.aborted && requested) {
        requested = false;
        delete film.dataset.crest;
        status.textContent = 'The crest couldn’t load.';
      }
    } finally {
      loading = false;
    }
  };
  toggle.addEventListener('click', toggleCrest, options);

  film.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && requested) {
      event.preventDefault();
      close(film.dataset.scene === 'identity');
    }
  }, options);
  handle.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    yaw += step[0] * .21;
    pitch = clamp(pitch + step[1] * .16, -.64, .64);
    drift = 0;
    invalidate();
  }, options);
  handle.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    handle.setAttribute('data-dragging', '');
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, travel: 0 };
    drift = 0;
  }, options);
  handle.addEventListener('pointermove', (event) => {
    if (drag?.id === event.pointerId) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      drag.travel += Math.hypot(dx, dy);
      if (drag.travel > 7) {
        const shift = dx * .009;
        yaw += shift;
        pitch = clamp(pitch + dy * .006, -.64, .64);
        drift = clamp(shift / Math.max(.013, (event.timeStamp - drag.at) / 1000), -3.4, 3.4);
      }
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.at = event.timeStamp;
    } else if (event.pointerType === 'mouse' && !reduced.matches) {
      const rect = frame.getBoundingClientRect();
      hoverYaw = ((event.clientX - rect.left) / rect.width - .5) * .28;
      hoverPitch = ((event.clientY - rect.top) / rect.height - .5) * .2;
    }
    invalidate();
  }, options);
  handle.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId || drag.travel > 7) return;
    point.set(event.clientX / renderer.domElement.clientWidth * 2 - 1, 1 - event.clientY / renderer.domElement.clientHeight * 2);
    ray.setFromCamera(point, camera);
    if (ray.intersectObject(pivot, true).length) close(true);
  }, options);
  handle.addEventListener('pointerleave', () => { hoverYaw = hoverPitch = 0; }, options);
  handle.addEventListener('lostpointercapture', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (event.timeStamp - drag.at > 90) drift = 0;
    drag = undefined;
    handle.removeAttribute('data-dragging');
  }, options);
  handle.addEventListener('pointercancel', () => { drift = 0; }, options);

  return {
    close,
    toggle: toggleCrest,
    draw(width: number, height: number, now: number, dt: number, quiet: boolean, departing = false) {
      if (!model || (!departing && film.dataset.crest !== 'open')) return false;
      const bounds = frame.getBoundingClientRect();
      if (bounds.width > 0) lastRect = bounds;
      const rect = lastRect;
      if (!rect) return false;
      const nextFit = Math.min(rect.width * .91, rect.height * .97);
      if (fit !== nextFit) {
        fit = nextFit;
        handle.style.setProperty('--crest-size', Math.ceil(fit) + 'px');
      }
      if (fit <= 0) return false;
      const unit = 1 / fit;
      camera.left = -width * unit;
      camera.right = width * unit;
      camera.top = height * unit;
      camera.bottom = -height * unit;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[12] = (2 * rect.left + rect.width) / width - 1;
      camera.projectionMatrix.elements[13] = 1 - (2 * rect.top + rect.height) / height;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const time = (now - since) * .001;
      if (!drag && !quiet) {
        yaw += drift * dt;
        drift = damp(drift, 0, 7, dt);
      }
      const idle = !quiet && !drag;
      const easedYaw = yaw + (idle ? hoverYaw + .07 * Math.sin(time * 1.25) : 0);
      const easedPitch = pitch + (idle ? hoverPitch + .035 * Math.sin(time * 1.55) : 0);
      const turn = euclideanModulo(easedYaw - pivot.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      pivot.rotation.y += quiet ? turn : damp(0, turn, drag ? 24 : 10, dt);
      pivot.rotation.x = quiet ? easedPitch : damp(pivot.rotation.x, easedPitch, drag ? 24 : 10, dt);
      pivot.scale.setScalar(quiet ? 1 : .76 + .24 * (1 - Math.exp(-time * 8)));
      renderer.render(scene, camera);
      return true;
    },
    dispose() {
      owner.abort();
      close();
      reflections?.dispose();
      finish?.dispose();
      disposeModel(pivot);
    },
  };
}
