// Backyard Cup — shared tuning numbers and team definitions.
// One place for every magic number so the rest of the game reads cleanly.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch sits between the scoreboard strip (top) and the hint strip (bottom).
export const PITCH = { x: 40, y: 76, width: 1200, height: 560 };
export const GOAL_MOUTH = 150; // height of the goal opening, centred on the pitch
export const GOAL_DEPTH = 26; // how far the net sticks out past the goal line
export const POST_RADIUS = 6;

export const MATCH_SECONDS = 180; // a 3:00 match, clock counts up to FULL TIME
export const KICKOFF_PAUSE = 0.9; // seconds the whistle holds before play resumes
export const GOAL_PAUSE = 2.8; // seconds the GOAL! banner stays up
export const FULLTIME_PAUSE = 1.2; // whistle-to-board delay at the end

export const BALL_RADIUS = 8;
export const BALL_FRICTION = 0.55; // per-second exponential damping
export const BALL_MAX_SPEED = 980;
export const PASS_SPEED = 560;
export const SHOT_SPEED = 820;
export const DRIBBLE_KICK = 300; // nudge the ball gets from a dribbling touch

export const PLAYER_RADIUS = 14;
export const WALK_SPEED = 175;
export const SPRINT_SPEED = 258;
export const SPRINT_DRAIN = 32; // stamina per second while sprinting
export const STAMINA_REGEN = 20; // stamina per second while not sprinting
export const STAMINA_SHOOT_COST = 6;
export const STAMINA_MIN_SPRINT = 12; // need this much to start a sprint

export const TEAM_HOME = {
  name: 'Harbor Cats',
  short: 'HAR',
  colour: '#0fb5a8',
  dark: '#0a7d75',
  trim: '#ffffff',
  attackRight: true,
};

export const TEAM_AWAY = {
  name: 'Ember Foxes',
  short: 'EMB',
  colour: '#f2621d',
  dark: '#b8430f',
  trim: '#ffe9d6',
  attackRight: false,
};

// 5-a-side formation spots, in pitch fractions (x along the attack, y across).
// Index 0 is the goalkeeper, the rest are outfielders.
export const FORMATION = [
  { x: 0.04, y: 0.5 }, // goalkeeper
  { x: 0.26, y: 0.24 }, // left back
  { x: 0.26, y: 0.76 }, // right back
  { x: 0.48, y: 0.5 }, // midfielder
  { x: 0.68, y: 0.5 }, // striker
];

export const CROWD_ROWS_TOP = 2;
export const CROWD_ROWS_BOTTOM = 2;
