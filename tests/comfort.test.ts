import assert from "node:assert/strict";
import test from "node:test";
import { getComfort, getNextStep } from "../lib/comfort.ts";
import { greenhouseLayers, GREENHOUSE_HOURS } from "../lib/greenhouse-view.ts";
import { createInitialSimulationState, getAlerts, irrigateSimulation } from "../lib/simulation.ts";

test("the new farm asks for water, and watering answers it", () => {
  const start = createInitialSimulationState();
  assert.equal(getNextStep(getAlerts(start)), "water");
  assert.equal(getComfort(start).find((entry) => entry.metric === "soil-moisture")?.level, "low");
  const watered = irrigateSimulation(start);
  assert.equal(getNextStep(getAlerts(watered)), "none");
  assert.equal(getComfort(watered).find((entry) => entry.metric === "soil-moisture")?.level, "good");
});

test("darkness at night is not reported as a problem", () => {
  assert.equal(getComfort(createInitialSimulationState("2026-10-30T00:00:00.000Z")).find((entry) => entry.metric === "light")?.level, "night");
});

test("a farm without plants still reports conditions and asks for nothing", () => {
  const empty = { ...createInitialSimulationState(), plants: [] };
  assert.equal(getComfort(empty).length, 4);
  assert.equal(getNextStep(getAlerts(empty)), "none");
});

test("the greenhouse picture always has one solid layer and only valid opacities", () => {
  for (let hour = 0; hour <= 24; hour += 0.25) {
    const layers = Object.values(greenhouseLayers(hour));
    assert.ok(layers.includes(1), `hour ${hour}`);
    assert.ok(layers.every((opacity) => opacity >= 0 && opacity <= 1), `hour ${hour}`);
  }
  assert.equal(greenhouseLayers(12).noon, 1);
  assert.equal(greenhouseLayers(23).night, 1);
  assert.deepEqual(GREENHOUSE_HOURS.length, 4);
});
