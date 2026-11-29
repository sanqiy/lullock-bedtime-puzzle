// The garden's rules and state, with no drawing and no browser in it: twelve petals on a ring
// around the moon, each with a home in the dusk gradient; the player turns a petal until it
// drifts home and settles. As petals settle the scene dims and the sound quiets, and when the
// last one settles the session closes on a slow breathing cue. There is no score, no timer and
// no way to fail: the garden only ever settles. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (a chime, a sound swell) without the garden
// knowing about screens or sound.
import { BREATH, DIM, HUES, PETALS, PETAL, RING, SETTLE_WINDOW, TITLE_DRIFT, TURN } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_BREATH = 'breath';
export const PHASE_DONE = 'done';

export const EVENT_SETTLE = 1;
export const EVENT_BREATH = 2;
export const EVENT_DONE = 4;
export const EVENT_SELECT = 8;

const TAU = Math.PI * 2;

/** The smallest signed turn from `from` to `to`, in (-PI, PI]. */
function angleGap(from, to) {
  let gap = (to - from) % TAU;
  if (gap > Math.PI) gap -= TAU;
  if (gap <= -Math.PI) gap += TAU;
  return gap;
}

/** A petal's home angle: petal 0 at the top of the ring, the rest clockwise. */
function homeAngle(index) {
  return -Math.PI / 2 + (index * TAU) / PETALS;
}

export function createGarden(random) {
  const petals = [];
  for (let index = 0; index < PETALS; index += 1) {
    petals.push({
      hue: HUES[index],
      home: homeAngle(index),
      angle: 0,
      settled: false,
      /** 1 just after settling, fading to 0: the renderer's glow pulse. */
      glow: 0,
    });
  }
  const state = {
    petals,
    /** The petal the player is turning, or -1 for none. */
    selected: -1,
    /** The angle the selected petal is easing toward, or null. */
    target: null,
    phase: PHASE_TITLE,
    /** 0 is open dusk, 1 is deep night. */
    dim: 0,
    /** Seconds since the first petal settled (the ambient dim's clock). */
    sinceFirstSettle: 0,
    settledCount: 0,
    /** Seconds into the breathing cue. */
    breathTime: 0,
    /** 0 for inhale, 1 for exhale, within the current breath. */
    breathOut: false,
    /** Which breath of BREATH.count the cue is on, 1-based. */
    breathNumber: 1,
    elapsed: 0,
  };

  /** Shuffle the petals: each one a whole number of steps away from home, plus a small jitter. */
  function shuffle() {
    const steps = [];
    for (let index = 0; index < PETALS; index += 1) steps.push(index);
    for (let index = steps.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      const held = steps[index];
      steps[index] = steps[other];
      steps[other] = held;
    }
    for (let index = 0; index < PETALS; index += 1) {
      // A petal never starts at home: a step of 0 would be a free settle.
      let step = steps[index];
      if (step === 0) step = 1 + Math.floor(random() * (PETALS - 1));
      const jitter = (random() - 0.5) * 0.1;
      petals[index].angle = petals[index].home + (step * TAU) / PETALS + jitter;
      petals[index].settled = false;
      petals[index].glow = 0;
    }
    state.selected = -1;
    state.target = null;
    state.dim = 0;
    state.sinceFirstSettle = 0;
    state.settledCount = 0;
    state.breathTime = 0;
    state.breathOut = false;
    state.breathNumber = 1;
    state.elapsed = 0;
  }

  function reset() {
    shuffle();
    state.phase = PHASE_TITLE;
  }

  function begin() {
    if (state.phase === PHASE_TITLE) state.phase = PHASE_PLAY;
  }

  function again() {
    shuffle();
    state.phase = PHASE_PLAY;
  }

  /** The petal whose centre is nearest (x, y), when that is close enough to hold. */
  function petalAt(x, y) {
    let best = -1;
    let bestDistance = (PETAL.length + PETAL.width) / 2;
    for (let index = 0; index < PETALS; index += 1) {
      const petal = petals[index];
      if (petal.settled) continue;
      const px = RING.cx + Math.cos(petal.angle) * RING.radius;
      const py = RING.cy + Math.sin(petal.angle) * RING.radius;
      const distance = Math.hypot(x - px, y - py);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }

  /** Hold a petal by its position: returns true when one was picked up. */
  function holdAt(x, y) {
    const index = petalAt(x, y);
    if (index === -1) return false;
    state.selected = index;
    state.target = petals[index].angle;
    return true;
  }

  /** Point the held petal at an angle around the ring (from a pointer drag). */
  function pointAt(angle) {
    if (state.selected === -1) return;
    state.target = angle;
  }

  function release() {
    state.target = null;
  }

  function selectNext() {
    for (let step = 1; step <= PETALS; step += 1) {
      const index = (state.selected + step + PETALS) % PETALS;
      if (!petals[index].settled) {
        state.selected = index;
        state.target = petals[index].angle;
        return;
      }
    }
  }

  function selectPrevious() {
    for (let step = 1; step <= PETALS; step += 1) {
      const index = (state.selected - step + PETALS * 2) % PETALS;
      if (!petals[index].settled) {
        state.selected = index;
        state.target = petals[index].angle;
        return;
      }
    }
  }

  function settle(petal) {
    petal.settled = true;
    petal.angle = petal.home;
    petal.glow = 1;
    state.settledCount += 1;
    if (state.settledCount === 1) state.sinceFirstSettle = 0;
    if (state.settledCount === PETALS) {
      state.phase = PHASE_BREATH;
      state.breathTime = 0;
      state.breathOut = false;
      state.breathNumber = 1;
      state.selected = -1;
      state.target = null;
      return EVENT_SETTLE | EVENT_BREATH;
    }
    // Resting done, the next petal is already waiting to be turned.
    selectNext();
    return EVENT_SETTLE;
  }

  /**
   * One fixed step. `turn` is the direction the held keys turn the selected petal (-1, 0 or 1);
   * a pointer target set by pointAt() turns it instead. Returns EVENT_* flags.
   */
  function step(dt, turn) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === PHASE_TITLE) {
      // The whole ring drifts like a mobile while the title is up.
      for (const petal of petals) {
        petal.angle += TITLE_DRIFT * dt;
        petal.angle = ((petal.angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
      }
      return events;
    }

    if (state.phase === PHASE_BREATH || state.phase === PHASE_DONE) {
      state.breathTime += dt;
      const breathLength = state.breathOut ? BREATH.exhale : BREATH.inhale;
      if (state.breathTime >= breathLength) {
        state.breathTime = 0;
        if (state.breathOut) {
          state.breathNumber += 1;
          if (state.breathNumber > BREATH.count) {
            state.phase = PHASE_DONE;
            return EVENT_DONE;
          }
        }
        state.breathOut = !state.breathOut;
      }
      state.dim = Math.min(1, state.dim + dt * 0.05);
      return events;
    }

    // Play: ease the selected petal toward its target, never faster than TURN.
    if (state.selected !== -1) {
      const petal = petals[state.selected];
      if (!petal.settled) {
        let goal = state.target;
        if (goal === null && turn !== 0) goal = petal.angle + turn * TURN.keys * dt * 4;
        if (goal !== null) {
          const gap = angleGap(petal.angle, goal);
          const limit = (turn !== 0 ? TURN.keys : TURN.pointer) * dt;
          const move = Math.max(-limit, Math.min(limit, gap));
          petal.angle += move;
          petal.angle = ((petal.angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
          if (Math.abs(angleGap(petal.angle, goal)) < 0.002 && turn === 0) state.target = null;
        }
        if (Math.abs(angleGap(petal.angle, petal.home)) <= SETTLE_WINDOW) {
          events |= settle(petal);
        }
      }
    }

    for (const petal of petals) {
      if (petal.glow > 0) petal.glow = Math.max(0, petal.glow - dt * 0.5);
    }

    // The dim deepens with every settled petal, plus a slow ambient dim once play is under way.
    if (state.settledCount > 0) state.sinceFirstSettle += dt;
    const ambient = Math.min(
      DIM.ambientMax,
      Math.max(0, state.sinceFirstSettle - DIM.ambientDelay) * DIM.ambientRate,
    );
    state.dim = Math.min(1, (state.settledCount / PETALS) * 0.85 + ambient);
    return events;
  }

  reset();
  return { state, reset, begin, again, holdAt, pointAt, release, selectNext, selectPrevious, step };
}
