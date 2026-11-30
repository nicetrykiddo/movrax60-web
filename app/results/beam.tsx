'use client';

import { useEffect, useRef } from 'react';

export function Beam() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const room = canvas?.closest('.screening');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !room || !ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const portraitCrop = matchMedia('(max-width:730px)');
    const dust = Array.from({ length: 150 }, (_, i) => ({
      travel: Math.random(),
      height: Math.random() * 2 - 1,
      phase: Math.random() * 6.28,
      size: 0.65 + Math.random() * 1.25,
      speed: 0.024 + Math.random() * 0.039,
      near: i % 5 === 0,
      dx: 0,
      dy: 0,
    }));
    let width = 1,
      height = 1,
      frame = 0,
      last = 0,
      time = 0,
      visible = false;
    let pointerX = 0,
      pointerY = 0,
      activity = 0;
    function draw(now: number) {
      if (!ctx || !canvas) return;
      frame = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      time += dt;
      const mobile = portraitCrop.matches;
      // Coordinates are measured in the source photograph, before its cover crop.
      const plateWidth = Math.max(width, height * (mobile ? 1.5 : 16 / 9));
      const plateHeight = plateWidth / (mobile ? 1.5 : 16 / 9);
      const cropX = (width - plateWidth) * (mobile ? 0.4 : 0.5);
      const cropY = (height - plateHeight) / 2;
      const lensX = cropX + plateWidth * 0.486,
        lensY = cropY + plateHeight * 0.5;
      ctx.clearRect(0, 0, width, height);
      activity *= Math.exp(-dt * 1.8);
      const ease = 1 - Math.exp(-dt * 7);
      for (const p of dust) {
        p.travel = (p.travel + p.speed * dt) % 1;
        const distance = p.travel;
        const x = lensX - plateWidth * 0.5 * distance;
        const radius = plateHeight * (0.025 + 0.15 * distance);
        const y =
          lensY +
          plateHeight * 0.105 * distance +
          radius * (p.height + 0.08 * Math.sin(time * 0.8 + p.phase));
        const vx = x - pointerX,
          vy = y - pointerY;
        const influence = activity * Math.exp(-(vx * vx + vy * vy) / 6800);
        p.dx += (-vy * influence - p.dx) * ease;
        p.dy += (vx * influence - p.dy) * ease;
        const alpha =
          Math.sin(Math.PI * distance) ** 0.5 * (1 - Math.abs(p.height) * 0.63);
        ctx.beginPath();
        ctx.fillStyle =
          'rgba(249,252,244,' + alpha * (p.near ? 0.85 : 0.55) + ')';
        ctx.arc(
          x + p.dx,
          y + p.dy,
          p.size * (p.near ? 1.4 : 1),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      if (visible && !document.hidden && !reduced.matches)
        frame = requestAnimationFrame(draw);
    }
    function restart() {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function resize() {
      if (!canvas || !ctx) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(devicePixelRatio, 1.5);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      restart();
    }
    function disturb(event: Event) {
      if (!canvas || reduced.matches) return;
      const e = event as PointerEvent,
        rect = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) * width) / rect.width;
      pointerY = ((e.clientY - rect.top) * height) / rect.height;
      activity = e.type === 'pointerdown' ? 2.4 : 1.55;
    }
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      restart();
    });
    observer.observe(room);
    room.addEventListener('pointermove', disturb, { passive: true });
    room.addEventListener('pointerdown', disturb, { passive: true });
    reduced.addEventListener('change', restart);
    document.addEventListener('visibilitychange', restart);
    return () => {
      size.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      room.removeEventListener('pointermove', disturb);
      room.removeEventListener('pointerdown', disturb);
      reduced.removeEventListener('change', restart);
      document.removeEventListener('visibilitychange', restart);
    };
  }, []);
  return <canvas ref={ref} className="beam-dust" aria-hidden="true" />;
}
