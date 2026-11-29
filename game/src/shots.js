// The screenshot scenes behind ?shot=start|play|dimmed|breath. Each one plays the real rules
// forward from a fresh garden for as long as it takes, steered by a simple autopilot (turn the
// unsettled petal nearest its home toward it), so the frame is what a real session looks like at
// that point and the same seed always gives the same frame.
import { BREATH, PETALS, STEP } from './config.js';
import { SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const BREATH_SECONDS = 5;

/** Steps until `count` petals have settled, turning the nearest one home each step. */
function settleCount(garden, count) {
  let guard = 0;
  while (garden.state.settledCount < count && guard < 60000) {
    guard += 1;
    let best = -1;
    let bestGap = Infinity;
    for (let index = 0; index < PETALS; index += 1) {
      const petal = garden.state.petals[index];
      if (petal.settled) continue;
      let gap = petal.home - petal.angle;
      gap = ((gap + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      const distance = Math.abs(gap);
      if (distance < bestGap) {
        bestGap = distance;
        best = index;
      }
    }
    if (best === -1) break;
    garden.state.selected = best;
    garden.pointAt(garden.state.petals[best].home);
    garden.step(STEP, 0);
  }
}

/**
 * Set `garden` to the named scene (start, play, dimmed or breath; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, garden) {
  garden.reset();
  if (name === 'play' || name === 'dimmed' || name === 'breath') {
    garden.begin();
    if (name === 'play') settleCount(garden, 5);
    else if (name === 'dimmed') settleCount(garden, 10);
    else {
      settleCount(garden, PETALS);
      for (let index = 0; index < BREATH_SECONDS / STEP; index += 1) garden.step(STEP, 0);
    }
    return { screen: name === 'breath' ? SCREEN_BREATH : SCREEN_PLAY };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) garden.step(STEP, 0);
  return { screen: SCREEN_TITLE };
}
