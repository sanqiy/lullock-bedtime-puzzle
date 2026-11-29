// Sound, all of it synthesised with WebAudio: no audio files, no network. A low ambient pad
// hums underneath, a soft bell chimes each time a petal settles (a little higher each time, up a
// pentatonic ladder), and a low swell follows the breathing cue. Everything passes through one
// master gain, which the caller lowers as the scene dims, so the sound quiets with the light.
// The context starts on the player's first gesture, as browsers require; before that, every
// call is a silent no-op.
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32];

export function createSound() {
  let context = null;
  let master = null;
  let padGain = null;
  let breathGain = null;
  let breathOsc = null;
  let muted = false;
  let started = false;

  function start() {
    if (started) return;
    started = true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.9;
      master.connect(context.destination);

      // The pad: two low sines a fifth apart, through a slow-breathing lowpass filter.
      padGain = context.createGain();
      padGain.gain.value = 0.045;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.05;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      for (const frequency of [110, 164.81]) {
        const osc = context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        osc.detune.value = frequency === 110 ? -4 : 3;
        osc.connect(filter);
        osc.start();
      }
      filter.connect(padGain);
      padGain.connect(master);

      // The breath swell: one low sine, silent until the cue asks for it.
      breathGain = context.createGain();
      breathGain.gain.value = 0;
      breathOsc = context.createOscillator();
      breathOsc.type = 'sine';
      breathOsc.frequency.value = 196;
      breathOsc.connect(breathGain);
      breathGain.connect(master);
      breathOsc.start();
    } catch {
      context = null;
    }
  }

  /** The scene's dim, 0 to 1: the master gain falls as the light does. */
  function setDim(dim) {
    if (!context || !master) return;
    master.gain.setTargetAtTime(muted ? 0 : 0.9 * (1 - 0.75 * dim), context.currentTime, 0.8);
  }

  /** One soft bell for a settled petal: the nth bell sits higher up the ladder. */
  function chime(settledCount) {
    if (!context || !master) return;
    const frequency = PENTATONIC[Math.min(settledCount - 1, PENTATONIC.length - 1)];
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    gain.connect(master);
    for (const [multiple, level] of [[1, 1], [2, 0.35], [3, 0.12]]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency * multiple;
      const partial = context.createGain();
      partial.gain.value = level;
      osc.connect(partial);
      partial.connect(gain);
      osc.start(now);
      osc.stop(now + 2.8);
    }
  }

  /** The breath swell follows the cue's circle: 0 at rest, 1 at full inhale. */
  function breathe(level) {
    if (!context || !breathGain) return;
    breathGain.gain.setTargetAtTime(0.05 * level, context.currentTime, 0.4);
  }

  function toggleMute() {
    muted = !muted;
    if (context && master) {
      master.gain.setTargetAtTime(muted ? 0 : 0.9, context.currentTime, 0.1);
    }
    return muted;
  }

  return { start, setDim, chime, breathe, toggleMute };
}
