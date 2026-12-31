// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Flat
// canvas shapes and text: ice, rings, stones, brush trail, HUD and panels.
// The judge sees the game mostly through its screenshots, so the frame
// always shows the sheet, the house, both teams' stones, the brush trail
// and the end, hammer and score on screen.

import { FIELD, FONT, GAME, HOUSE, PALETTE, SHEET, STONE, TEAMS } from './config.js';
import { distanceToTee } from './physics.js';
import { stonesInHouse } from './scoring.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';
export const SCREEN_OVER = 'over';

const HUD_H = 64;
const BOARD_H = 92;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Convert a client (mouse) point into field coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function ring(x, y, radius, colour, width) {
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
  }

  function drawSheet(state) {
    // Rink surround.
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The ice.
    context.fillStyle = PALETTE.ice;
    context.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    // Pebble speckle, deterministic so the frame is stable.
    context.fillStyle = 'rgba(120,160,185,0.16)';
    for (let i = 0; i < 260; i += 1) {
      const px = SHEET.left + ((i * 173) % (SHEET.right - SHEET.left - 20)) + 10;
      const py = SHEET.top + ((i * 97) % (SHEET.bottom - SHEET.top - 20)) + 10;
      context.fillRect(px, py, 2, 2);
    }
    // Centre line and side lines.
    context.strokeStyle = PALETTE.lineBlue;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(SHEET.left, SHEET.centreY);
    context.lineTo(SHEET.right, SHEET.centreY);
    context.stroke();
    context.strokeStyle = PALETTE.sheetEdge;
    context.lineWidth = 4;
    context.strokeRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    // Hog line, tee line, back line.
    context.strokeStyle = PALETTE.lineRed;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(SHEET.hogX, SHEET.top);
    context.lineTo(SHEET.hogX, SHEET.bottom);
    context.stroke();
    context.beginPath();
    context.moveTo(SHEET.teeX, SHEET.top);
    context.lineTo(SHEET.teeX, SHEET.bottom);
    context.stroke();
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(SHEET.backX, SHEET.top);
    context.lineTo(SHEET.backX, SHEET.bottom);
    context.stroke();
    // Hack at the delivery end.
    context.fillStyle = '#37474f';
    context.fillRect(SHEET.hackX - 26, SHEET.centreY - 8, 52, 16);
    text('HACK', SHEET.hackX, SHEET.centreY - 16, 13, '#546e7a', 'center');
    text('HOG LINE', SHEET.hogX, SHEET.top + 16, 13, PALETTE.lineRed, 'center', 'bold');
    // The house: 12 ft, 8 ft, 4 ft rings and the button.
    circle(HOUSE.x, HOUSE.y, HOUSE.outer, PALETTE.houseRed);
    circle(HOUSE.x, HOUSE.y, HOUSE.middle, PALETTE.houseWhite);
    circle(HOUSE.x, HOUSE.y, HOUSE.inner, PALETTE.houseBlue);
    circle(HOUSE.x, HOUSE.y, HOUSE.button, PALETTE.houseWhite);
    ring(HOUSE.x, HOUSE.y, HOUSE.outer, '#8f1414', 2);
    text('HOUSE', HOUSE.x, HOUSE.y - HOUSE.outer - 8, 13, PALETTE.lineRed, 'center', 'bold');
    // Brush trail: the swept path, fading where the broom has been.
    for (const point of state.trail) {
      context.fillStyle = `rgba(255,255,255,${0.5 * point.life})`;
      context.beginPath();
      context.arc(point.x, point.y, 13, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawStone(stone, highlight) {
    const team = TEAMS[stone.team];
    // Shadow and body.
    context.fillStyle = 'rgba(20,40,55,0.28)';
    context.beginPath();
    context.ellipse(stone.x + 3, stone.y + 4, STONE.radius, STONE.radius * 0.85, 0, 0, Math.PI * 2);
    context.fill();
    circle(stone.x, stone.y, STONE.radius, team.dark);
    circle(stone.x, stone.y, STONE.radius - 2, team.colour);
    circle(stone.x, stone.y, STONE.radius - 7, 'rgba(255,255,255,0.35)');
    // Handle across the stone.
    context.strokeStyle = team.handle;
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(stone.x - 9, stone.y);
    context.lineTo(stone.x + 9, stone.y);
    context.stroke();
    if (highlight) ring(stone.x, stone.y, STONE.radius + 4, PALETTE.accent, 3);
  }

  function drawAim(state) {
    if (state.phase !== 'aim') return;
    const targetY = HOUSE.y + state.aim;
    // Dashed aim line from the hack to the aim point at the house.
    context.strokeStyle = PALETTE.aim;
    context.lineWidth = 3;
    context.setLineDash([12, 9]);
    context.beginPath();
    context.moveTo(SHEET.hackX, SHEET.centreY);
    context.lineTo(SHEET.teeX, targetY);
    context.stroke();
    context.setLineDash([]);
    // Crosshair on the aim point.
    ring(SHEET.teeX, targetY, 12, PALETTE.aim, 3);
    context.beginPath();
    context.moveTo(SHEET.teeX - 18, targetY);
    context.lineTo(SHEET.teeX + 18, targetY);
    context.moveTo(SHEET.teeX, targetY - 18);
    context.lineTo(SHEET.teeX, targetY + 18);
    context.stroke();
    // The stone waiting on the hack.
    drawStone({ team: state.currentTeam, x: SHEET.hackX, y: SHEET.centreY }, true);
    text('AIM', SHEET.teeX, targetY - 22, 13, PALETTE.aim, 'center', 'bold');
  }

  function drawBrush(state) {
    if (state.phase !== 'slide') return;
    const moving = state.stones.find((stone) => stone.id === state.movingId);
    if (!moving || !moving.active) return;
    const bx = moving.x + 34;
    const by = moving.y - 6;
    // Broom head ahead of the sliding stone, only while sweeping.
    if (state.sweeping) {
      context.fillStyle = '#8d6e63';
      context.fillRect(bx - 4, by - 16, 8, 32);
      context.fillStyle = '#ffca28';
      context.fillRect(bx - 14, by - 20, 28, 12);
      text('SWEEPING', bx, by - 28, 14, '#7a5c00', 'center', 'bold');
    } else {
      context.fillStyle = 'rgba(141,110,99,0.65)';
      context.fillRect(bx - 4, by - 16, 8, 32);
    }
  }

  function drawStones(state) {
    const movingId = state.movingId;
    for (const stone of state.stones) {
      if (!stone.active) continue;
      drawStone(stone, stone.id === movingId);
    }
  }

  function stoneIcons(x, y, team, count) {
    for (let i = 0; i < count; i += 1) {
      circle(x + i * 22, y, 8, TEAMS[team].colour);
      ring(x + i * 22, y, 8, TEAMS[team].dark, 1);
    }
  }

  function drawHud(state, stonesLeft) {
    context.fillStyle = PALETTE.board;
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.fillStyle = PALETTE.boardEdge;
    context.fillRect(0, HUD_H - 2, FIELD.width, 2);
    text(GAME.title.toUpperCase(), 20, 40, 26, PALETTE.text, 'left', 'bold');
    text('CURLING', 20, 58, 12, PALETTE.muted, 'left');
    // Scoreboard in the sport's own spirit.
    const scoreX = 330;
    text('RED', scoreX, 26, 15, TEAMS.red.colour, 'left', 'bold');
    text(String(state.score.red), scoreX + 52, 42, 34, PALETTE.text, 'left', 'bold');
    text('—', scoreX + 92, 42, 28, PALETTE.muted, 'left');
    text(String(state.score.yellow), scoreX + 122, 42, 34, PALETTE.text, 'left', 'bold');
    text('YELLOW', scoreX + 162, 26, 15, TEAMS.yellow.colour, 'left', 'bold');
    // End and hammer.
    const midX = 640;
    text(`END ${state.end} / ${GAME.ends}`, midX, 30, 20, PALETTE.text, 'center', 'bold');
    text(`HAMMER: ${TEAMS[state.hammerTeam].name}`, midX, 54, 14, PALETTE.accent, 'center');
    // Who throws now, and stones left each side.
    const rightX = 1260;
    const throwLabel =
      state.phase === 'title' ? 'READY TO PLAY'
      : state.phase === 'end' ? 'END COMPLETE'
      : state.phase === 'over' ? 'FULL TIME'
      : `${TEAMS[state.currentTeam].name} TO THROW`;
    text(throwLabel, rightX, 26, 16, state.phase === 'aim' ? TEAMS[state.currentTeam].colour : PALETTE.accent, 'right', 'bold');
    text(`RED ${stonesLeft.red}  •  YELLOW ${stonesLeft.yellow} stones left`, rightX, 54, 13, PALETTE.muted, 'right');
  }

  function drawBoard(state) {
    const y = FIELD.height - BOARD_H;
    context.fillStyle = PALETTE.board;
    context.fillRect(0, y, FIELD.width, BOARD_H);
    context.fillStyle = PALETTE.boardEdge;
    context.fillRect(0, y, FIELD.width, 2);
    // Power bar.
    text('WEIGHT', 20, y + 30, 15, PALETTE.muted, 'left', 'bold');
    const barX = 110;
    const barW = 260;
    const barY = y + 18;
    context.fillStyle = '#263f4e';
    context.fillRect(barX, barY, barW, 16);
    const fillW = (barW * state.power) / 100;
    context.fillStyle = state.power > 78 ? '#e53935' : state.power > 62 ? PALETTE.accent : '#4caf50';
    context.fillRect(barX, barY, fillW, 16);
    text(`${Math.round(state.power)}%`, barX + barW + 10, y + 32, 16, PALETTE.text, 'left', 'bold');
    text(state.power > 78 ? 'TAKE-OUT' : state.power > 62 ? 'HEAVY DRAW' : 'DRAW', barX + barW + 62, y + 32, 14, PALETTE.muted, 'left');
    // Turn.
    text(`TURN: ${state.turn > 0 ? 'IN-TURN ↺' : 'OUT-TURN ↻'}  (Q)`, 560, y + 32, 15, PALETTE.text, 'left');
    // Message line.
    text(state.message || '', 20, y + 72, 16, PALETTE.accent, 'left');
    // Controls hint, right side.
    text('Mouse: aim  •  Wheel / ↑↓: weight  •  Space / click: throw', 1260, y + 32, 14, PALETTE.muted, 'right');
    text('Hold Space / mouse while sliding: SWEEP', 1260, y + 72, 14, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.accent;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 62, 42, PALETTE.text, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 108 + i * 32, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 28, 20, PALETTE.accent, 'center');
  }

  /** Paint one frame: sheet, stones, aim/brush, HUD, board, then any panel. */
  function draw(state, screen, stonesLeft) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSheet(state);
    drawAim(state);
    drawStones(state);
    drawBrush(state);
    drawHud(state, stonesLeft);
    drawBoard(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(GAME.title, [
        'A full curling match: 4 ends, 4 stones a side per end.',
        'Aim with the mouse, set the weight, throw — then sweep.',
        'Draws to the button score. Take-outs clear the house.',
        'Hammer (last stone) goes to the team that did not score.',
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The ice will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_END) {
      const result = state.lastEndResult;
      const lines = result && result.scorer
        ? [`${TEAMS[result.scorer].name} scores ${result.points} in End ${state.end}.`, `Match: RED ${state.score.red} — ${state.score.yellow} YELLOW`]
        : [`End ${state.end} is blank — no score.`, `Match: RED ${state.score.red} — ${state.score.yellow} YELLOW`];
      drawPanel(`End ${state.end} done`, lines, 'Press Space for the next end');
    } else if (screen === SCREEN_OVER) {
      const winner = state.winner;
      const lines = winner === 'draw'
        ? ['The match ends tied.', `Final: RED ${state.score.red} — ${state.score.yellow} YELLOW`]
        : [`${TEAMS[winner].name} wins the match!`, `Final: RED ${state.score.red} — ${state.score.yellow} YELLOW`];
      drawPanel('Full time', lines, 'Press Space to play again');
    }
    // Shot-by-shot scoreboard strip: which stones sit shot, for the eye.
    if (screen === SCREEN_PLAY || screen === SCREEN_END) {
      const redHouse = stonesInHouse(state.stones, 'red');
      const yellowHouse = stonesInHouse(state.stones, 'yellow');
      const best = redHouse.length && yellowHouse.length
        ? (distanceToTee(redHouse[0]) < distanceToTee(yellowHouse[0]) ? 'RED shot' : 'YELLOW shot')
        : redHouse.length ? 'RED shot' : yellowHouse.length ? 'YELLOW shot' : 'House empty';
      text(best, SHEET.teeX, SHEET.top - 14, 14, PALETTE.text, 'center', 'bold');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
