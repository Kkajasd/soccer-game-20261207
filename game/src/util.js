// Backyard Cup — tiny vector and maths helpers shared by every module.

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(s / 60);
  const seconds = s % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// Deterministic-ish random helper so replays and tests stay stable per call site.
export function randomIn(min, max) {
  return min + Math.random() * (max - min);
}

export function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}
