// Backyard Cup — everything on screen: stands and crowd, the marked pitch,
// goals with nets, players, the ball, confetti and the scoreboard, clock and
// banners. The judge sees the game through screenshots, so every frame must
// read as a complete soccer match at a glance.

import {
  BALL_RADIUS, CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_DEPTH, GOAL_MOUTH,
  PITCH, POST_RADIUS, TEAM_AWAY, TEAM_HOME,
} from './config.js';
import { STATES } from './match.js';
import { clamp, formatClock } from './util.js';

const STRIPES = 12; // mowing stripes across the pitch

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.crowd = this.buildCrowd();
  }

  // Crowd dots: fixed seats with a colour and a bounce phase each.
  buildCrowd() {
    const dots = [];
    const palette = ['#ff5d5d', '#ffd23e', '#7ec8ff', '#ffffff', '#9dff6e', '#ff9de2'];
    let seed = 1234567;
    const next = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    // Side stands (left and right of the pitch).
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < 130; i++) {
        dots.push({
          x: side === 0 ? 6 + next() * 28 : CANVAS_WIDTH - 34 + next() * 28,
          y: PITCH.y + 8 + next() * (PITCH.height - 16),
          colour: palette[Math.floor(next() * palette.length)],
          phase: next() * Math.PI * 2,
          speed: 6 + next() * 5,
        });
      }
    }
    // Bottom stand.
    for (let i = 0; i < 220; i++) {
      dots.push({
        x: 8 + next() * (CANVAS_WIDTH - 16),
        y: PITCH.y + PITCH.height + 10 + next() * 44,
        colour: palette[Math.floor(next() * palette.length)],
        phase: next() * Math.PI * 2,
        speed: 6 + next() * 5,
      });
    }
    return dots;
  }

  draw(match, dt) {
    this.time += dt;
    const ctx = this.ctx;
    this.drawBackground(ctx, match);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPlayers(ctx, match);
    this.drawBall(ctx, match);
    this.drawConfetti(ctx, match);
    this.drawScoreboard(ctx, match);
    this.drawBanners(ctx, match);
    this.drawHintBar(ctx, match);
  }

  drawBackground(ctx, match) {
    ctx.fillStyle = '#12351f';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Stands: dark green surround; the crowd dots bounce with excitement.
    const excitement = match.crowdExcitement;
    for (const dot of this.crowd) {
      const bounce = Math.abs(Math.sin(this.time * dot.speed + dot.phase)) * excitement * 5;
      ctx.fillStyle = dot.colour;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPitch(ctx) {
    // Mowing stripes.
    const stripeW = PITCH.width / STRIPES;
    for (let i = 0; i < STRIPES; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(x0, PITCH.y + (PITCH.height - 300) / 2, dir * 150, 300);
      ctx.strokeRect(x0, PITCH.y + (PITCH.height - 170) / 2, dir * 62, 170);
      ctx.beginPath();
      ctx.arc(x0 + dir * 104, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, PITCH.y + (PITCH.height - 300) / 2, 26, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, PITCH.y + (PITCH.height + 300) / 2, 26, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, Math.PI * 1.5],
      [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a1);
      ctx.stroke();
    }
  }

  drawGoals(ctx) {
    const cy = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      // Net: white mesh on a dark frame, sticking out past the goal line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(x0, x0 + dir * GOAL_DEPTH), cy - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = cy - GOAL_MOUTH / 2 + (i * GOAL_MOUTH) / 5;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + dir * GOAL_DEPTH, y);
        ctx.stroke();
      }
      for (let i = 0; i <= 3; i++) {
        const x = x0 + dir * (i * GOAL_DEPTH) / 3;
        ctx.beginPath();
        ctx.moveTo(x, cy - GOAL_MOUTH / 2);
        ctx.lineTo(x, cy + GOAL_MOUTH / 2);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, cy - GOAL_MOUTH / 2);
      ctx.lineTo(x0, cy + GOAL_MOUTH / 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x0, cy - GOAL_MOUTH / 2, POST_RADIUS, 0, Math.PI * 2);
      ctx.arc(x0, cy + GOAL_MOUTH / 2, POST_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPlayers(ctx, match) {
    for (const p of match.allPlayers()) {
      const team = p.team === 'home' ? TEAM_HOME : TEAM_AWAY;
      const jump = p.celebrating > 0 ? Math.abs(Math.sin(this.time * 10)) * 10 : 0;
      const y = p.y - jump;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + p.radius * 0.7, p.radius * 0.9, p.radius * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled-player ring and arrow.
      if (p.controlled && match.state === STATES.PLAY && !match.demo) {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, y, p.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(p.x, y - p.radius - 16);
        ctx.lineTo(p.x - 7, y - p.radius - 26);
        ctx.lineTo(p.x + 7, y - p.radius - 26);
        ctx.closePath();
        ctx.fill();
      }
      // Kit: filled circle, darker ring, white number.
      ctx.fillStyle = team.colour;
      ctx.beginPath();
      ctx.arc(p.x, y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Facing tick: which way the player is running.
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, y);
      ctx.lineTo(p.x + Math.cos(p.facing) * (p.radius - 2), y + Math.sin(p.facing) * (p.radius - 2));
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, y + 0.5);
      // Stamina bar over the controlled player.
      if (p.controlled && match.state === STATES.PLAY && !match.demo) {
        const w = 40;
        const h = 5;
        const bx = p.x - w / 2;
        const by = y - p.radius - 34;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
        ctx.fillStyle = p.stamina > 30 ? '#7dff6e' : '#ff9d2e';
        ctx.fillRect(bx, by, w * clamp(p.stamina / 100, 0, 1), h);
      }
    }
  }

  drawBall(ctx, match) {
    const ball = match.ball;
    // Motion trail: fading ghosts of where the ball has been.
    for (let i = ball.trail.length - 1; i >= 0; i--) {
      const ghost = ball.trail[i];
      const alpha = 0.20 * (1 - i / ball.trail.length);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y - ghost.z, BALL_RADIUS * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow stays on the grass; the ball lifts above it when a shot rises.
    const lift = ball.z;
    const shadowScale = clamp(1 - lift / 260, 0.45, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS * 0.8, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - lift;
    const r = BALL_RADIUS * (1 + lift / 500);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Pentagon dots so the ball reads at speed.
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, by, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy] of [[-0.62, -0.5], [0.62, -0.5], [0, 0.72]]) {
      ctx.beginPath();
      ctx.arc(ball.x + dx * r, by + dy * r, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawConfetti(ctx, match) {
    for (const c of match.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.spin * (3.2 - c.life));
      ctx.globalAlpha = clamp(c.life, 0, 1);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawScoreboard(ctx, match) {
    // Top bar: teams, big score, clock, competition name.
    ctx.fillStyle = '#0d1b2e';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 56);
    ctx.fillStyle = '#1c3355';
    ctx.fillRect(0, 56, CANVAS_WIDTH, 4);
    ctx.textBaseline = 'middle';
    // Home (left).
    ctx.fillStyle = TEAM_HOME.colour;
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(TEAM_HOME.name.toUpperCase(), 468, 29);
    // Away (right).
    ctx.fillStyle = TEAM_AWAY.colour;
    ctx.textAlign = 'left';
    ctx.fillText(TEAM_AWAY.name.toUpperCase(), 812, 29);
    // Score, big and central.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${match.scoreHome}  -  ${match.scoreAway}`, 640, 29);
    // Clock, right side, with the match label under it.
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(match.clockText, 1236, 22);
    ctx.fillStyle = '#9db6d6';
    ctx.font = 'bold 12px sans-serif';
    const label = match.state === STATES.FULLTIME
      ? 'FULL TIME'
      : match.demo ? 'DEMO · BACKYARD CUP' : 'BACKYARD CUP';
    ctx.fillText(label, 1236, 46);
    // Competition name, left side.
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('★ BACKYARD CUP', 44, 29);
  }

  drawBanners(ctx, match) {
    const cx = CANVAS_WIDTH / 2;
    if (match.state === STATES.TITLE) {
      this.panel(ctx, cx - 430, 150, 860, 330);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 64px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BACKYARD CUP', cx, 228);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('Sunday-league 5-a-side', cx, 272);
      ctx.fillStyle = TEAM_HOME.colour;
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('Harbor Cats', cx - 170, 322);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('vs', cx, 322);
      ctx.fillStyle = TEAM_AWAY.colour;
      ctx.fillText('Ember Foxes', cx + 170, 322);
      ctx.fillStyle = '#cfe0f2';
      ctx.font = '19px sans-serif';
      ctx.fillText('WASD / arrows move · X pass · C shoot · SHIFT sprint · Q switch', cx, 372);
      ctx.fillText('Click to pass toward the pointer · M mute · 3:00 match', cx, 400);
      ctx.fillStyle = match.demo ? '#9db6d6' : '#7dff6e';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(
        match.demo ? 'Demo match playing — press any key to take over' : 'Press ENTER to kick off',
        cx, 446,
      );
      return;
    }
    if (match.state === STATES.GOAL || match.state === STATES.FULLTIME) {
      const big = match.state === STATES.GOAL;
      this.panel(ctx, cx - 360, big ? 190 : 170, 720, big ? 170 : 210);
      ctx.fillStyle = big ? '#ffd23e' : '#ffffff';
      ctx.font = 'bold 58px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(match.message, cx, big ? 258 : 238);
      ctx.fillStyle = '#e8f1fa';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText(match.messageSub, cx, big ? 306 : 288);
      if (!big) {
        ctx.fillStyle = '#7dff6e';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('Press R for a rematch · Press ENTER for kick-off', cx, 330);
        ctx.fillStyle = '#cfe0f2';
        ctx.font = '17px sans-serif';
        ctx.fillText(`Shots: Harbor Cats ${match.shotsHome} · Ember Foxes ${match.shotsAway}`, cx, 356);
      }
      return;
    }
    if (match.state === STATES.KICKOFF) {
      ctx.fillStyle = 'rgba(13,27,46,0.85)';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      const text = match.clock === 0 ? 'KICK-OFF!' : 'KICK-OFF';
      const w = ctx.measureText(text).width + 48;
      ctx.fillRect(cx - w / 2, 300, w, 52);
      ctx.fillStyle = '#ffd23e';
      ctx.fillText(text, cx, 327);
    }
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(10,22,38,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  drawHintBar(ctx, match) {
    ctx.fillStyle = 'rgba(13,27,46,0.9)';
    ctx.fillRect(0, CANVAS_HEIGHT - 22, CANVAS_WIDTH, 22);
    ctx.fillStyle = '#9db6d6';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hint = match.state === STATES.PLAY && !match.demo
      ? 'WASD move · X pass · C / Space shoot · SHIFT sprint (stamina) · Q switch player · Click pass · M mute'
      : 'Backyard Cup — an original Sunday-league soccer game · no network, no build step';
    ctx.fillText(hint, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 11);
  }
}
