// Keyboard and pointer input. Mouse move aims, mouse wheel / Up-Down sets
// weight, Space or the THROW button delivers, and holding Space or the
// mouse button while a stone slides sweeps. One-shot presses are queued as
// bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice.

import { SHEET, SHOT } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_THROW = 4;
export const ACTION_TURN = 8;
export const ACTION_NEXT = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const TURN = new Set(['KeyQ', 'KeyT']);

export function createInput(canvas, toField) {
  let actions = 0;
  let mouseX = 0;
  let mouseY = 360;
  let mouseDown = false;
  let sweepHeld = false;
  let wheelDelta = 0;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_THROW;
      sweepHeld = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (TURN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_TURN;
    } else if (event.code === 'ArrowUp') {
      wheelDelta += 3;
    } else if (event.code === 'ArrowDown') {
      wheelDelta -= 3;
    } else if (event.code === 'ArrowLeft') {
      wheelDelta -= 0;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (CONFIRM.has(event.code)) sweepHeld = false;
  });
  window.addEventListener('blur', () => {
    sweepHeld = false;
    mouseDown = false;
  });

  function track(event) {
    const point = toField(event.clientX, event.clientY);
    mouseX = point.x;
    mouseY = point.y;
  }
  canvas.addEventListener('pointermove', track);
  canvas.addEventListener('pointerdown', (event) => {
    track(event);
    mouseDown = true;
    sweepHeld = true;
  });
  canvas.addEventListener('pointerup', () => {
    mouseDown = false;
    sweepHeld = false;
  });
  canvas.addEventListener('wheel', (event) => {
    wheelDelta -= Math.sign(event.deltaY) * 4;
    event.preventDefault();
  }, { passive: false });

  return {
    /** Aim offset the mouse is pointing at, in field pixels from the tee. */
    aimFromMouse() {
      // The mouse's height at the house maps straight onto the aim offset.
      return Math.max(-140, Math.min(140, mouseY - SHEET.centreY));
    },
    mouseField() {
      return { x: mouseX, y: mouseY };
    },
    /** True while the player is holding sweep (Space or mouse button). */
    sweeping() {
      return sweepHeld;
    },
    mouseDownNow() {
      return mouseDown;
    },
    /** Power change requested since the last call (wheel / arrow keys). */
    takePowerDelta() {
      const taken = wheelDelta;
      wheelDelta = 0;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Queue a throw from a UI button (the canvas cannot see the button). */
    queueThrow() {
      actions |= ACTION_THROW | ACTION_CONFIRM;
    },
    queueNext() {
      actions |= ACTION_NEXT | ACTION_CONFIRM;
    },
    queueTurn() {
      actions |= ACTION_TURN;
    },
    setPower(value) {
      return Math.min(SHOT.maxPower, Math.max(SHOT.minPower, value));
    },
  };
}
