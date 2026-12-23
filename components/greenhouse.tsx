import type { CSSProperties } from "react";
import { GREENHOUSE_HOURS, greenhouseLayers } from "@/lib/greenhouse-view";

const picture = (name: string) => ({ src: `/media/greenhouse-${name}-1280.webp`, srcSet: `/media/greenhouse-${name}-1280.webp 1280w, /media/greenhouse-${name}-2560.webp 2560w` });

/** One greenhouse rendered at four hours, blended by time, with the grow lights as a separate layer of light. */
export function Greenhouse({ hour, lamps, sizes = "100vw", eager = false }: { hour: number; lamps: boolean; sizes?: string; eager?: boolean }) {
  const layers = greenhouseLayers(hour);
  const loading = eager ? "eager" : "lazy";
  return <div className="greenhouse" aria-hidden="true">
    {GREENHOUSE_HOURS.map((name) => <picture key={name} style={{ opacity: layers[name] } as CSSProperties}><img {...picture(name)} sizes={sizes} alt="" loading={loading} decoding="async" /></picture>)}
    <picture className="greenhouse-lamps" style={{ opacity: lamps ? 1 - layers.noon * (1 - Math.max(layers.dawn, layers.dusk, layers.night)) * 0.45 : 0 } as CSSProperties}><img {...picture("lamps")} sizes={sizes} alt="" loading={loading} decoding="async" /></picture>
  </div>;
}
