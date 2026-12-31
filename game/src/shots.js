// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh match with scripted throws, so the frame
// is what a real game looks like and the same seed always gives the same
// frame. No stones are placed by hand: every stone on the ice was thrown,
// curled, swept and collided there by the physics.

import { STEP } from './config.js';
import { chooseAiShot } from './ai.js';
import { createWorld, PHASE_AIM, PHASE_END, PHASE_OVER, PHASE_SLIDE } from './world.js';
import { SCREEN_END, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Run the world until the current stone stops (or a step cap is hit). */
function runThrow(world, sweeping) {
  for (let i = 0; i < 60 * 30; i += 1) {
    world.step(STEP, sweeping);
    if (world.state.phase !== PHASE_SLIDE) break;
  }
}

/** Deliver one scripted shot for whoever is to throw. */
function scriptedThrow(world, random, aim, power, turn, sweep) {
  const state = world.state;
  if (state.phase !== PHASE_AIM) return;
  state.aim = aim;
  state.power = power;
  state.turn = turn;
  world.throwStone();
  runThrow(world, sweep);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world, random) {
  world.startMatch();
  if (name !== 'play' && name !== 'end') {
    // Title scene: two draws have already been played, stones sit in the
    // house, a brush trail crosses the ice.
    scriptedThrow(world, random, -18, 50, 1, true);
    scriptedThrow(world, random, 22, 52, -1, true);
    world.state.phase = 'title';
    world.state.message = 'A full curling match — press Space to start';
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // Mid-match, End 2: five stones thrown, three in the house, one guard
    // in front, both teams represented, RED to throw with the hammer.
    // Swept draws use a lighter weight so the sweep carries them in.
    scriptedThrow(world, random, -14, 50, 1, true);
    scriptedThrow(world, random, 30, 88, -1, false);
    scriptedThrow(world, random, 8, 52, 1, true);
    scriptedThrow(world, random, -42, 48, -1, false);
    scriptedThrow(world, random, 18, 50, 1, true);
    // Leave the scene in aim phase, RED aiming at the house.
    world.state.aim = -10;
    world.state.power = 58;
    world.state.message = 'RED to throw — draw for the button, sweep to carry it';
    return { screen: SCREEN_PLAY };
  }
  // End scene: play a whole end out with the AI's own shot choices, then
  // show the end score panel over the finished house.
  for (let i = 0; i < 8; i += 1) {
    const state = world.state;
    if (state.phase !== PHASE_AIM) break;
    const shot = chooseAiShot(state, random);
    state.aim = shot.aim;
    state.power = shot.power;
    state.turn = shot.turn;
    world.throwStone();
    runThrow(world, shot.sweep);
    if (state.phase === PHASE_END || state.phase === PHASE_OVER) break;
  }
  if (world.state.phase === PHASE_END) return { screen: SCREEN_END };
  return { screen: world.state.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY };
}

export { PHASE_AIM, PHASE_END, PHASE_OVER };
