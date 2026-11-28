import { COMMANDS, CONFIG, DIRECTIONS } from './config.js';
import { CONNECTIONS, complete } from './gesture-engine.js';

export const label = code => COMMANDS[code]?.replaceAll('_', ' ') ?? '—';
const svgNS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

const ORIENTATIONS = [[1,2],[1,3],[2,3],[3,3],[3,2],[3,1],[2,1],[1,1]];
const DRAWINGS = [
  [16, 'Forma una L con pulgar e índice.', 'M57 56V13q0-7 7-7t7 7v32h10v-8q7-8 13 0v9l8-4 9 7v18q0 8-12 12H63L34 57q-5-7 2-11z M43 51l14 5'],
  [32, 'Separa índice y medio en V.', 'M65 54 47 14q-4-8 4-10 6-2 10 7l17 34 13-35q2-8 9-6 7 1 4 10L92 51l13-8q8 0 8 9v19l-12 9H70L54 66q-7-7 0-12z'],
  [128, 'Une pulgar e índice y extiende los otros tres.', 'M62 78 47 62q-7-13 4-28 10-14 17-4 2 4-5 11-7 9-2 14 5 4 12-6l5-35q1-8 8-8 7 1 6 8l-1 29 6-31q2-7 9-5 6 2 4 9l-5 29 8-25q2-6 8-4 5 2 4 8l-7 37q-3 13-14 17z'],
  [64, 'Extiende los cinco dedos de la izquierda.', 'M53 76 34 53q-5-7 1-11 5-4 11 2l10 9V19q0-7 7-7t7 7v20l2-28q0-7 7-7t7 7v27l3-24q1-7 8-6 7 1 6 8l-2 25 6-20q2-6 8-4 6 1 5 8l-7 34q-3 13-14 17z'],
  [0, 'Cierra ambas manos. También puedes pulsar Esc.', 'M13 42v-9q0-6 6-6l5 3v-6q0-6 6-6t6 6q1-6 7-6t6 6q8-5 12 4v18q0 14-15 16H28q-15 0-15-16z M91 42v-9q0-6 6-6l5 3v-6q0-6 6-6t6 6q1-6 7-6t6 6q8-5 12 4v18q0 14-15 16h-18q-15 0-15-16z M19 39q11-5 21 4m57-4q11-5 21 4'],
];

function guide(code, detail, path, degrees) {
  const figure = document.createElement('figure');
  const drawing = svg('svg', { viewBox: '0 0 152 84', 'aria-hidden': 'true',
    fill: 'none', stroke: code === 0 ? '#ffb4c2' : degrees === undefined ? '#79e7d5' : '#ff92ab',
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': 2.4 });
  if (degrees === undefined) drawing.append(svg('path', { d: path }));
  else drawing.append(svg('path', { d: 'M63 62V42l-5 5-5-3 13-20 5-1 3 7-2 10v-28q0-6 6-6t6 6v27l6-3 6 4 5-2 7 5v14q0 9-12 16H72z',
    transform: 'translate(-4, 0) rotate(' + degrees + ' 76 42) scale(.92)' }));
  const caption = document.createElement('figcaption');
  const title = document.createElement('strong');
  const text = document.createElement('span');
  title.textContent = label(code) + ' · ' + code;
  text.textContent = detail;
  caption.append(title, text);
  figure.append(drawing, caption);
  return figure;
}

export class Ui {
  constructor() {
    this.canvas = this.get('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.compass = new Map();
    DIRECTIONS.forEach(([code, name, arrow], i) => {
      const node = document.createElement('span');
      node.textContent = arrow;
      node.title = label(code);
      node.setAttribute('aria-label', label(code));
      node.style.gridArea = ORIENTATIONS[i].join(' / ');
      this.compass.set(code, node);
      this.get('compass').append(node);
      this.get('guides').append(guide(code, 'Índice derecho · ' + i * 45 + '° ' + arrow, null, i * 45));
    });
    for (const [code, detail, path] of DRAWINGS) this.get('guides').append(guide(code, detail, path));
  }

  get(id) { return document.getElementById(id); }
  text(id, value) {
    const node = this.get(id);
    if (node.textContent !== value) node.textContent = value;
  }
  service(id, text) {
    this.text(id, text);
    this.get(id).toggleAttribute('data-ok', text === 'Disponible');
  }
  log(message, announce = false) {
    const list = this.get('events');
    const row = document.createElement('li');
    const time = document.createElement('span');
    const detail = document.createElement('span');
    time.textContent = new Date().toLocaleTimeString('es-MX', { hour12: false });
    detail.textContent = message;
    row.append(time, detail);
    list.prepend(row);
    while (list.children.length > CONFIG.logLimit) list.lastElementChild.remove();
    if (announce) this.text('announcement', message);
  }

  frame(result, hands, video, mirror) {
    const posture = { ext: 'extendido', flex: 'flexionado', '?': 'indefinido' };
    for (const [side, id, code] of [['Left', 'left-hand', result.auxiliary], ['Right', 'right-hand', result.rightCode]]) {
      const hand = result.bySide[side];
      const state = hand?.fist ? 'Puño cerrado' : code !== null ? label(code) : 'Postura sin comando';
      this.text(id, hand ? '21 landmarks · ' + state : 'Sin detección válida');
      this.get(id).title = hand ? hand.posture.map(value => posture[value]).join(', ') : '';
    }
    this.text('count', hands.filter(hand => complete(hand.landmarks)).length * 21 + ' / 42 landmarks');
    this.text('angle', result.degrees == null ? '—°' : Math.round(result.degrees) % 360 + '°');
    this.draw(result.bySide, hands, video, mirror);
  }

  renderCompass(direction, confirmed, stopped) {
    for (const [code, node] of this.compass) {
      const selected = code === direction;
      node.toggleAttribute('data-active', selected && confirmed);
      node.toggleAttribute('data-preview', selected && !confirmed);
    }
    this.get('compass-stop').toggleAttribute('data-active', stopped);
  }

  draw(bySide, detected, video, mirror) {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const ratio = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
    const context = this.ctx;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (!video.videoWidth || !video.videoHeight) return;
    const fit = Math.min(width / video.videoWidth, height / video.videoHeight);
    const w = video.videoWidth * fit, h = video.videoHeight * fit;
    const left = (width - w) / 2, top = (height - h) / 2;
    const labeled = Object.entries(bySide).map(([side, { hand }]) => [side, hand]);
    const other = detected.filter(hand => complete(hand.landmarks) && !labeled.some(([, known]) => hand === known));
    for (const [side, hand] of [...labeled, ...other.map(hand => [null, hand])]) {
      const color = side === 'Left' ? '#79e7d5' : side === 'Right' ? '#ff92ab' : '#eee1ea';
      const points = hand.landmarks.map(({ x, y }) => [left + w * (mirror ? 1 - x : x), top + h * y]);
      context.beginPath();
      context.lineWidth = 2;
      context.strokeStyle = color;
      for (const [a, b] of CONNECTIONS) { context.moveTo(...points[a]); context.lineTo(...points[b]); }
      context.stroke();
      context.fillStyle = color;
      for (const [x, y] of points) {
        context.beginPath();
        context.arc(x, y, 3.2, 0, Math.PI * 2);
        context.fill();
      }
      const [x, y] = points[0];
      const title = side === 'Left' ? 'Izquierda' : side === 'Right' ? 'Derecha' : 'Sin lateralidad';
      context.font = 'bold 13px system-ui';
      const box = context.measureText(title).width + 10;
      const clamped = Math.max(left, Math.min(x + 6, left + w - box));
      const baseline = Math.max(top + 16, Math.min(top + h - 3, y));
      context.fillStyle = '#160d15';
      context.fillRect(clamped, baseline - 15, box, 19);
      context.fillStyle = color;
      context.fillText(title, clamped + 5, baseline - 1);
    }
  }
}
