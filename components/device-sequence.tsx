"use client";

import { useEffect, useRef, type RefObject } from "react";

export const DEVICE_FRAMES = 48;

/**
 * Plays a rendered turn of the device as the page scrolls. The frames load when the device is
 * about to appear; the two ends of the movement are swapped for sharper 4K-density stills.
 */
export function DeviceSequence({ id, position, near }: { id: string; position: RefObject<number>; near: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef<HTMLImageElement>(null);
  const last = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const target = canvas.current;
    const context = target?.getContext("2d");
    if (!near || !target || !context) return;
    const size = Math.min(window.innerWidth, window.innerHeight) * Math.min(2, window.devicePixelRatio || 1) > 760 ? 960 : 720;
    target.width = target.height = size;
    const frames: Array<HTMLImageElement | undefined> = Array.from({ length: DEVICE_FRAMES });
    let gone = false;
    let request = 0;
    let shown = position.current * (DEVICE_FRAMES - 1);
    let drawn = -1;

    // Every eighth frame first, so the movement works early and then fills in.
    const order = Array.from({ length: DEVICE_FRAMES }, (_, index) => index).sort((a, b) => (a % 8 ? 1 : 0) - (b % 8 ? 1 : 0) || a - b);
    const load = async () => {
      for (const index of order) {
        if (gone) return;
        const image = new Image();
        image.src = `/media/devices/${id}-${size}/${String(index).padStart(2, "0")}.webp`;
        try { await image.decode(); frames[index] = image; drawn = -1; } catch { /* A missing frame is skipped. */ }
      }
    };
    void Promise.all([load()]);

    const nearest = (index: number) => {
      for (let offset = 0; offset < DEVICE_FRAMES; offset += 1) {
        if (frames[index - offset]) return index - offset;
        if (frames[index + offset]) return index + offset;
      }
      return -1;
    };
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let before = performance.now();
    const tick = (now: number) => {
      const goal = position.current * (DEVICE_FRAMES - 1);
      const share = calm ? 1 : 1 - Math.exp(-(now - before) / 90);
      before = now;
      shown += (goal - shown) * share;
      if (Math.abs(goal - shown) < 0.04) shown = goal;
      const index = nearest(Math.round(shown));
      if (index >= 0 && index !== drawn) {
        const image = frames[index];
        if (image) { context.drawImage(image, 0, 0, size, size); drawn = index; }
      }
      if (first.current) first.current.style.opacity = shown < 0.3 ? "1" : "0";
      if (last.current) last.current.style.opacity = shown > DEVICE_FRAMES - 1.3 ? "1" : "0";
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => { gone = true; cancelAnimationFrame(request); };
  }, [id, near, position]);

  const still = (name: "a" | "b") => ({ src: `/media/devices/${id}-${name}-1080.webp`, srcSet: `/media/devices/${id}-${name}-1080.webp 1080w, /media/devices/${id}-${name}-2160.webp 2160w`, sizes: "min(100vw, 100vh)" });
  return <div className="device-view" aria-hidden="true">
    <canvas ref={canvas} />
    <picture><img ref={first} {...still("a")} alt="" loading="lazy" decoding="async" /></picture>
    <picture><img ref={last} {...still("b")} alt="" loading="lazy" decoding="async" style={{ opacity: 0 }} /></picture>
  </div>;
}
