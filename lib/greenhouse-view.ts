/** The rendered hours of the greenhouse, in the order they are stacked (later ones cover earlier ones). */
export const GREENHOUSE_HOURS = ["noon", "dawn", "dusk", "night"] as const;
export type GreenhouseHour = (typeof GREENHOUSE_HOURS)[number];

const keyframes: Array<[number, GreenhouseHour]> = [[0, "night"], [4.6, "night"], [6.2, "dawn"], [9.5, "noon"], [15, "noon"], [17.8, "dusk"], [20, "night"], [24, "night"]];

/** How visible each picture is at a given hour (0–24), blending between the two nearest ones. */
export function greenhouseLayers(hour: number): Record<GreenhouseHour, number> {
  const layers: Record<GreenhouseHour, number> = { noon: 0, dawn: 0, dusk: 0, night: 0 };
  const time = Math.min(24, Math.max(0, hour));
  const next = Math.max(1, keyframes.findIndex(([at]) => at >= time));
  const [fromHour, from] = keyframes[next - 1];
  const [toHour, to] = keyframes[next];
  const share = (time - fromHour) / (toHour - fromHour);
  if (from === to) return { ...layers, [from]: 1 };
  // The lower picture stays solid and the one above it fades, so the page never shows through.
  const toIsAbove = GREENHOUSE_HOURS.indexOf(to) > GREENHOUSE_HOURS.indexOf(from);
  layers[from] = toIsAbove ? 1 : 1 - share;
  layers[to] = toIsAbove ? share : 1;
  return layers;
}
