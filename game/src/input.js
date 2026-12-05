// input.js — one job: turn keyboard and mouse into game intent.
// Tracks held keys, remembers the last click in screen space, and hands
// the game a small intent object each frame. No game logic lives here.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    scanPressed: false,
    dockPressed: false,
    mutePressed: false,
    restartPressed: false,
    launchPressed: false,
    click: null, // {x, y} screen coords of the latest click, consumed by main
    mouse: { x: 0, y: 0 },
  };

  const sync = () => {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') input.scanPressed = true;
    if (e.code === 'KeyE') input.dockPressed = true;
    if (e.code === 'KeyM') input.mutePressed = true;
    if (e.code === 'KeyR') input.restartPressed = true;
    if (e.code === 'Enter') input.launchPressed = true;
    sync();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    sync();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    sync();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });

  return input;
}

// Edge-triggered intents are consumed once per frame by the game loop.
export function consumePresses(input) {
  const pressed = {
    scan: input.scanPressed,
    dock: input.dockPressed,
    mute: input.mutePressed,
    restart: input.restartPressed,
    launch: input.launchPressed,
  };
  input.scanPressed = false;
  input.dockPressed = false;
  input.mutePressed = false;
  input.restartPressed = false;
  input.launchPressed = false;
  return pressed;
}

export function consumeClick(input) {
  const click = input.click;
  input.click = null;
  return click;
}
