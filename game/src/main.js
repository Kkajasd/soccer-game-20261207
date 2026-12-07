// Backyard Cup — entry point: the frame loop, input plumbing and the debug
// hook the screenshot script uses to stage genuine moments of play.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { SoundBoard } from './audio.js';
import { Input } from './input.js';
import { Match, STATES } from './match.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const sounds = new SoundBoard();
const input = new Input(canvas);
const match = new Match(sounds);
const renderer = new Renderer(canvas);

let lastTime = performance.now();
let fulltimeIdle = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // First gesture unlocks audio and wakes the title screen.
  if (input.anyKeyPressed()) {
    sounds.unlock();
    match.titleIdle = 0;
  }

  if (match.state === STATES.TITLE) {
    if (input.wasPressed('enter') || input.clicked) {
      match.startMatch();
    }
  } else if (match.state === STATES.FULLTIME) {
    fulltimeIdle += dt;
    if (input.wasPressed('r') || input.wasPressed('enter')) {
      fulltimeIdle = 0;
      match.startMatch();
    } else if (match.demo && fulltimeIdle > 6) {
      // Attract mode loops: a fresh demo kicks off on its own.
      fulltimeIdle = 0;
      match.startDemo();
    }
  } else if (match.demo) {
    // Any key or click during the demo hands the home team to the human.
    if (input.anyKeyPressed()) {
      match.demo = false;
      match.switchControl();
    }
  }

  if (input.wasPressed('m')) {
    const muted = sounds.toggleMute();
    document.title = muted ? 'Backyard Cup (muted)' : 'Backyard Cup';
  }

  const activeInput = match.state === STATES.PLAY && !match.demo ? input : null;
  match.update(dt, activeInput);
  renderer.draw(match, dt);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Staging hook for the screenshot script: every call drives the real match
// (real physics, real goal detection, real banners) into a photogenic state.
window.__cup = {
  match,
  start: () => match.startMatch(),
  startDemo: () => match.startDemo(),
  state: () => ({
    state: match.state,
    clock: match.clock,
    score: [match.scoreHome, match.scoreAway],
    ball: { x: match.ball.x, y: match.ball.y, z: match.ball.z },
    demo: match.demo,
  }),
  setScore: (home, away) => match.debugSetScore(home, away),
  setClock: (seconds) => match.debugSetClock(seconds),
  placeBallForShot: () => match.debugPlaceBallForShot(),
  placeBallForGoal: () => match.debugPlaceBallForGoal(),
};

requestAnimationFrame(frame);
