// Keyboard and mouse input.
//
// Held keys give a thrust vector; one-shot presses (confirm, scan, pause) are
// queued as bit flags and taken once by the loop, so a press between two frames
// is never lost and never counted twice. A mouse click on a planet orders a
// scan of it; a click on empty space orders the autopilot to fly there. Mouse
// position is kept in logical field coordinates for hover.
export const ACTION_CONFIRM = 1;
export const ACTION_SCAN = 2;
export const ACTION_PAUSE = 4;

const THRUST_KEYS = {
  up: new Set(['ArrowUp', 'KeyW']),
  down: new Set(['ArrowDown', 'KeyS']),
  left: new Set(['ArrowLeft', 'KeyA']),
  right: new Set(['ArrowRight', 'KeyD']),
};
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const SCAN_KEYS = new Set(['KeyE']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toLogical) {
  const held = new Set();
  let queued = 0;
  let click = null;
  const mouse = { x: -1, y: -1, inside: false };

  function onKeyDown(event) {
    const code = event.code;
    const isThrust = THRUST_KEYS.up.has(code) || THRUST_KEYS.down.has(code)
      || THRUST_KEYS.left.has(code) || THRUST_KEYS.right.has(code);
    if (isThrust) {
      held.add(code);
      event.preventDefault();
    } else if (CONFIRM_KEYS.has(code)) {
      if (!event.repeat) queued |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (SCAN_KEYS.has(code)) {
      if (!event.repeat) queued |= ACTION_SCAN;
    } else if (PAUSE_KEYS.has(code)) {
      if (!event.repeat) queued |= ACTION_PAUSE;
      event.preventDefault();
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    click = { x: p.x, y: p.y };
    queued |= ACTION_CONFIRM;
  });

  /** Thrust vector from held keys, each component -1, 0 or 1. */
  function thrustVector() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      if (THRUST_KEYS.left.has(code)) x -= 1;
      else if (THRUST_KEYS.right.has(code)) x += 1;
      else if (THRUST_KEYS.up.has(code)) y -= 1;
      else if (THRUST_KEYS.down.has(code)) y += 1;
    }
    return { x, y };
  }

  return {
    thrust: thrustVector,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
    /** The click since the last call, in logical coordinates, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    mouse,
  };
}
