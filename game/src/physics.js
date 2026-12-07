// Backyard Cup — the ball: movement, friction, walls, posts and goals.
// The ball also carries a height `z` so a shot can rise over a defender's foot:
// z is visual (the render lifts the ball and shrinks its shadow) and a shot
// in the air cannot be trapped until it comes back down.

import {
  BALL_FRICTION, BALL_MAX_SPEED, BALL_RADIUS, GOAL_DEPTH, GOAL_MOUTH,
  PITCH, POST_RADIUS,
} from './config.js';
import { clamp } from './util.js';

export class Ball {
  constructor() {
    this.reset(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    this.owner = null; // player currently dribbling it, or null when loose
    this.lastTouch = null; // last player to touch it (for kick-off sides)
    this.airTime = 0; // seconds the ball has spent above the grass
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.vz = 0;
    this.owner = null;
    this.lastTouch = null;
    this.airTime = 0;
    this.trail = [];
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  kick(angle, speed, lift = 0) {
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.vz = lift;
    this.owner = null;
  }

  // One physics step. Returns 'home-goal' | 'away-goal' | null.
  update(dt) {
    this.trail.unshift({ x: this.x, y: this.y, z: this.z });
    if (this.trail.length > 7) this.trail.pop();

    if (this.owner) {
      // Dribbled ball sticks just ahead of its owner's feet.
      const owner = this.owner;
      this.x = owner.x + Math.cos(owner.facing) * (owner.radius + BALL_RADIUS + 2);
      this.y = owner.y + Math.sin(owner.facing) * (owner.radius + BALL_RADIUS + 2);
      this.vx = 0;
      this.vy = 0;
      this.z = 0;
      this.vz = 0;
      return null;
    }

    const damp = Math.exp(-BALL_FRICTION * dt);
    this.vx *= damp;
    this.vy *= damp;
    const speed = this.speed;
    if (speed > BALL_MAX_SPEED) {
      const scale = BALL_MAX_SPEED / speed;
      this.vx *= scale;
      this.vy *= scale;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Height: a lifted ball rises, then falls back to the grass.
    if (this.z > 0 || this.vz !== 0) {
      this.airTime += dt;
      this.vz -= 520 * dt; // gravity, in pixels per second squared
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        this.airTime = 0;
      }
    }

    return this.bounceOffWalls();
  }

  // Walls, posts and the goal line. A ball crossing the line inside the mouth
  // is a goal; outside the mouth it bounces off the end wall like the sides.
  bounceOffWalls() {
    const top = PITCH.y + BALL_RADIUS;
    const bottom = PITCH.y + PITCH.height - BALL_RADIUS;
    const left = PITCH.x + BALL_RADIUS;
    const right = PITCH.x + PITCH.width - BALL_RADIUS;
    const mouthTop = PITCH.y + (PITCH.height - GOAL_MOUTH) / 2;
    const mouthBottom = mouthTop + GOAL_MOUTH;

    if (this.y < top) { this.y = top; this.vy = Math.abs(this.vy) * 0.55; }
    if (this.y > bottom) { this.y = bottom; this.vy = -Math.abs(this.vy) * 0.55; }

    const inMouth = this.y > mouthTop && this.y < mouthBottom;
    if (this.x < left) {
      if (inMouth && this.vx < 0) return 'away-goal'; // into the home (left) goal
      this.x = left;
      this.vx = Math.abs(this.vx) * 0.55;
    }
    if (this.x > right) {
      if (inMouth && this.vx > 0) return 'home-goal'; // into the away (right) goal
      this.x = right;
      this.vx = -Math.abs(this.vx) * 0.55;
    }

    // Round posts at the mouth corners: the ball pings off them.
    for (const postY of [mouthTop, mouthBottom]) {
      for (const postX of [PITCH.x, PITCH.x + PITCH.width]) {
        const dx = this.x - postX;
        const dy = this.y - postY;
        const d = Math.hypot(dx, dy);
        const min = BALL_RADIUS + POST_RADIUS;
        if (d > 0 && d < min) {
          const nx = dx / d;
          const ny = dy / d;
          this.x = postX + nx * min;
          this.y = postY + ny * min;
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) {
            this.vx -= 2 * dot * nx;
            this.vy -= 2 * dot * ny;
            this.vx *= 0.8;
            this.vy *= 0.8;
          }
        }
      }
    }
    return null;
  }

  // Keep the ball inside the net once a goal is scored (no re-bounce out).
  freezeInNet(side) {
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    if (side === 'left') {
      this.x = clamp(this.x, PITCH.x - GOAL_DEPTH + BALL_RADIUS, PITCH.x + 40);
    } else {
      this.x = clamp(this.x, PITCH.x + PITCH.width - 40, PITCH.x + PITCH.width + GOAL_DEPTH - BALL_RADIUS);
    }
  }
}
