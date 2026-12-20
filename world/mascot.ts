import { OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { mage } from './mage';

export function mount(node: HTMLElement) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1.87, 1.87, 1.87, -1.87, 0.1, 12);
  camera.position.z = 6;
  const figure = mage();
  scene.add(figure.root);
  figure.root.position.y = -1.22;
  renderer.setSize(512, 512, false);
  let frame = 0,
    last = 0,
    time = 0,
    x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;
  let visible = false;
  const events = new AbortController();
  const { signal } = events;
  function request() {
    if (visible && !document.hidden && !frame)
      frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    const a = 1 - Math.exp(-dt * 8);
    x += (targetX - x) * a;
    y += (targetY - y) * a;
    figure.root.rotation.set(y, x, 0);
    figure.update(time, 0.6);
    renderer.render(scene, camera);
    if (!canvas.isConnected) node.append(canvas);
    if (Math.abs(x - targetX) + Math.abs(y - targetY) > 0.001) request();
  }
  function move(e: PointerEvent) {
    const rect = node.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.8;
    targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.42;
    request();
  }
  function reset() {
    targetX = targetY = 0;
    request();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) request();
  });
  observer.observe(node);
  node.addEventListener('pointermove', move, { signal });
  node.addEventListener('pointerdown', move, { signal });
  for (const name of ['pointerleave', 'pointercancel', 'pointerup'])
    node.addEventListener(name, reset, { signal });
  document.addEventListener('visibilitychange', request, { signal });
  canvas.addEventListener('webglcontextlost', () => canvas.remove(), {
    signal,
  });
  canvas.addEventListener('webglcontextrestored', request, { signal });
  return () => {
    observer.disconnect();
    events.abort();
    cancelAnimationFrame(frame);
    figure.dispose();
    renderer.dispose();
    canvas.remove();
  };
}
