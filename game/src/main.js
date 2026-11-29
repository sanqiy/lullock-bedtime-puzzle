// Boot and the one loop: input is read every frame, the garden advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// garden moves between four screens: title, play, the breathing cue, and goodnight.
// The sound starts on the player's first gesture, as browsers require, and quiets as the scene
// dims. ?seed=N shuffles the garden the same way every time. ?shot=start|play|dimmed|breath
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, EVENT_BREATH, EVENT_DONE, EVENT_SETTLE, PHASE_BREATH, PHASE_DONE, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NEXT, ACTION_PREVIOUS, createInput } from './input.js';
import { createRenderer, SCREEN_BREATH, SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// A handle for the test scripts: the garden's live state, read-only from outside.
window.__lullock = { garden };

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, garden.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each settle.
  function announce(message) {
    status.textContent = message;
  }

  function beginSession() {
    garden.begin();
    screen = SCREEN_PLAY;
    sound.start();
    announce('Playing. Turn a petal until it rests at home.');
  }

  function playAgain() {
    garden.again();
    screen = SCREEN_PLAY;
    announce('A new garden. Turn a petal until it rests at home.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) beginSession();
      else if (screen === SCREEN_DONE) playAgain();
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_NEXT) garden.selectNext();
      else if (actions & ACTION_PREVIOUS) garden.selectPrevious();
    }
  }

  /** The breath swell's level, 0 at rest to 1 at full inhale. */
  function breathLevel() {
    if (garden.state.phase !== PHASE_BREATH) return 0;
    const cycle = garden.state.breathOut ? 6 : 4;
    const progress = Math.min(1, garden.state.breathTime / cycle);
    const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
    return garden.state.breathOut ? 1 - eased : eased;
  }

  function step() {
    const events = garden.step(STEP, input.direction());
    if (events & EVENT_SETTLE) {
      sound.chime(garden.state.settledCount);
      announce(`${garden.state.settledCount} of 12 petals resting.`);
    }
    if (events & EVENT_BREATH) {
      screen = SCREEN_BREATH;
      announce('The garden is settled. Breathe in… breathe out…');
    }
    if (events & EVENT_DONE) {
      screen = SCREEN_DONE;
      announce('Goodnight. The garden is asleep.');
    }
    if (garden.state.phase === PHASE_TITLE) screen = SCREEN_TITLE;
    else if (garden.state.phase === PHASE_PLAY) screen = SCREEN_PLAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    sound.setDim(garden.state.dim);
    sound.breathe(breathLevel());
    renderer.draw(garden.state, screen, garden.state.elapsed);
  }

  canvas.addEventListener('pointerdown', (event) => {
    sound.start();
    if (screen === SCREEN_PLAY) {
      input.pointer.down(event, (x, y) => garden.holdAt(x, y));
    } else {
      // Title or goodnight: a tap begins, or begins another garden.
      input.pointer.down(event, () => false);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    input.pointer.move(event, (angle) => garden.pointAt(angle));
  });
  canvas.addEventListener('pointerup', () => {
    garden.release();
    input.pointer.up();
  });
  canvas.addEventListener('pointercancel', () => {
    garden.release();
    input.pointer.up();
  });

  announce('Lullock. A slow puzzle for quiet nights. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
