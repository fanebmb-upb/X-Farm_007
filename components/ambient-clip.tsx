"use client";

import { useEffect, useRef, useState } from "react";
import { clips, type ClipId } from "@/lib/clips";

/**
 * A short silent loop laid over the still picture it starts from. It is downloaded only when it is about to be seen,
 * stops when it leaves the screen, and never loads for people who asked for less motion or less data.
 */
export function AmbientClip({ id, when }: { id: ClipId; when?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [shown, setShown] = useState(false);
  const src = clips[id];

  useEffect(() => {
    const element = video.current;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!element || !src || saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches || (when && !window.matchMedia(when).matches)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!element.src) element.src = src;
        // A browser may refuse to start a video by itself (battery saver); the still picture stays in that case.
        element.play().catch(() => undefined);
      } else element.pause();
    }, { threshold: 0.15 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [src, when]);

  if (!src) return null;
  return <video ref={video} className="ambient" data-shown={shown} muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1} onPlaying={() => setShown(true)} />;
}
