import assert from "node:assert/strict";
import test from "node:test";
import { FLIGHT_SCENES, MOVE_SECONDS, moveStart, sceneAt } from "../lib/flight.ts";

test("scrolling visits every stop once and stays inside the flight", () => {
  assert.equal(sceneAt(0), 0);
  assert.equal(sceneAt(1), FLIGHT_SCENES.length - 1);
  assert.equal(sceneAt(-0.2), 0);
  assert.deepEqual([...new Set(Array.from({ length: 101 }, (_, step) => sceneAt(step / 100)))], [0, 1, 2, 3, 4, 5]);
});

test("moves run forwards in order, then backwards from the last stop", () => {
  const moves = FLIGHT_SCENES.length - 1;
  for (let stop = 0; stop < moves; stop += 1) {
    assert.equal(moveStart(stop, stop + 1), stop * MOVE_SECONDS);
    assert.equal(moveStart(stop + 1, stop), (2 * moves - 1 - stop) * MOVE_SECONDS);
  }
  assert.equal(moveStart(0, 2), null);
  assert.equal(moveStart(0, -1), null);
  assert.equal(moveStart(moves, moves + 1), null);
});
