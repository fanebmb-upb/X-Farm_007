import assert from "node:assert/strict";
import test from "node:test";
import { getMissions } from "../lib/missions.ts";
import { defaultAutomationRules } from "../lib/mock-data.ts";
import { advanceSimulation, createInitialSimulationState, irrigateSimulation, updateAutomationRules } from "../lib/simulation.ts";

const done = (state: Parameters<typeof getMissions>[0]) => getMissions(state).filter((mission) => mission.done).map((mission) => mission.id);

test("a new farm starts with every action mission open", () => {
  for (const id of ["clock", "water", "plant", "rule"]) assert.ok(!done(createInitialSimulationState()).includes(id), id);
});

test("missions complete from what happened on the farm", () => {
  const start = createInitialSimulationState();
  assert.ok(done(advanceSimulation(start)).includes("clock"));
  assert.ok(done(irrigateSimulation(start)).includes("water"));
  assert.ok(done(updateAutomationRules(start, defaultAutomationRules)).includes("rule"));
  assert.ok(done({ ...start, plants: [...start.plants, { ...start.plants[0], id: "extra" }] }).includes("plant"));
});

test("a farm without plants is not counted as healthy", () => {
  assert.ok(!done({ ...createInitialSimulationState(), plants: [] }).includes("healthy"));
});
