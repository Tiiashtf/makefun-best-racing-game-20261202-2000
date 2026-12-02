// Keyboard + mouse. Driving: arrows or WASD, Space to drift. Mouse: click
// the on-screen buttons, or hold anywhere to throttle and steer by dragging
// left / right of the car's screen position. P pauses, M mutes, R restarts.
export function makeInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false, drift: false,
    pointerDown: false, pointerX: 0, pointerY: 0,
    pressed: new Set(), // keys pressed since last read (edge-triggered)
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        input.pressed.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
        input.updateKey(e.key, true);
      });
      window.addEventListener('keyup', (e) => input.updateKey(e.key, false));
      window.addEventListener('blur', () => input.clearKeys());
      canvas.addEventListener('pointerdown', (e) => {
        input.pointerDown = true;
        input.pointerX = e.offsetX; input.pointerY = e.offsetY;
        input.clickX = e.offsetX; input.clickY = e.offsetY; input.clicked = true;
      });
      window.addEventListener('pointerup', () => { input.pointerDown = false; });
      canvas.addEventListener('pointermove', (e) => {
        input.pointerX = e.offsetX; input.pointerY = e.offsetY;
      });
    },
    updateKey(key, down) {
      switch (key) {
        case 'ArrowUp': case 'w': case 'W': input.up = down; break;
        case 'ArrowDown': case 's': case 'S': input.down = down; break;
        case 'ArrowLeft': case 'a': case 'A': input.left = down; break;
        case 'ArrowRight': case 'd': case 'D': input.right = down; break;
        case ' ': input.drift = down; break;
      }
    },
    clearKeys() { input.up = input.down = input.left = input.right = input.drift = false; },
    wasPressed(k) {
      const hit = input.pressed.has(k);
      if (hit) input.pressed.delete(k);
      return hit;
    },
    // Steering + throttle for the player car, from keys or pointer.
    // `carScreenX` is where the player car sits on screen (for mouse steer).
    drive(carScreenX) {
      let steer = 0, throttle = 0, brake = 0;
      if (input.left) steer -= 1;
      if (input.right) steer += 1;
      if (input.up) throttle = 1;
      if (input.down) brake = 1;
      if (input.pointerDown) {
        throttle = 1;
        const dx = input.pointerX - carScreenX;
        if (Math.abs(dx) > 24) steer = Math.max(-1, Math.min(1, dx / 160));
      }
      return { steer, throttle, brake, drift: input.drift };
    },
  };
  return input;
}
