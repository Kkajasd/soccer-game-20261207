// Backyard Cup — the players: movement, stamina, dribbling and switching.
// Each side fields five: a goalkeeper (index 0) and four outfielders.

import {
  FORMATION, GOAL_MOUTH, PITCH, PLAYER_RADIUS, SPRINT_DRAIN, SPRINT_SPEED,
  STAMINA_MIN_SPRINT, STAMINA_REGEN, WALK_SPEED,
} from './config.js';
import { clamp, distance } from './util.js';

export class Player {
  constructor(team, index, number) {
    this.team = team; // 'home' | 'away'
    this.index = index;
    this.number = number;
    this.radius = PLAYER_RADIUS;
    this.x = 0;
    this.y = 0;
    this.facing = team === 'home' ? 0 : Math.PI; // home attacks right
    this.stamina = 100;
    this.sprinting = false;
    this.controlled = false; // the human's player this frame
    this.hasBall = false;
    this.celebrating = 0; // seconds left of a goal celebration jump
    this.pressure = 0; // how hard this player is pressing the ball carrier
    this.homeX = 0;
    this.homeY = 0;
  }

  get isGoalkeeper() {
    return this.index === 0;
  }

  placeAtHome(kickoffSide) {
    // kickoffSide: which team has the kick-off; their striker starts on the ball.
    const spot = FORMATION[this.index];
    const attackRight = this.team === 'home';
    const fx = attackRight ? spot.x : 1 - spot.x;
    this.homeX = PITCH.x + fx * PITCH.width;
    this.homeY = PITCH.y + spot.y * PITCH.height;
    this.x = this.homeX;
    this.y = this.homeY;
    if (this.index === 4 && kickoffSide === this.team) {
      this.x = PITCH.x + PITCH.width / 2 - (attackRight ? 26 : -26);
      this.y = PITCH.y + PITCH.height / 2;
    }
    this.facing = attackRight ? 0 : Math.PI;
    this.stamina = 100;
    this.celebrating = 0;
    this.hasBall = false;
    this.controlled = false;
    this.wantSprint = false;
  }

  // Move toward a target point at up to `speed`, facing the movement.
  stepToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) return;
    const step = Math.min(d, speed * dt);
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    this.facing = Math.atan2(dy, dx);
    this.stayOnPitch();
  }

  // Direct velocity movement (the human's stick): dx/dy already normalised.
  stepVelocity(dx, dy, dt) {
    if (dx === 0 && dy === 0) return;
    const wantSprint = this.wantSprint && this.stamina > 0;
    this.sprinting = wantSprint && this.stamina > STAMINA_MIN_SPRINT * 0.4;
    const speed = this.sprinting ? SPRINT_SPEED : WALK_SPEED;
    this.x += dx * speed * dt;
    this.y += dy * speed * dt;
    this.facing = Math.atan2(dy, dx);
    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - SPRINT_DRAIN * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + STAMINA_REGEN * dt);
    }
    this.stayOnPitch();
  }

  stayOnPitch() {
    const pad = this.radius;
    this.x = clamp(this.x, PITCH.x - 8 + pad, PITCH.x + PITCH.width + 8 - pad);
    this.y = clamp(this.y, PITCH.y + pad, PITCH.y + PITCH.height - pad);
  }

  // Goalkeeper shuffle: hold the line between the posts, tracking the ball.
  goalkeeperHold(ball, dt) {
    const goalX = this.team === 'home'
      ? PITCH.x + 14
      : PITCH.x + PITCH.width - 14;
    const centreY = PITCH.y + PITCH.height / 2;
    const trackY = clamp(
      centreY + (ball.y - centreY) * 0.42,
      centreY - GOAL_MOUTH / 2 + 12,
      centreY + GOAL_MOUTH / 2 - 12,
    );
    // Dive out when a fast ball comes close; otherwise shuffle on the line.
    const ballNear = distance(this.x, this.y, ball.x, ball.y) < 150 && ball.speed > 260;
    if (ballNear) {
      this.stepToward(ball.x, ball.y, SPRINT_SPEED * 0.95, dt);
    } else {
      this.stepToward(goalX, trackY, WALK_SPEED * 0.9, dt);
    }
  }

  distanceTo(x, y) {
    return distance(this.x, this.y, x, y);
  }
}

// Pick the outfielder nearest the ball — the human's next controlled player.
export function nearestOutfielder(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.isGoalkeeper) continue;
    const d = p.distanceTo(x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
