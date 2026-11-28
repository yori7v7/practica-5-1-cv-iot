import { CONFIG } from './config.js';
import { angularDistance, handGeometry } from './gesture-engine.js';

export const STEPS = [
  'Muestra sólo tu mano derecha cerrada.',
  'Muestra sólo tu mano izquierda cerrada.',
  'Con la mano izquierda fuera del cuadro, extiende sólo el índice derecho hacia arriba.',
  'Mantén la izquierda fuera del cuadro y apunta con el índice derecho hacia tu derecha.',
];

export class Calibration {
  constructor(config = CONFIG) { this.config = config; this.reset(); }

  reset() { this.step = 0; this.capture = null; this.samples = []; this.result = null; }

  update(hands, aspect, now) {
    if (this.result) return this.result;
    const hand = hands.length === 1 ? hands[0] : null;
    const info = handGeometry(hand, aspect, this.config);
    const expected = this.step < 2 ? 'flex,flex,flex,flex,flex' : 'flex,ext,flex,flex,flex';
    if (!info || !['Left','Right'].includes(hand.label) || !(hand.score >= this.config.handednessScore) ||
        info.posture.join(',') !== expected || (this.step >= 2 && hand.label !== this.samples[0].label) ||
        (this.step === 1 && hand.label === this.samples[0].label)) {
      this.capture = null;
      return null;
    }
    const direction = info.direction;
    if ((this.step === 2 && (direction === null || angularDistance(direction, 0) > 32)) ||
        (this.step === 3 && (direction === null || Math.min(angularDistance(direction, 90),
          angularDistance(direction, 270)) > 34))) {
      this.capture = null;
      return null;
    }
    if (!this.capture) this.capture = { since: now, sizes: [], angles: [], first: direction, label: hand.label };
    const sample = this.capture;
    if (sample.label !== hand.label || (this.step >= 2 && angularDistance(sample.first, direction) > 12)) {
      this.capture = null;
      return null;
    }
    sample.sizes.push(info.imagePalm);
    if (this.step >= 2) sample.angles.push(direction);
    if (now - sample.since < this.config.debounceCalibrationMs || sample.sizes.length < 4) return null;
    const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
    const signedUp = value => value > 180 ? value - 360 : value;
    this.samples.push({ label: hand.label, palm: median(sample.sizes),
      direction: this.step === 2 ? median(sample.angles.map(signedUp)) : median(sample.angles) });
    this.capture = null;
    this.step++;
    if (this.step < STEPS.length) return null;
    const [right, left, up, across] = this.samples;
    const invert = angularDistance(across.direction, 270) < angularDistance(across.direction, 90);
    this.result = { labels: { [right.label]: 'Right', [left.label]: 'Left' },
      palms: { Right: right.palm, Left: left.palm }, axisSign: invert ? 1 : -1,
      angleOffset: Math.max(-12, Math.min(12, up.direction * (invert ? -1 : 1))) };
    return this.result;
  }
}
