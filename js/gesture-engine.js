import { CONFIG, DIRECTIONS } from './config.js';

export const CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],
  [10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17],
];
const CHAINS = [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
const minus = (a, b) => a.map((v, i) => v - b[i]);
const norm = v => Math.hypot(...v);
const wrap = value => (value % 360 + 360) % 360;
export const angularDistance = (a, b) => Math.abs(wrap(a - b + 180) - 180);

export function angle(a, b) {
  const divisor = norm(a) * norm(b);
  if (!Number.isFinite(divisor) || divisor < 1e-10) return NaN;
  const dot = a.reduce((sum, value, i) => sum + value * b[i], 0) / divisor;
  return Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
}

export function complete(points) {
  return Array.isArray(points) && points.length === 21 && points.every(point =>
    point && [point.x, point.y, point.z].every(Number.isFinite));
}

function finger(points, [a, b, c, d], palm, thumb, config) {
  const ab = minus(points[b], points[a]);
  const bc = minus(points[c], points[b]);
  const cd = minus(points[d], points[c]);
  const joints = [180 - angle(ab, bc), 180 - angle(bc, cd)];
  const span = minus(points[d], points[a]);
  const path = norm(ab) + norm(bc) + norm(cd);
  const ratio = norm(span) / path;
  if (!joints.every(Number.isFinite) || path < palm * (thumb ? 0.14 : 0.20)) return null;
  const folded = Math.min(...joints) <= config.flexionAngle || ratio < config.flexionRatio;
  const straight = Math.min(...joints) >= config.extensionAngle && ratio >= config.extensionRatio;
  return { joints, span, folded, straight };
}

export function handGeometry(hand, aspect, config = CONFIG, axisSign = -1) {
  if (!complete(hand?.landmarks) || !Number.isFinite(aspect) || aspect <= 0) return null;
  const { x: wristX, y: wristY } = hand.landmarks[0];
  if (wristX < 0 || wristX > 1 || wristY < 0 || wristY > 1) return null;
  const image = hand.landmarks.map(({ x, y, z }) => [axisSign * x * aspect, y, z * aspect]);
  const points = complete(hand.world) ? hand.world.map(({ x, y, z }) => [x,y,z]) : image;
  const palmVector = minus(points[9], points[0]);
  const palm = norm(palmVector);
  const imagePalm = norm(minus(image[9], image[0]));
  if (palm < 0.0001 || imagePalm < 0.008) return null;
  const fingers = CHAINS.map((indices, index) => finger(points, indices, palm, index === 0, config));
  if (fingers.some(value => !value)) return null;

  const thumbGap = norm(minus(points[4], points[5])) / palm;
  const thumbAcross = thumbGap < config.thumbGap || norm(minus(points[4], points[9])) / palm < config.thumbPalmCenter;
  const posture = fingers.map((item, index) => {
    if (index === 0 && thumbAcross) return 'flex';
    return item.straight ? 'ext' : item.folded ? 'flex' : '?';
  });
  const indexPath = [minus(image[6], image[5]), minus(image[7], image[6]), minus(image[8], image[7])];
  const index = indexPath.reduce((sum, segment) => sum.map((v, i) => v + segment[i]), [0,0,0]);
  const [x, y] = index;
  const projected = Math.hypot(x, y);
  const direction = projected / imagePalm >= config.projection && projected / norm(index) >= config.projectionFraction
    ? wrap(Math.atan2(x, -y) * 180 / Math.PI) : null;
  return {
    palm, imagePalm, palmVector, posture, direction, projected: projected / imagePalm,
    joints: fingers.map(item => item.joints),
    pinch: norm(minus(points[4], points[8])) / palm,
    lSpread: angle(fingers[0].span, fingers[1].span),
    vSpread: angle(fingers[1].span, fingers[2].span),
  };
}

export function sector(degrees, previous = null, extra = CONFIG.hysteresis) {
  const old = DIRECTIONS.findIndex(([code]) => code === previous);
  if (old >= 0 && angularDistance(degrees, old * 45) <= 22.5 + extra) return previous;
  return DIRECTIONS[Math.floor((wrap(degrees) + 22.5) / 45) % 8][0];
}

const pose = info => info.posture.map(value => value === 'ext' ? 'E' : value === 'flex' ? 'F' : '?').join('');
const within = (value, [low, high]) => value >= low && value <= high;
const leftCode = (info, config) => {
  switch (pose(info)) {
    case 'EEFFF': return within(info.lSpread, config.lSpread) ? 16 : null;
    case 'FEEFF': return within(info.vSpread, config.vSpread) ? 32 : null;
    case 'FFEEE': return info.pinch <= config.pinch ? 128 : null;
    case 'EEEEE': return info.lSpread >= config.openSpread ? 64 : null;
    default: return null;
  }
};

export function analyzeHands(hands, { aspect = 1, calibration = null, previous = null, config = CONFIG } = {}) {
  const bySide = {};
  let ambiguous = false;
  for (const hand of hands) {
    const info = handGeometry(hand, aspect, config, calibration?.axisSign ?? -1);
    if (!info) { ambiguous = true; continue; }
    const side = calibration?.labels?.[hand.label] ?? hand.label;
    if (!['Left','Right'].includes(side) || hand.score < config.handednessScore ||
        !Number.isFinite(hand.score) || bySide[side]) {
      ambiguous = true;
      continue;
    }
    const reference = calibration?.palms?.[side];
    const scaled = reference ? info.imagePalm / reference : 1;
    if (scaled < 0.34 || scaled > 3.2) { ambiguous = true; continue; }
    bySide[side] = { ...info, hand, fist: pose(info) === 'FFFFF', scaleDeviation: scaled - 1 };
  }
  const { Left: left, Right: right } = bySide;
  const degrees = right?.direction == null ? null : wrap(right.direction - (calibration?.angleOffset ?? 0));
  const rightCode = right && pose(right) === 'FEFFF' && degrees !== null
    ? sector(degrees, previous, config.hysteresis) : null;
  const auxiliary = left ? leftCode(left, config) : null;
  const payload = { bySide, degrees, rightCode, auxiliary, leftNeutral: left?.fist === true,
    rightNeutral: right?.fist === true, code: null };
  if (ambiguous) return { ...payload, kind: 'ambiguous' };
  if (!left || !right) return { ...payload, kind: 'lost' };
  if (left.fist && right.fist) return { ...payload, kind: 'stop', code: 0 };
  if (rightCode !== null && auxiliary !== null) return { ...payload, kind: 'conflict' };
  if (left.fist && rightCode !== null) return { ...payload, kind: 'direction', code: rightCode };
  if (right.fist && auxiliary !== null) return { ...payload, kind: 'auxiliary', code: auxiliary };
  return { ...payload, kind: 'ambiguous' };
}
