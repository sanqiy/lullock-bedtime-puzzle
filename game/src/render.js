// Drawing only: the garden's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Everything
// is drawn with canvas paths and gradients: the night sky, the moon, the ring of petals, the
// fireflies, and the breathing cue. As the garden settles the palette darkens, so the same scene
// reads brighter at the start and deeper at the end.
import { BREATH, FIELD, FONT, FONT_SERIF, MOON, PALETTE, PETAL, PETALS, RING } from './config.js';
import { PHASE_BREATH, PHASE_DONE, PHASE_PLAY, PHASE_TITLE } from './world.js';

export const SCREEN_TITLE = PHASE_TITLE;
export const SCREEN_PLAY = PHASE_PLAY;
export const SCREEN_BREATH = PHASE_BREATH;
export const SCREEN_DONE = PHASE_DONE;

const TAU = Math.PI * 2;
const STAR_COUNT = 90;
const FIREFLY_COUNT = 14;

/** A deterministic scatter in [0, 1) from an index: no random state, the same sky every run. */
function scatter(index, salt) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)}, ${Math.round(ca[1] + (cb[1] - ca[1]) * t)}, ${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

function petalColor(hue, dim, settled, glow) {
  const lightness = 70 - 22 * dim + (settled ? 6 : 0) + glow * 10;
  return `hsl(${hue}, 45%, ${Math.min(88, lightness)}%)`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  const stars = [];
  for (let index = 0; index < STAR_COUNT; index += 1) {
    stars.push({
      x: scatter(index, 1) * FIELD.width,
      y: scatter(index, 2) * FIELD.height * 0.7,
      size: 0.8 + scatter(index, 3) * 1.6,
      phase: scatter(index, 4) * TAU,
      speed: 0.4 + scatter(index, 5) * 0.8,
    });
  }
  const fireflies = [];
  for (let index = 0; index < FIREFLY_COUNT; index += 1) {
    fireflies.push({
      x: 120 + scatter(index, 6) * (FIELD.width - 240),
      y: 120 + scatter(index, 7) * (FIELD.height - 240),
      phase: scatter(index, 8) * TAU,
      speed: 0.1 + scatter(index, 9) * 0.15,
      radius: 30 + scatter(index, 10) * 50,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, font) {
    const key = `${size}:${font === FONT_SERIF ? 'serif' : 'sans'}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky(state, elapsed) {
    const dim = state.dim;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, mixHex(PALETTE.skyTopBright, PALETTE.skyTopDim, dim));
    gradient.addColorStop(1, mixHex(PALETTE.skyBottomBright, PALETTE.skyBottomDim, dim));
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Stars fade in as the night deepens.
    for (const star of stars) {
      const twinkle = 0.6 + 0.4 * Math.sin(elapsed * star.speed + star.phase);
      context.globalAlpha = (0.25 + 0.75 * dim) * twinkle;
      context.fillStyle = '#e8ecff';
      context.beginPath();
      context.arc(star.x, star.y, star.size, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawMoon() {
    const gradient = context.createRadialGradient(
      RING.cx - 24, RING.cy - 28, MOON.radius * 0.2,
      RING.cx, RING.cy, MOON.radius * 1.15,
    );
    gradient.addColorStop(0, '#fdf8e0');
    gradient.addColorStop(0.75, PALETTE.moon);
    gradient.addColorStop(1, 'rgba(242, 223, 158, 0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(RING.cx, RING.cy, MOON.radius * 1.15, 0, TAU);
    context.fill();
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(RING.cx, RING.cy, MOON.radius, 0, TAU);
    context.fill();
    // Closed eyes and a small smile: the moon is asleep, and so will you be.
    context.strokeStyle = '#8a744a';
    context.lineWidth = 3;
    context.lineCap = 'round';
    for (const eye of [-30, 30]) {
      context.beginPath();
      context.arc(RING.cx + eye, RING.cy - 8, 12, Math.PI * 1.15, Math.PI * 1.85);
      context.stroke();
    }
    context.beginPath();
    context.arc(RING.cx, RING.cy + 22, 16, Math.PI * 0.15, Math.PI * 0.85);
    context.stroke();
  }

  function drawGuideArc(state) {
    // The faint gradient band behind the petals: each hue sits where its petal belongs.
    context.lineWidth = 10;
    for (const petal of state.petals) {
      context.strokeStyle = `hsla(${petal.hue}, 45%, ${66 - 18 * state.dim}%, 0.28)`;
      context.beginPath();
      context.arc(RING.cx, RING.cy, RING.radius, petal.home - 0.22, petal.home + 0.22);
      context.stroke();
    }
  }

  function drawPetal(petal, dim) {
    const x = RING.cx + Math.cos(petal.angle) * RING.radius;
    const y = RING.cy + Math.sin(petal.angle) * RING.radius;
    context.save();
    context.translate(x, y);
    context.rotate(petal.angle + Math.PI / 2);
    // A teardrop, tip pointing away from the moon.
    const length = PETAL.length;
    const width = PETAL.width;
    if (petal.settled || petal.glow > 0) {
      context.shadowColor = `hsla(${petal.hue}, 60%, 75%, ${0.55 + petal.glow * 0.45})`;
      context.shadowBlur = 18 + petal.glow * 22;
    }
    context.fillStyle = petalColor(petal.hue, dim, petal.settled, petal.glow);
    context.beginPath();
    context.moveTo(0, -length / 2);
    context.bezierCurveTo(width / 2, -length / 4, width / 2, length / 4, 0, length / 2);
    context.bezierCurveTo(-width / 2, length / 4, -width / 2, -length / 4, 0, -length / 2);
    context.fill();
    context.shadowBlur = 0;
    // A soft inner vein, the petal's quiet centre line.
    context.strokeStyle = `hsla(${petal.hue}, 40%, 92%, 0.35)`;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -length / 2 + 10);
    context.lineTo(0, length / 2 - 12);
    context.stroke();
    context.restore();
    return { x, y };
  }

  function drawGarden(state, elapsed, screen) {
    // As the breathing cue goes on, the garden dissolves into the night.
    const fade = screen === SCREEN_BREATH || screen === SCREEN_DONE
      ? Math.max(0.1, 1 - (state.breathNumber - 1) * 0.3 - state.breathTime * 0.25)
      : 1;
    context.globalAlpha = fade;
    drawGuideArc(state);
    for (let index = 0; index < state.petals.length; index += 1) {
      const petal = state.petals[index];
      const at = drawPetal(petal, state.dim);
      if (index === state.selected && !petal.settled) {
        context.strokeStyle = 'rgba(242, 234, 216, 0.85)';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(at.x, at.y, PETAL.length / 2 + 12, 0, TAU);
        context.stroke();
      }
    }
    context.globalAlpha = 1;
    // Fireflies drift in as the night deepens.
    for (const fly of fireflies) {
      const x = fly.x + Math.cos(elapsed * fly.speed + fly.phase) * fly.radius;
      const y = fly.y + Math.sin(elapsed * fly.speed * 0.8 + fly.phase) * fly.radius * 0.6;
      const glow = 0.5 + 0.5 * Math.sin(elapsed * 1.3 + fly.phase * 3);
      context.globalAlpha = state.dim * 0.8 * glow;
      context.fillStyle = '#ffe9a8';
      context.beginPath();
      context.arc(x, y, 2.2, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawDots(state) {
    // Twelve small dots, filling as petals rest: progress, never a score.
    const gap = 26;
    const first = FIELD.width / 2 - ((PETALS - 1) * gap) / 2;
    for (let index = 0; index < PETALS; index += 1) {
      const settled = state.petals[index].settled;
      context.fillStyle = settled
        ? `hsl(${state.petals[index].hue}, 45%, ${72 - 18 * state.dim}%)`
        : 'rgba(185, 189, 212, 0.35)';
      context.beginPath();
      context.arc(first + index * gap, 30, settled ? 6 : 4.5, 0, TAU);
      context.fill();
    }
  }

  function drawHint(state, message) {
    context.textBaseline = 'alphabetic';
    text(message, FIELD.width / 2, FIELD.height - 26, 20, PALETTE.muted, 'center', FONT);
  }

  function drawTitle(state, elapsed) {
    // A soft veil behind the words, so they read over the garden.
    context.font = `72px ${FONT_SERIF}`;
    const titleWidth = context.measureText('Lullock').width;
    context.font = `24px ${FONT_SERIF}`;
    const subtitleWidth = context.measureText('a slow puzzle for quiet nights').width;
    const veilWidth = Math.max(titleWidth, subtitleWidth) + 72;
    const veilX = FIELD.width / 2 - veilWidth / 2;
    context.fillStyle = 'rgba(10, 14, 36, 0.38)';
    context.beginPath();
    context.roundRect(veilX, 44, veilWidth, 132, 18);
    context.fill();
    context.textBaseline = 'alphabetic';
    text('Lullock', FIELD.width / 2, 118, 72, PALETTE.text, 'center', FONT_SERIF);
    text('a slow puzzle for quiet nights', FIELD.width / 2, 158, 24, PALETTE.muted, 'center', FONT_SERIF);
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 1.2);
    context.globalAlpha = pulse;
    text('click or press Space to begin', FIELD.width / 2, FIELD.height - 26, 22, PALETTE.text, 'center', FONT);
    context.globalAlpha = 1;
  }

  function drawBreath(state) {
    const cycle = state.breathOut ? BREATH.exhale : BREATH.inhale;
    const progress = Math.min(1, state.breathTime / cycle);
    const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
    const radius = state.breathOut ? 150 - 60 * eased : 90 + 60 * eased;
    context.strokeStyle = PALETTE.breathRing;
    context.globalAlpha = 0.85;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(RING.cx, RING.cy, radius, 0, TAU);
    context.stroke();
    context.globalAlpha = 0.12;
    context.fillStyle = PALETTE.breathRing;
    context.beginPath();
    context.arc(RING.cx, RING.cy, radius, 0, TAU);
    context.fill();
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    // The words sit above the garden, where the progress dots were: the garden is done,
    // so the dots are gone and the top of the screen is clear.
    text(
      state.breathOut ? 'breathe out…' : 'breathe in…',
      FIELD.width / 2, 76, 44, PALETTE.text, 'center', FONT_SERIF,
    );
    text(
      `breath ${state.breathNumber} of ${BREATH.count}`,
      FIELD.width / 2, FIELD.height - 26, 20, PALETTE.muted, 'center', FONT,
    );
  }

  function drawDone() {
    context.textBaseline = 'alphabetic';
    text('goodnight', FIELD.width / 2, 330, 64, PALETTE.text, 'center', FONT_SERIF);
    text('the garden is asleep', FIELD.width / 2, 378, 24, PALETTE.muted, 'center', FONT_SERIF);
    text('press Space for another garden', FIELD.width / 2, FIELD.height - 26, 20, PALETTE.text, 'center', FONT);
  }

  /** Paint one frame: sky, moon, garden, then the words for the screen the garden is on. */
  function draw(state, screen, elapsed) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, elapsed);
    drawMoon();
    drawGarden(state, elapsed, screen);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, elapsed);
      return;
    }
    if (screen === SCREEN_PLAY) {
      drawDots(state);
      const remaining = PETALS - state.settledCount;
      drawHint(
        state,
        remaining === PETALS
          ? 'drag a petal to turn it · ← → turn the chosen one · Tab to choose'
          : `${remaining} petal${remaining === 1 ? '' : 's'} still turning · settle them all, then breathe`,
      );
    } else if (screen === SCREEN_BREATH) {
      drawBreath(state);
    } else if (screen === SCREEN_DONE) {
      drawDone();
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
