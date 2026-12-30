// The opening of the site is one camera flight through the greenhouse, with a stop at each scene.
// The film file holds every move between neighbouring stops, first forwards, then the same moves backwards.

export const FLIGHT_SCENES = ["hero", "soil", "water", "air", "light", "day"] as const;
export type FlightScene = (typeof FLIGHT_SCENES)[number];

/** Seconds one move takes in the film. */
export const MOVE_SECONDS = 1.3;
const MOVES = FLIGHT_SCENES.length - 1;

/** Which stop the visitor has scrolled to, from the share of the section that has passed. */
export function sceneAt(progress: number) {
  return Math.min(MOVES, Math.max(0, Math.floor(progress * FLIGHT_SCENES.length)));
}

/** Where in the film the move between two neighbouring stops begins; null when they are not neighbours. */
export function moveStart(from: number, to: number) {
  if (to === from + 1 && from >= 0 && to <= MOVES) return from * MOVE_SECONDS;
  if (to === from - 1 && to >= 0 && from <= MOVES) return (MOVES + (MOVES - from)) * MOVE_SECONDS;
  return null;
}
