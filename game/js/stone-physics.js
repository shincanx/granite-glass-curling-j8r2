// Stone physics: pebbled-ice friction, spin curl that grows as the stone slows,
// elastic granite collisions, sweeping that carries the stone and holds its line.
import { SHEET } from './match-state.js';

export const ICE_FRICTION = 0.21;        // m/s^2 deceleration on keen ice
export const WEIGHT_ZONES = [
  { upTo: 18, label: 'GUARD', blurb: 'guard weight — stops in front of the house' },
  { upTo: 33, label: 'DRAW', blurb: 'draw weight — dies around the button' },
  { upTo: 47, label: 'NORMAL', blurb: 'normal hit weight — firm through the house' },
  { upTo: 70, label: 'TAKEOUT', blurb: 'takeout weight — removes and rolls' },
  { upTo: 101, label: 'PEEL', blurb: 'peel weight — clears guards, shooter leaves too' },
];
export function weightLabel(percent) {
  return WEIGHT_ZONES.find((z) => percent < z.upTo) || WEIGHT_ZONES.at(-1);
}
// Charge percent -> release speed. Draw (~26%) dies at the button; peel (~85%) flies.
export function releaseSpeedForWeight(percent) {
  return 2.0 + (percent / 100) * 4.2;
}
export function weightForSpeed(speed) {
  return Math.max(0, Math.min(100, ((speed - 2.0) / 4.2) * 100));
}
// Speed a stone needs at release to stop exactly at targetY (no sweeping).
export function speedToStopAt(targetY) {
  const distance = Math.max(0.5, targetY - SHEET.hackY);
  return Math.sqrt(2 * ICE_FRICTION * distance);
}

// Curl: lateral acceleration in the spin direction, small at speed, biting late.
export function curlAcceleration(stone) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 0.02) return 0;
  const lateBite = Math.max(0, 1.15 - speed / 3.4);
  return stone.spin * 0.016 * lateBite;
}

export function deliverStone(stone, aimX, weightPercent, spin) {
  const speed = releaseSpeedForWeight(weightPercent);
  // Aim line runs from the hack toward the broom at house depth.
  const dx = aimX - 0, dy = SHEET.houseY - SHEET.hackY;
  const len = Math.hypot(dx, dy);
  stone.x = 0; stone.y = SHEET.hackY;
  stone.vx = (dx / len) * speed; stone.vy = (dy / len) * speed;
  stone.spin = spin; stone.moving = true; stone.delivered = true;
  stone.touchedStone = false; stone.trail = [{ x: stone.x, y: stone.y }];
  return stone;
}

function resolveStoneCollision(a, b, events) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const minDist = SHEET.stoneRadius * 2;
  const dist = Math.hypot(dx, dy);
  if (dist === 0 || dist >= minDist) return;
  const nx = dx / dist, ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relNormal >= 0) return;
  const restitution = 0.92; // granite on granite: lively, near-elastic
  const impulse = (-(1 + restitution) * relNormal) / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = b.moving = true;
  a.touchedStone = b.touchedStone = true;
  const impact = Math.abs(relNormal);
  events.push({ type: 'collision', a, b, impact });
}

// Advance every moving stone. sweep = {intensity 0..1, stone} for the delivered stone.
export function stepStones(match, dt, sweep = { intensity: 0, stone: null }) {
  const events = [];
  const subSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / subSteps;
  for (let step = 0; step < subSteps; step++) {
    for (const stone of match.stones) {
      if (stone.removed || !stone.moving) continue;
      const speed = Math.hypot(stone.vx, stone.vy);
      if (speed < 0.015) { stone.vx = stone.vy = 0; stone.moving = false; continue; }
      const beingSwept = sweep.stone === stone && sweep.intensity > 0.03;
      const friction = ICE_FRICTION * (beingSwept ? 1 - 0.48 * sweep.intensity : 1);
      const decel = Math.min(speed, friction * h);
      stone.vx -= (stone.vx / speed) * decel;
      stone.vy -= (stone.vy / speed) * decel;
      // Sweeping also straightens: it melts the curl away and holds the line.
      const curl = curlAcceleration(stone) * (beingSwept ? 1 - 0.62 * sweep.intensity : 1);
      stone.vx += curl * h;
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      if (stone === sweep.stone || stone.delivered) {
        const last = stone.trail[stone.trail.length - 1];
        if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 0.09) {
          stone.trail.push({ x: stone.x, y: stone.y });
          if (stone.trail.length > 220) stone.trail.shift();
        }
      }
      // Out of play: side lines, back line, or rolled back out of the far end.
      if (Math.abs(stone.x) > SHEET.halfWidth + SHEET.stoneRadius ||
          stone.y > SHEET.backLineY + SHEET.stoneRadius || stone.y < 0.2) {
        stone.removed = true; stone.moving = false; stone.vx = stone.vy = 0;
        events.push({ type: 'out', stone });
      }
    }
    const live = match.stones.filter((s) => !s.removed);
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) resolveStoneCollision(live[i], live[j], events);
  }
  return events;
}

export function anyStoneMoving(match) {
  return match.stones.some((s) => !s.removed && s.moving);
}
// Hog-line rule: a delivered stone that stops short of the far hog without
// touching another stone is removed from play.
export function applyHogLineRule(stone) {
  if (!stone.removed && !stone.touchedStone &&
      stone.y + SHEET.stoneRadius < SHEET.farHogY) {
    stone.removed = true;
    return true;
  }
  return false;
}
// Predict the curling path for the aim line (no collisions), for the broom preview.
export function predictPath(aimX, weightPercent, spin) {
  const ghost = { x: 0, y: SHEET.hackY, vx: 0, vy: 0, spin, trail: [] };
  deliverStone(ghost, aimX, weightPercent, spin);
  const points = [];
  const fake = { stones: [ghost] };
  for (let i = 0; i < 2600 && ghost.moving && !ghost.removed; i++) {
    stepStones(fake, 1 / 120, { intensity: 0, stone: null });
    if (i % 14 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, restX: ghost.x, restY: ghost.y };
}
