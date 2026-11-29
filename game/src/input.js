// Keyboard and pointer input. Held arrow keys give a turning direction; one-shot presses
// (begin, again, choose a petal, mute) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. Dragging a petal turns it
// directly: the pointer's angle around the moon is the petal's target, and the garden turns it
// there at its own gentle pace.
import { FIELD, RING } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_NEXT = 2;
export const ACTION_PREVIOUS = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const NEXT = new Set(['Tab', 'ArrowDown']);
const PREVIOUS = new Set(['ArrowUp']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let actions = 0;
  let dragging = false;

  /** The pointer's angle around the ring, in canvas coordinates. */
  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    return Math.atan2(y - RING.cy, x - RING.cx);
  }

  function pointerPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  const handlers = {
    keydown(event) {
      if (LEFT.has(event.code)) left = true;
      else if (RIGHT.has(event.code)) right = true;
      else if (CONFIRM.has(event.code)) {
        if (!event.repeat) actions |= ACTION_CONFIRM;
      } else if (NEXT.has(event.code)) {
        if (!event.repeat) actions |= ACTION_NEXT;
      } else if (PREVIOUS.has(event.code)) {
        if (!event.repeat) actions |= ACTION_PREVIOUS;
      } else if (MUTE.has(event.code)) {
        if (!event.repeat) actions |= ACTION_MUTE;
      } else return;
      event.preventDefault();
    },
    keyup(event) {
      if (LEFT.has(event.code)) left = false;
      else if (RIGHT.has(event.code)) right = false;
    },
    blur() {
      left = false;
      right = false;
      dragging = false;
    },
  };

  window.addEventListener('keydown', handlers.keydown);
  window.addEventListener('keyup', handlers.keyup);
  window.addEventListener('blur', handlers.blur);

  return {
    /** -1 to turn a petal one way, 1 the other, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /**
     * Pointer handling, wired to the garden by the caller: `hold(x, y)` picks a petal up and
     * answers whether one was there; `point(angle)` turns the held one; `drop()` lets it go.
     */
    pointer: {
      down(event, hold) {
        // A tap is also a confirm (begin, or another garden): the loop acts on it only on
        // the screens where it means something, so it is harmless mid-play.
        actions |= ACTION_CONFIRM;
        const at = pointerPoint(event);
        dragging = hold(at.x, at.y);
        if (dragging) {
          canvas.setPointerCapture(event.pointerId);
          return true;
        }
        return false;
      },
      move(event, point) {
        if (!dragging) return;
        point(pointerAngle(event));
      },
      up() {
        dragging = false;
      },
    },
  };
}
