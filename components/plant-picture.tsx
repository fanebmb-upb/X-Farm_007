import type { PlantSpeciesId } from "@/lib/mock-data";

/** Rendered potted plant at the growth stage that matches its progress. */
export function PlantPicture({ species, progress = 100, sizes, className = "" }: { species: PlantSpeciesId; progress?: number; sizes: string; className?: string }) {
  const name = species === "custom" ? "basil" : species;
  const stage = progress < 34 ? 1 : progress < 75 ? 2 : 3;
  const base = `/media/plants/${name}-${stage}`;
  return <picture className={`plant-picture ${className}`}><img src={`${base}-320.webp`} srcSet={`${base}-320.webp 320w, ${base}-1000.webp 1000w`} sizes={sizes} alt="" width={1000} height={1000} loading="lazy" decoding="async" /></picture>;
}
