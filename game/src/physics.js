// Sliding physics only: no drawing, no browser, no game rules in here.
// A stone slides with friction and curl; sweeping lowers both, so a swept
// stone runs further and straighter. Stones collide elastically and can be
// knocked out of the sheet. All speeds are px/s, all positions are pixels.

import { HOUSE, PHYSICS, SHEET, STONE } from './config.js';

/** Is the stone still on the sheet (inside the side lines and back line)? */
export function stoneOnSheet(stone) {
  return (
    stone.x > SHEET.left + STONE.radius &&
    stone.x < SHEET.right - STONE.radius &&
    stone.y > SHEET.top + STONE.radius &&
    stone.y < SHEET.bottom - STONE.radius
  );
}

/** Distance from a stone's centre to the tee (the button). */
export function distanceToTee(stone) {
  const dx = stone.x - HOUSE.x;
  const dy = stone.y - HOUSE.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Advance one sliding stone one fixed step. `turn` is -1, 0 or 1. */
export function stepStone(stone, dt, sweeping, turn) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= 0) return;
  // Curl only bites while the stone is moving: a sideways push that grows
  // as the stone slows, so the line bends late, like a real curling stone.
  const curlNow = PHYSICS.curl * (sweeping ? PHYSICS.sweepCurl : 1) * (turn || 0);
  const curlFactor = Math.min(1, 240 / Math.max(speed, 60));
  stone.vy += curlNow * curlFactor * dt;
  // Friction acts against the direction of travel.
  const friction = PHYSICS.friction * (sweeping ? PHYSICS.sweepFriction : 1);
  const after = Math.hypot(stone.vx, stone.vy);
  const newSpeed = Math.max(0, after - friction * dt);
  if (newSpeed === 0) {
    stone.vx = 0;
    stone.vy = 0;
  } else {
    stone.vx = (stone.vx / after) * newSpeed;
    stone.vy = (stone.vy / after) * newSpeed;
  }
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  if (Math.hypot(stone.vx, stone.vy) < PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
  }
}

/** Resolve a collision between two stones, if they overlap. */
export function collideStones(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE.radius * 2;
  if (dist === 0 || dist >= min) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  // Push the stones apart so they never rest overlapped.
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  // Elastic collision of equal masses along the line of centres.
  const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relative >= 0) return true;
  const impulse = (-(1 + PHYSICS.restitution) * relative) / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  return true;
}

/**
 * Step every moving stone, resolve every pair collision, and return the
 * stones that left the sheet this step (knocked out or slid out).
 */
export function stepStones(stones, dt, sweeping, turn, movingId) {
  const out = [];
  for (const stone of stones) {
    if (!stone.active || (stone.vx === 0 && stone.vy === 0)) continue;
    // Only the delivered stone curls; stones it hits slide straight.
    const isDelivered = stone.id === movingId;
    stepStone(stone, dt, sweeping && isDelivered, isDelivered ? turn : 0);
    if (!stoneOnSheet(stone)) {
      stone.active = false;
      out.push(stone);
    }
  }
  for (let i = 0; i < stones.length; i += 1) {
    for (let j = i + 1; j < stones.length; j += 1) {
      const a = stones[i];
      const b = stones[j];
      if (!a.active || !b.active) continue;
      if (a.vx === 0 && a.vy === 0 && b.vx === 0 && b.vy === 0) continue;
      collideStones(a, b);
    }
  }
  return out;
}

/** True when no stone on the sheet is still moving. */
export function allStopped(stones) {
  return stones.every((stone) => !stone.active || (stone.vx === 0 && stone.vy === 0));
}
