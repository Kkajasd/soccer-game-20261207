// Backyard Cup — keyboard and mouse state, one object the game polls each frame.
// WASD/arrows move, X passes, C/Space shoots, Shift sprints, Q switches player,
// click passes toward the pointer, M mutes, R restarts after full time.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered: cleared by the game each frame
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseMovedAt = 0;
    this.clicked = null; // {x, y} in canvas pixels, consumed by the game
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.key.toLowerCase());
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouseX = (event.clientX - rect.left) * scaleX;
      this.mouseY = (event.clientY - rect.top) * scaleY;
      this.mouseMovedAt = performance.now();
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.clicked = {
        x: (event.clientX - rect.left) * scaleX,
        y: (event.clientY - rect.top) * scaleY,
        button: event.button,
      };
    });
  }

  down(key) {
    return this.keys.has(key);
  }

  // True once for the frame the key went down; the game drains these each tick.
  wasPressed(key) {
    return this.pressed.has(key);
  }

  anyKeyPressed() {
    return this.pressed.size > 0 || this.clicked !== null;
  }

  // Movement vector from WASD or the arrow keys, normalised.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('a') || this.down('arrowleft')) x -= 1;
    if (this.down('d') || this.down('arrowright')) x += 1;
    if (this.down('w') || this.down('arrowup')) y -= 1;
    if (this.down('s') || this.down('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprinting() {
    return this.down('shift');
  }

  endFrame() {
    this.pressed.clear();
    this.clicked = null;
  }
}
