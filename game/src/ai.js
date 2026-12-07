// Backyard Cup — the brains: pressing, shape, passing, dribbling and shooting.
// The same code drives the away team, the home team's off-ball mates, and both
// sides in demo (attract) mode. Decisions are cheap and run every frame.

import { FORMATION, GOAL_MOUTH, PITCH, SPRINT_SPEED, WALK_SPEED } from './config.js';
import { clamp, distance } from './util.js';

function goalCentreX(team) {
  // The goal the team attacks: home attacks right, away attacks left.
  return team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

function goalCentreY() {
  return PITCH.y + PITCH.height / 2;
}

// Where a player should stand when their team does not have the ball, in
// pitch fractions that shift with the ball so the shape stays compact.
export function shapeSpot(player, ball, hasPossession) {
  const spot = FORMATION[player.index];
  const attackRight = player.team === 'home';
  const fx = attackRight ? spot.x : 1 - spot.x;
  // The whole shape slides toward the ball: defending teams drop deeper.
  const shift = hasPossession ? 0.10 : -0.06;
  const ballPull = (ball.x - (PITCH.x + PITCH.width / 2)) / PITCH.width;
  const x = PITCH.x + clamp(fx + shift + ballPull * 0.16, 0.05, 0.95) * PITCH.width;
  const y = PITCH.y + (spot.y * 0.72 + (ball.y - PITCH.y) / PITCH.height * 0.28) * PITCH.height;
  return { x, y };
}

// The open teammate most worth passing to: ahead of the carrier, in space.
export function bestPassTarget(carrier, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  const attackX = goalCentreX(carrier.team);
  for (const mate of teammates) {
    if (mate === carrier || mate.isGoalkeeper) continue;
    const forward = (mate.x - carrier.x) * (attackX > carrier.x ? 1 : -1);
    let nearestOpponent = Infinity;
    for (const opp of opponents) {
      nearestOpponent = Math.min(nearestOpponent, opp.distanceTo(mate.x, mate.y));
    }
    const score = forward * 1.4 + nearestOpponent - carrier.distanceTo(mate.x, mate.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// One AI tick for a single outfielder. `actions` is the match's callback bag:
// { passTo(player), shoot(player), dribbleToward(player, x, y) }.
export function aiOutfielder(player, ball, teammates, opponents, actions, dt) {
  const hasBall = ball.owner === player;
  const myTeamHasBall = ball.owner && ball.owner.team === player.team;

  if (hasBall) {
    const gx = goalCentreX(player.team);
    const gy = goalCentreY();
    const distGoal = distance(player.x, player.y, gx, gy);
    const presser = nearestOpponent(player, opponents);
    const pressDist = presser ? presser.distanceTo(player.x, player.y) : Infinity;

    if (distGoal < 270 && Math.abs(player.y - gy) < GOAL_MOUTH * 1.1) {
      actions.shoot(player); // in range and central: have a go
      return;
    }
    if (pressDist < 46) {
      const target = bestPassTarget(player, teammates, opponents);
      if (target) {
        actions.passTo(player, target);
        return;
      }
    }
    // Dribble upfield, bending away from the nearest presser.
    let aimX = gx;
    let aimY = gy + (player.y < gy ? -40 : 40);
    if (presser && pressDist < 90) {
      const away = Math.atan2(player.y - presser.y, player.x - presser.x);
      aimX = player.x + Math.cos(away) * 120 + (gx - player.x) * 0.4;
      aimY = player.y + Math.sin(away) * 120;
    }
    player.stepToward(aimX, clamp(aimY, PITCH.y + 30, PITCH.y + PITCH.height - 30), SPRINT_SPEED * 0.82, dt);
    return;
  }

  if (myTeamHasBall) {
    // Off the ball: push into space ahead of the carrier, ready for a pass.
    const spot = shapeSpot(player, ball, true);
    const aheadX = spot.x + (player.team === 'home' ? 60 : -60);
    player.stepToward(aheadX, spot.y, WALK_SPEED * 0.95, dt);
    return;
  }

  // Defending: the nearest outfielder presses the carrier, the rest hold shape.
  const carrier = ball.owner;
  const iAmPresser = carrier && nearestOutfielderToBall(teammates, ball) === player;
  if (iAmPresser && carrier) {
    player.pressure = 1;
    // Press hard but hold a boot's length off: standing inside the carrier
    // hides both players and the ball from the screenshot.
    if (player.distanceTo(carrier.x, carrier.y) > 30) {
      player.stepToward(carrier.x, carrier.y, SPRINT_SPEED * 0.9, dt);
    } else {
      player.facing = Math.atan2(carrier.y - player.y, carrier.x - player.x);
    }
  } else {
    player.pressure = 0;
    const spot = shapeSpot(player, ball, false);
    player.stepToward(spot.x, spot.y, WALK_SPEED * 0.9, dt);
  }
}

function nearestOpponent(player, opponents) {
  let best = null;
  let bestD = Infinity;
  for (const opp of opponents) {
    const d = opp.distanceTo(player.x, player.y);
    if (d < bestD) {
      bestD = d;
      best = opp;
    }
  }
  return best;
}

function nearestOutfielderToBall(teammates, ball) {
  let best = null;
  let bestD = Infinity;
  for (const mate of teammates) {
    if (mate.isGoalkeeper) continue;
    const d = mate.distanceTo(ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = mate;
    }
  }
  return best;
}

// When the ball is loose, the nearest outfielder on each side chases it.
export function chaseLooseBall(player, ball, teammates, dt) {
  const iAmChaser = nearestOutfielderToBall(teammates, ball) === player;
  if (iAmChaser) {
    player.stepToward(ball.x, ball.y, SPRINT_SPEED * 0.92, dt);
  } else {
    const spot = shapeSpot(player, ball, false);
    player.stepToward(spot.x, spot.y, WALK_SPEED * 0.9, dt);
  }
}
