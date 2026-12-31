// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. The sheet runs left (hack) to right
// (house), seen from directly above, as a broadcast camera would show it.

export const FIELD = { width: 1280, height: 720 };

export const SHEET = {
  left: 70,
  right: 1210,
  top: 100,
  bottom: 620,
  hackX: 170,
  centreY: 360,
  hogX: 950,
  teeX: 1060,
  backX: 1155,
};

export const HOUSE = {
  x: SHEET.teeX,
  y: SHEET.centreY,
  outer: 96,
  middle: 64,
  inner: 32,
  button: 11,
};

export const STONE = { radius: 16, mass: 1 };

export const GAME = {
  ends: 4,
  stonesPerTeamPerEnd: 4,
  title: 'Hammer & Pebble',
};

/** Fixed simulation step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Sliding physics, in pixels and seconds. */
export const PHYSICS = {
  // Base friction: how fast a sliding stone loses speed (px/s^2). A draw
  // at 56% weight (782 px/s) stops after ~900 px, right on the tee; a
  // full take-out carries through the house and out the back.
  friction: 340,
  // Sweeping cuts friction to this fraction, so a swept stone runs about
  // 80 px further — enough to carry a short draw into the house, without
  // turning a good draw into a stone out the back.
  sweepFriction: 0.92,
  // Lateral curl acceleration while the stone is moving fast (px/s^2).
  curl: 22,
  // Sweeping also straightens the stone: curl falls to this fraction.
  sweepCurl: 0.3,
  // Below this speed a stone is at rest.
  stopSpeed: 9,
  // Restitution of a stone-on-stone hit (1 = perfectly elastic).
  restitution: 0.92,
};

/** Shot weights: initial speed (px/s) at each named power band. */
export const SHOT = {
  minPower: 8,
  maxPower: 100,
  // Power 0..100 maps to speed 480..1020 px/s: a draw stops near the tee,
  // a full take-out carries through the house and out the back.
  minSpeed: 480,
  maxSpeed: 1020,
  drawPower: 56,
  takeoutPower: 88,
  guardPower: 48,
};

export const TEAMS = {
  red: { key: 'red', name: 'RED', colour: '#d92b2b', dark: '#8f1414', handle: '#f5f0e6' },
  yellow: { key: 'yellow', name: 'YELLOW', colour: '#f2b705', dark: '#a67c00', handle: '#3a2f1a' },
};

export const PALETTE = {
  backdrop: '#0d1b26',
  ice: '#dfeef5',
  iceShadow: '#c4dde9',
  sheetEdge: '#7fa8bd',
  lineRed: '#c62828',
  lineBlue: '#1565c0',
  houseRed: '#c62828',
  houseWhite: '#f7f7f2',
  houseBlue: '#1565c0',
  board: '#10202e',
  boardEdge: '#2b4a5e',
  text: '#f2f7fa',
  muted: '#a9c2d0',
  accent: '#ffc233',
  aim: '#0d47a1',
  trail: 'rgba(255,255,255,0.55)',
  panel: 'rgba(13,27,38,0.92)',
  button: '#ffc233',
  buttonText: '#1a1200',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
