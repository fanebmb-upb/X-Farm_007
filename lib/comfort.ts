import type { FarmAlert, Range, SensorReading, SimulationState } from "./mock-data.ts";

export type ComfortMetric = "soil-moisture" | "air-temperature" | "humidity" | "light";
export type ComfortLevel = "low" | "good" | "high" | "night";
export type Comfort = { metric: ComfortMetric; value: number; unit: string; range: Range; level: ComfortLevel };
export type NextStep = "water" | "cool" | "light" | "refill" | "review" | "none";

const metrics: ComfortMetric[] = ["soil-moisture", "air-temperature", "humidity", "light"];

/** The range that suits every plant at once, or the sensor's own range when their needs do not overlap. */
function sharedRange(state: SimulationState, metric: ComfortMetric, reading: SensorReading): Range {
  if (state.plants.length === 0) return reading.targetRange;
  const min = Math.max(...state.plants.map((plant) => plant.targetConditions[metric].min));
  const max = Math.min(...state.plants.map((plant) => plant.targetConditions[metric].max));
  return min <= max ? { min, max } : reading.targetRange;
}

/** Current conditions with a plain verdict for each, so the page can say "too dry" next to the number. */
export function getComfort(state: SimulationState): Comfort[] {
  const hour = new Date(state.currentTime).getUTCHours();
  return metrics.flatMap((metric) => {
    const reading = state.readings.find((entry) => entry.metric === metric);
    if (!reading) return [];
    const range = sharedRange(state, metric, reading);
    const level: ComfortLevel = metric === "light" && (hour < 7 || hour > 18) ? "night" : reading.value < range.min ? "low" : reading.value > range.max ? "high" : "good";
    return [{ metric, value: reading.value, unit: reading.unit, range, level }];
  });
}

/** The single most useful thing to do now. Early warnings (tone "info") do not ask for action. */
export function getNextStep(alerts: FarmAlert[]): NextStep {
  const urgent = alerts.filter((alert) => alert.tone !== "info");
  if (urgent.length === 0) return "none";
  const has = (metric: string, direction: string) => urgent.some(({ params }) => params?.metric === metric && params.direction === direction);
  if (has("soil-moisture", "low")) return "water";
  if (has("air-temperature", "high")) return "cool";
  if (has("light", "low")) return "light";
  if (urgent.some((alert) => alert.code === "reservoir-low")) return "refill";
  return "review";
}
