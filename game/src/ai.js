// The AI skip: picks a shot from the state of the sheet, the same way a
// club player would. Behind: draw to the button. Ahead with an enemy stone
// to hit: take it out. A guard in front when the house is empty. Every
// choice carries a little noise, so the AI is beatable but never silly.

import { HOUSE, SHOT } from './config.js';
import { distanceToTee, stoneOnSheet } from './physics.js';
import { scoreEnd, stonesInHouse } from './scoring.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Aim offset (pixels of lateral shift at the tee) for a draw to a point. */
function aimForPoint(targetY, noise) {
  return clamp(targetY - HOUSE.y + noise, -130, 130);
}

/**
 * Choose the AI's shot. Returns { aim, power, turn, sweep, label } where
 * aim is the lateral offset at the tee, power is 0..100, and sweep says
 * whether to sweep while the stone slides.
 */
export function chooseAiShot(state, random) {
  const me = state.currentTeam;
  const foe = me === 'red' ? 'yellow' : 'red';
  const noise = (random() - 0.5) * 20;
  const turn = random() < 0.5 ? 1 : -1;
  const result = scoreEnd(state.stones);
  const myHouse = stonesInHouse(state.stones, me);
  const foeHouse = stonesInHouse(state.stones, foe);
  const myBest = myHouse.length ? distanceToTee(myHouse[0]) : Infinity;
  const foeBest = foeHouse.length ? distanceToTee(foeHouse[0]) : Infinity;

  // Ahead and the enemy is sitting shot: hit it out.
  if (result.scorer === me && foeHouse.length > 0 && foeBest < HOUSE.outer) {
    const target = foeHouse[0];
    return {
      aim: aimForPoint(target.y, noise * 0.5),
      power: SHOT.takeoutPower + (random() - 0.5) * 6,
      turn,
      sweep: false,
      label: 'Take-out!',
    };
  }
  // Behind: draw to the button, or freeze onto the enemy's best stone.
  if (result.scorer === foe || (foeHouse.length > 0 && foeBest < myBest)) {
    if (foeHouse.length > 0 && random() < 0.45) {
      const target = foeHouse[0];
      return {
        aim: aimForPoint(target.y, noise * 0.4),
        power: SHOT.drawPower - 2 + (random() - 0.5) * 4,
        turn,
        sweep: true,
        label: 'Freeze on it',
      };
    }
    return {
      aim: aimForPoint(HOUSE.y, noise),
      power: SHOT.drawPower + (random() - 0.5) * 5,
      turn,
      sweep: true,
      label: 'Draw to the button',
    };
  }
  // Empty house early in the end: put a guard up in front of the rings.
  if (state.shotNumber <= 2 && myHouse.length === 0 && foeHouse.length === 0) {
    return {
      aim: aimForPoint(HOUSE.y + (random() < 0.5 ? -70 : 70), noise),
      power: SHOT.guardPower + (random() - 0.5) * 4,
      turn,
      sweep: false,
      label: 'Guard up front',
    };
  }
  // Otherwise draw for the button.
  return {
    aim: aimForPoint(HOUSE.y, noise),
    power: SHOT.drawPower + (random() - 0.5) * 5,
    turn,
    sweep: random() < 0.5,
    label: 'Draw to the button',
  };
}

/** Where a stone on the sheet is: used to keep AI aims inside the sheet. */
export function stoneIsPlayable(stone) {
  return stone.active && stoneOnSheet(stone);
}
