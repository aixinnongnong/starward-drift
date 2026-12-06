// Keyboard and mouse, read as the game needs them: held keys for flying (turn, thrust,
// brake), one-press actions for the screens and the scanner, and the pointer for pilots who
// would rather steer by mouse — hold the button and the ship turns and burns toward it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

const TURN_LEFT = ['ArrowLeft', 'KeyA'];
const TURN_RIGHT = ['ArrowRight', 'KeyD'];
const THRUST = ['ArrowUp', 'KeyW'];
const BRAKE = ['ArrowDown', 'KeyS'];

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let pointer = { x: 0, y: 0, down: false, seen: false };

  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
      if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
      if (event.code === 'KeyE') actions |= ACTION_SCAN;
    }
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY, down: pointer.down, seen: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = { x: event.clientX, y: event.clientY, down: true, seen: true };
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer = { ...pointer, down: false };
  });

  const any = (codes) => codes.some((code) => held.has(code));

  return {
    /** -1 to turn left (counterclockwise), 1 for right, 0 to hold course. */
    turn() {
      return (any(TURN_RIGHT) ? 1 : 0) - (any(TURN_LEFT) ? 1 : 0);
    },
    thrust() {
      return any(THRUST) || pointer.down;
    },
    brake() {
      return any(BRAKE);
    },
    /** The pointer in page coordinates, or null until it first moves over the game. */
    pointer() {
      return pointer.seen ? pointer : null;
    },
    /** The one-press actions since the last call; reading them clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
