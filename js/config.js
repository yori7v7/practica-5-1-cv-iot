export const API_BASE = 'https://100-30-4-62.nip.io';
export const PAGES_ORIGIN = 'https://yori7v7.github.io';
export const TEST_VEHICLE = 1;

export const CONFIG = Object.freeze({
  stableMs: 250,
  lossMs: 200,
  ambiguityMs: 200,
  stopDebounceMs: 350,
  hysteresis: 5,
  pinch: 0.20,
  projection: 0.24,
  projectionFraction: 0.42,
  extensionAngle: 151,
  flexionAngle: 137,
  extensionRatio: 0.86,
  flexionRatio: 0.77,
  thumbGap: 0.58,
  thumbPalmCenter: 0.48,
  lSpread: Object.freeze([45, 135]),
  vSpread: Object.freeze([14, 85]),
  openSpread: 27,
  debounceCalibrationMs: 350,
  handednessScore: 0.65,
  maxFps: 30,
  dispatchPollMs: 3000,
  dispatchFreshMs: 8000,
  requestMs: 5000,
  healthPollMs: 12000,
  socketAttempts: 5,
  logLimit: 50,
});

export const DIRECTIONS = Object.freeze([
  [1, 'AVANZAR', '↑'], [9, 'AVANZAR_DERECHA', '↗'],
  [8, 'DERECHA', '→'], [10, 'RETROCEDER_DERECHA', '↘'],
  [2, 'RETROCEDER', '↓'], [6, 'RETROCEDER_IZQUIERDA', '↙'],
  [4, 'IZQUIERDA', '←'], [5, 'AVANZAR_IZQUIERDA', '↖'],
].map(Object.freeze));

export const COMMANDS = Object.freeze(Object.fromEntries([
  ...DIRECTIONS.map(([code, name]) => [code, name]),
  [0, 'DETENER'], [16, 'LUCES'], [32, 'VELOCIDAD'], [64, 'DEMO_ORIGINAL'], [128, 'CLAXON'],
]));
