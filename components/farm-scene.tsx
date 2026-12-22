"use client";

import { useEffect, useRef, useState } from "react";
import type { FarmWorld } from "@/lib/scene/world";

/**
 * Canvas for the 3D greenhouse. The 3D code loads after the page, so text and controls
 * work first; without WebGL the backdrop stays and nothing else depends on it.
 */
export function FarmScene({ className = "", onWorld }: { className?: string; onWorld: (world: FarmWorld | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let world: FarmWorld | null = null;
    let gone = false;
    void import("@/lib/scene/world").then(({ FarmWorld: World }) => {
      if (gone || !canvas.current) return;
      world = new World(canvas.current);
      onWorld(world);
      setStatus("ready");
    }).catch(() => { if (!gone) setStatus("failed"); });
    return () => {
      gone = true;
      onWorld(null);
      world?.dispose();
    };
  }, [onWorld]);

  return <canvas ref={canvas} className={`farm-scene farm-scene-${status} ${className}`} aria-hidden="true" />;
}
