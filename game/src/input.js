// Keyboard and mouse input: WASD / arrows to move, Shift to sneak, Enter to start,
// R to restart, P to pause, M to mute. Mouse clicks work on the title and end
// screens too, so the game is playable with keyboard and mouse alike.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.click = null;
    this.canvas = canvas;
    this.onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (!this.keys.has(key)) this.pressed.add(key);
      this.keys.add(key);
    };
    this.onKeyUp = (event) => {
      this.keys.delete(event.key.toLowerCase());
    };
    this.onClick = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.click = {
        x: (event.clientX - rect.left) * (this.canvas.width / rect.width),
        y: (event.clientY - rect.top) * (this.canvas.height / rect.height),
      };
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('click', this.onClick);
  }

  /** Movement vector from the held keys, -1..1 on each axis. */
  moveVector() {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
    return { dx, dy, sneak: this.keys.has('shift') };
  }

  /** True once when the key was pressed since the last call. */
  wasPressed(key) {
    const hit = this.pressed.has(key);
    if (hit) this.pressed.delete(key);
    return hit;
  }

  /** True once when the mouse was clicked since the last call. */
  wasClicked() {
    const hit = this.click !== null;
    this.click = null;
    return hit;
  }

  /** Clear edge-triggered state at the end of a frame. */
  endFrame() {
    this.pressed.clear();
    this.click = null;
  }
}
