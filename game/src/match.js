// Backyard Cup — the match: state machine, score, clock, passing, shooting,
// tackles, celebrations and the crowd's mood. The renderer only draws what
// this object holds, so a screenshot always shows the real match state.

import {
  BALL_RADIUS, DRIBBLE_KICK, FULLTIME_PAUSE, GOAL_MOUTH, GOAL_PAUSE,
  KICKOFF_PAUSE, MATCH_SECONDS, PASS_SPEED, PITCH, SHOT_SPEED,
  STAMINA_SHOOT_COST,
} from './config.js';
import { Ball } from './physics.js';
import { Player, nearestOutfielder } from './players.js';
import { aiOutfielder, bestPassTarget, chaseLooseBall } from './ai.js';
import { clamp, distance, formatClock, randomIn } from './util.js';

export const STATES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

const CONFETTI_COLOURS = ['#ffd23e', '#0fb5a8', '#f2621d', '#ffffff', '#7ec8ff'];

export class Match {
  constructor(sounds) {
    this.sounds = sounds;
    this.ball = new Ball();
    this.home = [];
    this.away = [];
    for (let i = 0; i < 5; i++) {
      this.home.push(new Player('home', i, i + 1));
      this.away.push(new Player('away', i, i + 1));
    }
    this.state = STATES.TITLE;
    this.stateTimer = 0;
    this.clock = 0;
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.kickoffTeam = 'home';
    this.controlled = null;
    this.demo = false; // attract mode: both sides play themselves
    this.titleIdle = 0;
    this.lastScorer = null; // 'home' | 'away' | null
    this.goalScorerName = '';
    this.crowdExcitement = 0.25;
    this.confetti = [];
    this.passTarget = null;
    this.passTimer = 0;
    this.stealCooldown = 0;
    this.message = ''; // centre-screen banner text (GOAL!, FULL TIME, ...)
    this.messageSub = '';
    this.shotsHome = 0;
    this.shotsAway = 0;
    this.resetPositions('home');
  }

  get scoreText() {
    return `${this.scoreHome} - ${this.scoreAway}`;
  }

  get clockText() {
    return formatClock(this.clock);
  }

  allPlayers() {
    return [...this.home, ...this.away];
  }

  opponentsOf(team) {
    return team === 'home' ? this.away : this.home;
  }

  teammatesOf(team) {
    return team === 'home' ? this.home : this.away;
  }

  resetPositions(kickoffTeam) {
    this.kickoffTeam = kickoffTeam;
    for (const p of this.allPlayers()) p.placeAtHome(kickoffTeam);
    this.ball.reset(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    const striker = this.teammatesOf(kickoffTeam)[4];
    this.ball.owner = striker;
    striker.hasBall = true;
    this.passTarget = null;
    this.stealCooldown = 0.4;
    for (const p of this.allPlayers()) p.controlled = false;
    // The human starts on the ball when their team kicks off, otherwise on
    // the home outfielder nearest the ball.
    this.controlled = this.ball.owner && this.ball.owner.team === 'home'
      ? this.ball.owner
      : nearestOutfielder(this.home, this.ball.x, this.ball.y);
    if (this.controlled) this.controlled.controlled = true;
  }

  startMatch() {
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.clock = 0;
    this.shotsHome = 0;
    this.shotsAway = 0;
    this.demo = false;
    this.titleIdle = 0;
    this.message = '';
    this.messageSub = '';
    this.resetPositions('home');
    this.state = STATES.KICKOFF;
    this.stateTimer = KICKOFF_PAUSE;
    this.sounds.whistle(1);
  }

  startDemo() {
    this.demo = true;
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.clock = 0;
    this.message = '';
    this.resetPositions('home');
    this.state = STATES.KICKOFF;
    this.stateTimer = KICKOFF_PAUSE;
  }

  // ---- actions the AI and the human both call ----

  passTo(from, target) {
    if (this.ball.owner !== from) return;
    const lead = 0.28; // lead the receiver so the pass arrives at their feet
    const tx = target.x + (target.x - from.x) * 0.08;
    const ty = target.y + (target.y - from.y) * 0.08;
    const angle = Math.atan2(ty - from.y, tx - from.x);
    this.ball.kick(angle, PASS_SPEED, 40);
    this.ball.lastTouch = from;
    this.passTarget = target;
    this.passTimer = 1.1;
    this.stealCooldown = 0.25;
    from.hasBall = false;
    this.sounds.thump(0.8);
  }

  // Pass toward a point (mouse click): best teammate in that direction, or
  // a loose ball kicked straight at the point when nobody is there.
  passTowardPoint(from, x, y) {
    if (this.ball.owner !== from) return;
    const angle = Math.atan2(y - from.y, x - from.x);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.teammatesOf(from.team)) {
      if (mate === from || mate.isGoalkeeper) continue;
      const mateAngle = Math.atan2(mate.y - from.y, mate.x - from.x);
      let diff = Math.abs(mateAngle - angle);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff > 1.1) continue;
      const score = -diff * 120 + distance(from.x, from.y, mate.x, mate.y) * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best) this.passTo(from, best);
    else {
      this.ball.kick(angle, PASS_SPEED, 30);
      this.ball.lastTouch = from;
      from.hasBall = false;
      this.sounds.thump(0.8);
    }
  }

  shoot(player) {
    if (this.ball.owner !== player) return;
    const attackRight = player.team === 'home';
    const gx = attackRight ? PITCH.x + PITCH.width : PITCH.x;
    const gy = PITCH.y + PITCH.height / 2;
    // Aim inside the far post, bending with the shooter's position and a
    // little error when stamina is low: tired legs miss more.
    const tired = 1 - player.stamina / 100;
    const aimY = gy + clamp((player.y - gy) * 0.35, -GOAL_MOUTH / 2 + 14, GOAL_MOUTH / 2 - 14)
      + randomIn(-14, 14) * (0.4 + tired);
    const angle = Math.atan2(aimY - player.y, gx - player.x);
    const lift = randomIn(150, 260); // the shot rises off the grass
    this.ball.kick(angle, SHOT_SPEED, lift);
    this.ball.lastTouch = player;
    player.hasBall = false;
    player.stamina = Math.max(0, player.stamina - STAMINA_SHOOT_COST);
    this.stealCooldown = 0.3;
    if (player.team === 'home') this.shotsHome += 1;
    else this.shotsAway += 1;
    this.sounds.thump(1);
  }

  // ---- frame update ----

  update(dt, input) {
    this.titleIdle += dt;
    this.crowdExcitement = Math.max(0.22, this.crowdExcitement - dt * 0.12);
    this.updateConfetti(dt);

    if (this.state === STATES.TITLE) {
      // Attract mode: after a few idle seconds the teams play themselves.
      if (this.titleIdle > 6 && !this.demo) this.startDemo();
      if (this.demo) this.updatePlay(dt, null);
      return;
    }

    if (this.state === STATES.KICKOFF) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = STATES.PLAY;
        this.message = '';
      }
      return;
    }

    if (this.state === STATES.GOAL) {
      this.stateTimer -= dt;
      this.updateConfetti(dt);
      if (this.stateTimer <= 0) {
        this.resetPositions(this.lastScorer === 'home' ? 'away' : 'home');
        this.state = STATES.KICKOFF;
        this.stateTimer = KICKOFF_PAUSE;
        this.message = '';
        this.sounds.whistle(1);
      }
      return;
    }

    if (this.state === STATES.FULLTIME) {
      this.stateTimer -= dt;
      return;
    }

    // PLAY
    this.updatePlay(dt, input);
  }

  updatePlay(dt, input) {
    this.clock += dt;
    if (this.clock >= MATCH_SECONDS) {
      this.clock = MATCH_SECONDS;
      this.endMatch();
      return;
    }
    if (this.stealCooldown > 0) this.stealCooldown -= dt;
    if (this.passTimer > 0) {
      this.passTimer -= dt;
      if (this.passTimer <= 0) this.passTarget = null;
    }

    const humanPlaying = input !== null && !this.demo;
    if (humanPlaying) this.updateHuman(dt, input);

    // Everyone else: keepers hold their line, outfielders think.
    for (const p of this.allPlayers()) {
      if (p.isGoalkeeper) {
        p.goalkeeperHold(this.ball, dt);
        continue;
      }
      if (humanPlaying && p === this.controlled) continue;
      const teammates = this.teammatesOf(p.team);
      const opponents = this.opponentsOf(p.team);
      if (this.ball.owner === null) {
        chaseLooseBall(p, this.ball, teammates, dt);
      } else {
        aiOutfielder(p, this.ball, teammates, opponents, this.actionBag(), dt);
      }
    }

    this.updateBall(dt);
    this.resolveTouches();
    this.maybeAutoSwitch();
  }

  actionBag() {
    return {
      passTo: (from, target) => this.passTo(from, target),
      shoot: (player) => this.shoot(player),
    };
  }

  updateHuman(dt, input) {
    const p = this.controlled;
    if (!p) return;
    p.wantSprint = input.sprinting;
    const move = input.moveVector();
    p.stepVelocity(move.x, move.y, dt);
    p.controlled = true;

    if (this.ball.owner === p) {
      if (input.wasPressed('x')) {
        const target = bestPassTarget(p, this.teammatesOf('home'), this.away);
        if (target) this.passTo(p, target);
      }
      if (input.wasPressed('c') || input.wasPressed(' ')) this.shoot(p);
      if (input.clicked) this.passTowardPoint(p, input.clicked.x, input.clicked.y);
    } else {
      // Off the ball: a tap of X switches to the mate nearest the ball.
      if (input.wasPressed('x') || input.wasPressed('q')) {
        this.switchControl();
      }
      if (input.wasPressed('c') || input.wasPressed(' ')) {
        // Slide tackle: burst toward the ball to win it back.
        p.stepToward(this.ball.x, this.ball.y, 340, dt);
      }
    }
    if (input.wasPressed('q')) this.switchControl();
  }

  switchControl() {
    const next = nearestOutfielder(this.home, this.ball.x, this.ball.y);
    if (next && next !== this.controlled) {
      if (this.controlled) this.controlled.controlled = false;
      this.controlled = next;
      this.controlled.controlled = true;
    }
  }

  maybeAutoSwitch() {
    if (this.demo || !this.controlled) return;
    // When the home team wins the ball, control jumps to the mate nearest it.
    const homeHasIt = this.ball.owner && this.ball.owner.team === 'home';
    const loose = this.ball.owner === null;
    if ((homeHasIt && this.ball.owner !== this.controlled) || loose) {
      const next = nearestOutfielder(this.home, this.ball.x, this.ball.y);
      if (next && next !== this.controlled) {
        this.controlled.controlled = false;
        this.controlled = next;
        this.controlled.controlled = true;
      }
    }
  }

  updateBall(dt) {
    const result = this.ball.update(dt);
    if (result === 'home-goal') this.onGoal('home');
    else if (result === 'away-goal') this.onGoal('away');
  }

  // First touch on a loose ball: trap it if it is slow or meant for you,
  // otherwise it deflects off your foot. Goalkeepers smother fast shots.
  resolveTouches() {
    const ball = this.ball;
    if (ball.owner || this.state !== STATES.PLAY) return;
    if (ball.z > 26) return; // still in the air: nobody traps it yet
    for (const p of this.allPlayers()) {
      const d = p.distanceTo(ball.x, ball.y);
      if (d > p.radius + BALL_RADIUS + 2) continue;
      if (this.stealCooldown > 0 && ball.lastTouch && ball.lastTouch.team === p.team) continue;
      const fast = ball.speed > 430;
      if (fast && !p.isGoalkeeper) {
        // A hard ball bounces off an outfielder's foot instead of sticking.
        ball.vx *= -0.25;
        ball.vy *= -0.25;
        ball.lastTouch = p;
        this.sounds.thump(0.5);
        continue;
      }
      // Trap it: the ball is yours now.
      if (p.isGoalkeeper && fast) {
        ball.vx = 0;
        ball.vy = 0;
        this.sounds.thump(0.9);
      }
      ball.owner = p;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      ball.vz = 0;
      p.hasBall = true;
      ball.lastTouch = p;
      this.stealCooldown = 0.35;
      return;
    }
  }

  onGoal(team) {
    if (team === 'home') this.scoreHome += 1;
    else this.scoreAway += 1;
    this.lastScorer = team;
    const scorer = this.ball.lastTouch;
    this.goalScorerName = scorer
      ? `${scorer.team === 'home' ? 'Harbor Cats' : 'Ember Foxes'} #${scorer.number}`
      : '';
    const side = team === 'home' ? 'right' : 'left';
    this.ball.freezeInNet(side);
    this.ball.owner = null;
    this.state = STATES.GOAL;
    this.stateTimer = GOAL_PAUSE;
    this.message = 'GOAL!';
    this.messageSub = `${this.goalScorerName} scores — ${this.scoreText}`;
    this.crowdExcitement = 1;
    this.burstConfetti();
    for (const p of this.teammatesOf(team)) p.celebrating = GOAL_PAUSE;
    this.sounds.cheer();
    this.sounds.whistle(1);
  }

  endMatch() {
    this.state = STATES.FULLTIME;
    this.stateTimer = FULLTIME_PAUSE;
    this.ball.owner = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    let result;
    if (this.scoreHome > this.scoreAway) result = 'Harbor Cats win the Backyard Cup!';
    else if (this.scoreAway > this.scoreHome) result = 'Ember Foxes win the Backyard Cup!';
    else result = 'All square — honours shared in the Backyard Cup!';
    this.message = 'FULL TIME';
    this.messageSub = `${this.scoreText}  ·  ${result}`;
    this.sounds.whistle(3);
    this.crowdExcitement = 0.8;
    this.burstConfetti();
  }

  burstConfetti() {
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: PITCH.x + Math.random() * PITCH.width,
        y: PITCH.y + Math.random() * PITCH.height * 0.5,
        vx: randomIn(-60, 60),
        vy: randomIn(20, 120),
        colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
        size: randomIn(3, 7),
        life: randomIn(1.6, 3.2),
        spin: randomIn(-4, 4),
      });
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 60 * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < PITCH.y + PITCH.height + 40);
  }

  // ---- debug / screenshot staging: real match functions, driven by the
  // screenshot script so each picture shows a genuine moment of play. ----
  debugPlaceBallForShot() {
    const striker = this.home[4];
    const gx = PITCH.x + PITCH.width;
    const gy = PITCH.y + PITCH.height / 2;
    striker.x = gx - 300;
    striker.y = gy + 26;
    this.ball.owner = striker;
    striker.hasBall = true;
    this.ball.x = gx - 262;
    this.ball.y = gy + 18;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    for (const p of this.allPlayers()) p.controlled = false;
    this.controlled = striker;
    striker.controlled = true;
    this.state = STATES.PLAY;
    this.shoot(striker);
  }

  debugPlaceBallForGoal() {
    const gx = PITCH.x + PITCH.width;
    const gy = PITCH.y + PITCH.height / 2;
    this.ball.owner = null;
    // Low, hard and near the post: past the keeper's reach, into the net.
    this.ball.x = gx - 45;
    this.ball.y = gy + 55;
    this.ball.vx = 750;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.state = STATES.PLAY;
  }

  debugSetClock(seconds) {
    this.clock = clamp(seconds, 0, MATCH_SECONDS);
  }

  debugSetScore(home, away) {
    this.scoreHome = home;
    this.scoreAway = away;
  }
}
