// End scoring, curling rules: after the last stone of an end, only the
// team with a stone closest to the tee scores, one point for each of its
// stones that sits in the house and closer than the other team's closest.

import { HOUSE, STONE } from './config.js';
import { distanceToTee } from './physics.js';

/** Stones of one team that are in the house, nearest first. */
export function stonesInHouse(stones, team) {
  return stones
    .filter((stone) => stone.active && stone.team === team && distanceToTee(stone) <= HOUSE.outer + STONE.radius)
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
}

/**
 * Score one end. Returns { scorer, points, counted } where scorer is a
 * team key or null for a blank end, and counted lists the scoring stones.
 */
export function scoreEnd(stones) {
  const red = stonesInHouse(stones, 'red');
  const yellow = stonesInHouse(stones, 'yellow');
  if (red.length === 0 && yellow.length === 0) return { scorer: null, points: 0, counted: [] };
  if (red.length > 0 && yellow.length === 0) return { scorer: 'red', points: red.length, counted: red };
  if (yellow.length > 0 && red.length === 0) return { scorer: 'yellow', points: yellow.length, counted: yellow };
  const redBest = distanceToTee(red[0]);
  const yellowBest = distanceToTee(yellow[0]);
  if (redBest < yellowBest) {
    const counted = red.filter((stone) => distanceToTee(stone) < yellowBest);
    return { scorer: 'red', points: counted.length, counted };
  }
  const counted = yellow.filter((stone) => distanceToTee(stone) < redBest);
  return { scorer: 'yellow', points: counted.length, counted };
}

/** The team that holds the hammer next end: the team that did not score. */
export function nextHammer(lastScorer, currentHammer) {
  if (lastScorer === null) return currentHammer;
  return lastScorer === 'red' ? 'yellow' : 'red';
}
