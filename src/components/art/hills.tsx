'use client';
// The landscape is computed, not an image: flowing ridges at one cell per 5 or 6 pixels, dithered to a few purples.
import { useSelector } from '@tanstack/react-store';
import { useEffect, useRef } from 'react';
import { prefs } from '@/lib/stores';

const RAMP = [[27, 22, 30], [38, 28, 48], [56, 38, 78], [80, 54, 116], [110, 76, 160], [142, 104, 204], [180, 146, 240], [212, 190, 255], [246, 230, 214]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + 0.5) / 16);
type Ridge = { base: number; side: number; amp: number; freq: number; speed: number; tone: number; seed: number };
const VALLEY: Ridge[] = [
  { base: 0.66, side: 0.52, amp: 0.05, freq: 5, speed: 0.05, tone: 0.3, seed: 1.3 },
  { base: 0.74, side: 0.5, amp: 0.045, freq: 7, speed: -0.06, tone: 0.62, seed: 4.1 },
  { base: 0.82, side: 0.36, amp: 0.05, freq: 6, speed: 0.08, tone: 0.85, seed: 2.2 },
  { base: 0.88, side: 0.2, amp: 0.045, freq: 8, speed: -0.09, tone: 0.72, seed: 6.4 },
];
const LOW: Ridge[] = VALLEY.map((r, i) => ({ ...r, base: 0.36 + i * 0.15, side: r.side * 0.55, amp: r.amp * 1.7 }));

export function Hills({ shape = 'valley', className }: { shape?: 'valley' | 'low'; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), motion = useSelector(prefs, s => s.motion);
  useEffect(() => {
    const canvas = ref.current!, ctx = canvas.getContext('2d')!, ridges = shape === 'valley' ? VALLEY : LOW;
    const calm = !motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, img: ImageData, raf = 0, last = 0, shown = true;
    const stars = Array.from({ length: 90 }, (_, i) => { const r = (n: number) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return x - Math.floor(x); }; return { x: r(1), y: r(2) * 0.72, big: r(3) > 0.88, lit: r(4), pace: 0.4 + r(5) }; });

    const draw = (t: number) => {
      if (!w || !h) return;
      const px = img.data; px.fill(0);
      const put = (x: number, y: number, c: number[], a = 255) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const k = (y * w + x) * 4; px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; px[k + 3] = a; };
      for (const s of stars) {
        const near = Math.abs(s.x - 0.5) < 0.22 && w > 110; if (near) continue;   // keep the wordmark clear
        const x = Math.floor(s.x * w), y = Math.floor(s.y * h), a = 90 + 150 * Math.abs(Math.sin(t * s.pace + s.lit * 9)), c = s.lit > 0.6 ? RAMP[8] : RAMP[6];
        put(x, y, c, a); if (s.big) { put(x - 1, y, c, a); put(x + 1, y, c, a); put(x, y - 1, c, a); put(x, y + 1, c, a); }
      }
      for (const r of ridges) for (let x = 0; x < w; x++) {
        const u = x / w, away = Math.abs(u - 0.5) * 2, wave = Math.sin(u * r.freq + r.seed + t * r.speed) + 0.5 * Math.sin(u * r.freq * 2.3 - r.seed * 2 + t * r.speed * 1.6);
        const top = (r.base - r.side * away ** 2.1 + r.amp * wave) * h, slope = Math.cos(u * r.freq + r.seed + t * r.speed);
        for (let y = Math.max(0, Math.floor(top)); y < h; y++) {
          const d = (y - top) / h, bands = Math.sin(d * 46 + u * 11 + r.seed * 3 + Math.sin(u * 9 + t * 0.12) * 1.4) * 0.5 + 0.5;
          let v = r.tone * (Math.exp(-d * 7) * 0.72 + bands * Math.exp(-d * 3.4) * 0.42) + 0.06;
          if (d < 0.012) v += 0.16 + 0.3 * Math.max(0, slope) * r.tone;   // a lit rim
          v *= 1 - Math.max(0, y / h - 0.86) * 3.2;
          const f = Math.max(0, Math.min(0.999, v)) * (RAMP.length - 1), i = Math.floor(f), c = RAMP[Math.min(RAMP.length - 1, f - i > BAYER[(y & 3) * 4 + (x & 3)] ? i + 1 : i)];
          put(x, y, c);
        }
      }
      ctx.putImageData(img, 0, 0);
    };
    const size = () => {
      const cell = canvas.clientWidth < 700 ? 4 : 6;
      w = canvas.width = Math.ceil(canvas.clientWidth / cell); h = canvas.height = Math.ceil(canvas.clientHeight / cell);
      if (w && h) { img = ctx.createImageData(w, h); draw(last / 1000); }
    };
    const frame = (now: number) => { if (now - last > 80) { last = now; draw(now / 1000); } raf = requestAnimationFrame(frame); };
    const run = () => { cancelAnimationFrame(raf); if (!calm && shown && !document.hidden) raf = requestAnimationFrame(frame); };
    const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { shown = e.isIntersecting; run(); });
    size(); ro.observe(canvas); io.observe(canvas); document.addEventListener('visibilitychange', run); run();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', run); };
  }, [shape, motion]);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none [image-rendering:pixelated] ${className ?? ''}`} />;
}
