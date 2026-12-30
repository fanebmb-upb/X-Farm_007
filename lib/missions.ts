import type { NavigationId, SimulationState } from "./mock-data.ts";
import { getPlantHealth, INITIAL_TIME } from "./simulation.ts";

export type Mission = { id: string; title: string; hint: string; section: NavigationId; done: boolean };

/** Starter goals worked out from the farm itself, so progress never needs separate storage. */
export function getMissions(state: SimulationState): Mission[] {
  const healthy = state.plants.length > 0 && state.plants.every((plant) => getPlantHealth(plant, state.readings) === "Healthy");
  return [
    { id: "clock", title: "Start time in the greenhouse", hint: "Press Start time and see how the soil dries out", section: "dashboard", done: Date.parse(state.currentTime) > Date.parse(INITIAL_TIME) },
    { id: "water", title: "Water the plants", hint: "Press Water now to bring the soil back to the right moisture", section: "dashboard", done: state.automation.resources.waterLiters > 0 },
    { id: "plant", title: "Grow a fourth plant", hint: "Pick one from the plant library", section: "library", done: state.plants.length > 3 },
    { id: "rule", title: "Set your own rule", hint: "Change a limit and save it", section: "automation", done: state.events.some((event) => event.event === "Automation rules updated") },
    { id: "healthy", title: "Keep every plant healthy", hint: "Follow the advice at the top of the page", section: "care", done: healthy },
  ];
}
