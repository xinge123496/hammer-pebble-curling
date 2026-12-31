// The game's rules and state, with no drawing and no browser in it: ends,
// hammer, throw order, delivery, sweeping, hog-line rule, end scoring and
// the match result. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens. Nothing here allocates after createWorld returns.

import { GAME, HOUSE, SHEET, SHOT, STONE, TEAMS } from './config.js';
import { allStopped, distanceToTee, stepStones } from './physics.js';
import { nextHammer, scoreEnd } from './scoring.js';

export const EVENT_STONE_STOPPED = 1;
export const EVENT_END_SCORED = 2;
export const EVENT_GAME_OVER = 4;
export const EVENT_HOGGED = 8;

export const PHASE_TITLE = 'title';
export const PHASE_AIM = 'aim';
export const PHASE_SLIDE = 'slide';
export const PHASE_END = 'end';
export const PHASE_OVER = 'over';

function speedForPower(power) {
  const p = Math.min(SHOT.maxPower, Math.max(SHOT.minPower, power));
  return SHOT.minSpeed + ((SHOT.maxSpeed - SHOT.minSpeed) * p) / 100;
}

export function createWorld(random) {
  const state = {
    phase: PHASE_TITLE,
    end: 1,
    score: { red: 0, yellow: 0 },
    endScores: [],
    stones: [],
    thrownThisEnd: 0,
    currentTeam: 'red',
    hammerTeam: 'red',
    // Aim: lateral offset at the tee, in pixels; power 0..100; turn -1/1.
    aim: 0,
    power: SHOT.drawPower,
    turn: 1,
    sweeping: false,
    aiSweep: false,
    movingId: -1,
    trail: [],
    message: '',
    lastEndResult: null,
    winner: null,
    nextId: 1,
    delivered: { red: 0, yellow: 0 },
  };

  /** Who throws first in an end: the team without the hammer. */
  function firstThrower() {
    return state.hammerTeam === 'red' ? 'yellow' : 'red';
  }

  function startEnd() {
    state.stones = [];
    state.thrownThisEnd = 0;
    state.delivered = { red: 0, yellow: 0 };
    state.currentTeam = firstThrower();
    state.phase = PHASE_AIM;
    state.aim = 0;
    state.power = SHOT.drawPower;
    state.trail = [];
    state.lastEndResult = null;
    state.message = `${TEAMS[state.currentTeam].name} to throw — End ${state.end}`;
  }

  function reset() {
    state.phase = PHASE_TITLE;
    state.end = 1;
    state.score = { red: 0, yellow: 0 };
    state.endScores = [];
    state.stones = [];
    state.thrownThisEnd = 0;
    state.delivered = { red: 0, yellow: 0 };
    state.hammerTeam = 'red';
    state.currentTeam = 'yellow';
    state.aim = 0;
    state.power = SHOT.drawPower;
    state.turn = 1;
    state.sweeping = false;
    state.aiSweep = false;
    state.movingId = -1;
    state.trail = [];
    state.message = '';
    state.lastEndResult = null;
    state.winner = null;
    state.nextId = 1;
  }

  function startMatch() {
    reset();
    state.end = 1;
    startEnd();
    state.message = `End 1 — ${TEAMS[state.currentTeam].name} throws first, RED holds the hammer`;
  }

  /** Deliver the current team's stone with the current aim/power/turn. */
  function throwStone() {
    if (state.phase !== PHASE_AIM) return false;
    const speed = speedForPower(state.power);
    // Aim at the tee plus the lateral offset, from the hack: the initial
    // direction points at that spot, so the stone curls off the line.
    const targetY = HOUSE.y + state.aim;
    const dx = SHEET.teeX - SHEET.hackX;
    const dy = targetY - SHEET.centreY;
    const len = Math.hypot(dx, dy);
    const stone = {
      id: state.nextId,
      team: state.currentTeam,
      x: SHEET.hackX,
      y: SHEET.centreY,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      active: true,
    };
    state.nextId += 1;
    state.stones.push(stone);
    state.delivered[state.currentTeam] += 1;
    state.movingId = stone.id;
    state.phase = PHASE_SLIDE;
    state.trail = [];
    state.message = `${TEAMS[state.currentTeam].name} stone away — sweep to carry it further!`;
    return true;
  }

  /** Let the AI deliver: its chosen aim/power/turn become the current shot. */
  function aiThrow(shot) {
    state.aim = shot.aim;
    state.power = shot.power;
    state.turn = shot.turn;
    state.aiSweep = shot.sweep;
    state.message = `${TEAMS[state.currentTeam].name} (AI) — ${shot.label}`;
    return throwStone();
  }

  function finishSlide() {
    const moving = state.stones.find((stone) => stone.id === state.movingId);
    let events = EVENT_STONE_STOPPED;
    state.movingId = -1;
    state.sweeping = false;
    state.aiSweep = false;
    // Hog-line rule: a stone that stops short of the hog line is removed.
    if (moving && moving.active && moving.x < SHEET.hogX) {
      moving.active = false;
      state.message = `${TEAMS[moving.team].name} hogged it — short of the hog line, stone removed`;
      events |= EVENT_HOGGED;
    } else if (moving && moving.active) {
      const dist = Math.round(distanceToTee(moving));
      state.message = `${TEAMS[moving.team].name} stone rests ${dist} px from the button`;
    }
    state.thrownThisEnd += 1;
    if (state.thrownThisEnd >= GAME.stonesPerTeamPerEnd * 2) {
      const result = scoreEnd(state.stones);
      state.lastEndResult = result;
      state.endScores.push(result);
      if (result.scorer) state.score[result.scorer] += result.points;
      state.phase = PHASE_END;
      events |= EVENT_END_SCORED;
      state.message =
        result.scorer === null
          ? `End ${state.end} blank — no score`
          : `End ${state.end}: ${TEAMS[result.scorer].name} scores ${result.points}`;
    } else {
      state.currentTeam = state.currentTeam === 'red' ? 'yellow' : 'red';
      state.phase = PHASE_AIM;
      state.aim = 0;
      state.power = SHOT.drawPower;
      // The brush trail stays on the ice into the next aim, fading as the
      // next stone slides, so the last sweep is still visible.
    }
    return events;
  }

  function nextEnd() {
    if (state.phase !== PHASE_END) return false;
    if (state.end >= GAME.ends) {
      state.phase = PHASE_OVER;
      const { red, yellow } = state.score;
      state.winner = red === yellow ? 'draw' : red > yellow ? 'red' : 'yellow';
      state.message =
        state.winner === 'draw'
          ? 'A tied match!'
          : `${TEAMS[state.winner].name} wins the match!`;
      return true;
    }
    state.hammerTeam = nextHammer(state.lastEndResult ? state.lastEndResult.scorer : null, state.hammerTeam);
    state.end += 1;
    startEnd();
    return true;
  }

  /** One fixed step. Sweeping is read live while a stone slides. */
  function step(dt, sweeping) {
    let events = 0;
    if (state.phase !== PHASE_SLIDE) return events;
    const sweepNow = Boolean(sweeping || state.aiSweep);
    state.sweeping = sweepNow;
    const moving = state.stones.find((stone) => stone.id === state.movingId);
    if (moving && moving.active && sweepNow) {
      state.trail.push({ x: moving.x, y: moving.y, life: 1 });
    }
    for (const point of state.trail) point.life -= dt * 0.25;
    state.trail = state.trail.filter((point) => point.life > 0);
    stepStones(state.stones, dt, sweepNow, state.turn, state.movingId);
    if (allStopped(state.stones)) events |= finishSlide();
    return events;
  }

  /** Stones left to throw this end, per team. */
  function stonesLeft(team) {
    return Math.max(0, GAME.stonesPerTeamPerEnd - state.delivered[team]);
  }

  reset();
  return { state, reset, startMatch, startEnd, throwStone, aiThrow, nextEnd, step, stonesLeft, PHASE_TITLE };
}
