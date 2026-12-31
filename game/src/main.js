// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused, end-of-end and match-over screens. RED is
// the player; YELLOW is the AI skip, which picks its own shot and sweeps it.
//
// ?seed=N fixes the random pattern. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { chooseAiShot } from './ai.js';
import { createWorld, PHASE_AIM, PHASE_END, PHASE_OVER, PHASE_SLIDE, PHASE_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_NEXT, ACTION_PAUSE, ACTION_THROW, ACTION_TURN, createInput } from './input.js';
import { createRenderer, SCREEN_END, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const AI_THINK_MS = 650;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);

function stonesLeftNow() {
  return { red: world.stonesLeft('red'), yellow: world.stonesLeft('yellow') };
}

function runShot(name) {
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, stonesLeftNow());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toField);
  window.__world = world;
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let aiTimer = 0;
  let aiShot = null;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.startMatch();
    screen = SCREEN_PLAY;
    announce('Match started. Red to throw, yellow is the AI.');
  }

  function handleActions() {
    const actions = input.takeActions();
    const powerDelta = input.takePowerDelta();
    if (powerDelta !== 0 && world.state.phase === PHASE_AIM) {
      world.state.power = input.setPower(world.state.power + powerDelta);
    }
    if (actions & ACTION_TURN && world.state.phase === PHASE_AIM) {
      world.state.turn = -world.state.turn;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) startMatch();
    else if (screen === SCREEN_OVER && (actions & ACTION_CONFIRM)) startMatch();
    else if (screen === SCREEN_END && (actions & (ACTION_CONFIRM | ACTION_NEXT))) {
      if (world.nextEnd()) {
        screen = world.state.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY;
        announce(world.state.message);
      }
    } else if (screen === SCREEN_PLAY && world.state.phase === PHASE_AIM) {
      if (world.state.currentTeam === 'red' && (actions & ACTION_THROW)) {
        world.throwStone();
        announce(world.state.message);
      }
    }
  }

  function step() {
    const state = world.state;
    if (screen === SCREEN_TITLE) return;
    // The AI skip thinks briefly, then delivers its chosen shot.
    if (screen === SCREEN_PLAY && state.phase === PHASE_AIM && state.currentTeam === 'yellow') {
      aiTimer += STEP * 1000;
      if (aiShot === null && aiTimer > AI_THINK_MS) {
        aiShot = chooseAiShot(state, random);
        world.aiThrow(aiShot);
        aiShot = null;
        aiTimer = 0;
        announce(state.message);
      }
      return;
    }
    if (state.phase === PHASE_SLIDE) {
      const events = world.step(STEP, input.sweeping());
      if (events) announce(state.message);
      if (state.phase === PHASE_END) {
        screen = SCREEN_END;
        aiTimer = 0;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Mouse aim follows the pointer while RED is aiming.
    if (screen === SCREEN_PLAY && world.state.phase === PHASE_AIM && world.state.currentTeam === 'red') {
      world.state.aim = input.aimFromMouse();
    }
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, stonesLeftNow());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // DOM controls below the canvas (throw / turn / next-end buttons).
  const throwButton = document.getElementById('throw');
  if (throwButton) throwButton.addEventListener('click', () => input.queueThrow());
  const turnButton = document.getElementById('turn');
  if (turnButton) turnButton.addEventListener('click', () => input.queueTurn());
  const nextButton = document.getElementById('next');
  if (nextButton) nextButton.addEventListener('click', () => input.queueNext());

  announce('Hammer and Pebble curling. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
