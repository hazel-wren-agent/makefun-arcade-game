// Keyboard and mouse state, read by main.js once a frame and turned into the world's control:
// WASD or the arrow keys move, the mouse aims, the mouse button or Space fires. Also the two
// one-shot keys the screens use (Enter to start, R to restart), each consumed when read.

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createInput(canvas, toField) {
  const held = new Set();
  const mouse = { x: 0, y: 0, down: false };
  let enterPressed = false;
  let restartPressed = false;

  addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] !== undefined || event.code === 'Space') {
      held.add(event.code);
      event.preventDefault();
    }
    if (event.code === 'Enter') enterPressed = true;
    if (event.code === 'KeyR') restartPressed = true;
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => {
    held.clear();
    mouse.down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = toField(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
  });
  addEventListener('pointerup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    /** The movement direction the held keys ask for, each axis in -1..1 (not normalised). */
    move() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const direction = MOVE_KEYS[code];
        if (direction === 'left') x -= 1;
        else if (direction === 'right') x += 1;
        else if (direction === 'up') y -= 1;
        else if (direction === 'down') y += 1;
      }
      return { x, y };
    },
    /** True while the mouse button or Space is held. */
    firing() {
      return mouse.down || held.has('Space');
    },
    /** True once per Enter press. */
    takeEnter() {
      const was = enterPressed;
      enterPressed = false;
      return was;
    },
    /** True once per R press. */
    takeRestart() {
      const was = restartPressed;
      restartPressed = false;
      return was;
    },
  };
}
