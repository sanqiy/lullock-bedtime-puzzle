// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Twelve petals around the moon, one for each hue of the dusk gradient. */
export const PETALS = 12;

/** The ring the petals sit on: its centre and radius, in playfield pixels. */
export const RING = { cx: 640, cy: 348, radius: 228 };

/** The moon at the ring's centre. */
export const MOON = { radius: 82 };

/** A petal's size: its length along the ring's radius, its width across it. */
export const PETAL = { length: 96, width: 58 };

/** How fast a petal may turn, in radians a second: gentle on purpose, never a rush. */
export const TURN = { pointer: 0.7, keys: 0.45 };

/** How close to home, in radians, a petal must drift before it settles. */
export const SETTLE_WINDOW = 0.12;

/** The dusk gradient, one hue per petal, clockwise from the top of the ring. */
export const HUES = [258, 276, 294, 318, 348, 18, 42, 95, 140, 175, 205, 232];

/** How the scene dims as the garden settles: 0 is open dusk, 1 is deep night. */
export const DIM = {
  /** Brightness left at full dim, for the sky and the petals. */
  floor: 0.45,
  /** Seconds of play before the slow ambient dim begins to add to the settled dim. */
  ambientDelay: 25,
  /** Ambient dim added per second once it has begun, on top of the settled dim. */
  ambientRate: 0.004,
  /** The deepest the ambient dim ever reaches on its own. */
  ambientMax: 0.2,
};

/** The closing breathing cue: three slow breaths, in for 4 s, out for 6 s. */
export const BREATH = { inhale: 4, exhale: 6, count: 3 };

/** The ring's slow drift on the title screen, radians a second: a mobile turning. */
export const TITLE_DRIFT = 0.035;

export const PALETTE = {
  skyTopBright: '#33406e',
  skyBottomBright: '#1c2547',
  skyTopDim: '#0a0e24',
  skyBottomDim: '#05070f',
  moon: '#f7ecc9',
  moonGlow: '#f2df9e',
  text: '#f2ead8',
  muted: '#b9bdd4',
  faint: '#7f86a8',
  panel: '#141a33',
  breathRing: '#e8d9a8',
};

export const FONT_SERIF = 'Georgia, "Times New Roman", serif';
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
