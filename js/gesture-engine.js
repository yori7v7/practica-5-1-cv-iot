import { CONFIG, DIRECTIONS } from './config.js';

export const CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],
  [10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17],
];
const CHAINS = [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
const minus = (a, b) => a.map((v, i) => v - b[i]);
const norm = v => Math.hypot(...v);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const wrap = value => (value % 360 + 360) % 360;
const GEOMETRY_REASONS = {
  landmarks: 'Landmarks incompletos o inválidos.',
  'out-of-frame': 'Mano fuera del encuadre.',
  geometry: 'Geometría insuficiente. Muestra la palma y los dedos completos.',
};
export const angularDistance = (a, b) => Math.abs(wrap(a - b + 180) - 180);

export function angle(a, b) {
  const divisor = norm(a) * norm(b);
  if (!Number.isFinite(divisor) || divisor < 1e-10) return NaN;
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / divisor))) * 180 / Math.PI;
}

export function complete(points) {
  if (!Array.isArray(points) || points.length !== 21) return false;
  for (const point of points) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.z)) return false;
  }
  return true;
}

function finger(points, [a, b, c, d], palm, palmAxis, palmCenter) {
  const ab = minus(points[b], points[a]);
  const bc = minus(points[c], points[b]);
  const cd = minus(points[d], points[c]);
  const joints = [180 - angle(ab, bc), 180 - angle(bc, cd)];
  const span = minus(points[d], points[a]);
  const path = norm(ab) + norm(bc) + norm(cd);
  if (!joints.every(Number.isFinite) || path < palm * (a === 1 ? 0.14 : 0.20)) return null;
  const length = norm(span);
  return { joints, span, ratio: length / path, palmReach: dot(span, palmAxis) / palm,
    baseAngle: angle(ab, palmAxis), tipToBase: length / palm, tipToPalm: norm(minus(points[d], palmCenter)) / palm };
}

function longFingerState({ joints, ratio, palmReach, baseAngle, tipToPalm }, config) {
  const smallerJoint = Math.min(...joints);
  const folded = (smallerJoint <= config.flexionAngle && ratio <= 0.89) ||
    (ratio <= config.flexionRatio && smallerJoint <= 145);
  const returned = palmReach < -0.07 && tipToPalm < 0.67 && smallerJoint <= 144 && ratio <= 0.89;
  const closesAtBase = palmReach < -0.12 && tipToPalm <= 0.37 && baseAngle >= 106;
  if (folded || returned || closesAtBase) return 'flex';
  if (smallerJoint >= config.extensionAngle && ratio >= config.extensionRatio) return 'ext';
  return '?';
}

function classifyThumb(points, palm, radialUnit, thumb, index, longStates, pinch, config) {
  const rules = config.thumb;
  const radialReach = dot(minus(points[4], points[5]), radialUnit) / palm;
  const curls = fingerInfo => Math.min(...fingerInfo.joints) <= config.pinchAngle && fingerInfo.ratio <= config.pinchRatio;
  if (pinch <= config.pinch && curls(thumb) && curls(index) && longStates.slice(1).every(state => state === 'ext')) {
    return 'pinch';
  }
  const gap = norm(minus(points[4], points[5])) / palm;
  if (longStates[0] === 'flex' && radialReach <= rules.besideReach && gap <= rules.besideBase &&
      pinch <= rules.besideIndex && thumb.tipToBase <= rules.besideSpan) return 'across';
  if (radialReach >= rules.outwardReach && Math.min(...thumb.joints) >= rules.extensionAngle &&
      thumb.ratio >= rules.extensionRatio) return 'extended';

  // La punta puede quedar sobre los nudillos aunque la articulación distal esté casi recta.
  const nearby = [5, 6, 9, 10].concat(longStates[0] === 'flex' ? [7, 8] : []);
  const nearFingers = Math.min(...nearby.map(point => norm(minus(points[4], points[point])))) / palm;
  const longAndStraight = Math.min(...thumb.joints) >= 152 && thumb.ratio >= 0.92 && thumb.tipToBase > 0.72;
  const foldsAcrossPalm = dot(thumb.span, radialUnit) / palm <= -0.13;
  if (radialReach <= rules.acrossReach && nearFingers <= rules.nearFingers &&
      (!longAndStraight || foldsAcrossPalm)) return 'across';
  if (radialReach <= rules.tuckedReach && gap <= rules.nearBase &&
      (Math.min(...thumb.joints) <= 125 || thumb.ratio <= 0.81)) return 'tucked';
  return 'ambiguous';
}

export function inspectHandGeometry(hand, aspect, config = CONFIG, axisSign = -1) {
  if (!complete(hand?.landmarks) || !Number.isFinite(aspect) || aspect <= 0) {
    return { info: null, reason: 'landmarks' };
  }
  const { x: wristX, y: wristY } = hand.landmarks[0];
  const cropped = hand.landmarks.some(({ x, y }) => x < -0.15 || x > 1.15 || y < -0.15 || y > 1.15);
  if (wristX < 0 || wristX > 1 || wristY < 0 || wristY > 1 || cropped) return { info: null, reason: 'out-of-frame' };
  const image = hand.landmarks.map(({ x, y, z }) => [axisSign * x * aspect, y, z * aspect]);
  const hasWorld = complete(hand.world);
  const points = hasWorld ? hand.world.map(({ x, y, z }) => [x, y, z]) : image;
  const palmVector = minus(points[9], points[0]);
  const palm = norm(palmVector);
  const imagePalm = norm(minus(image[9], image[0]));
  if (!Number.isFinite(palm) || !Number.isFinite(imagePalm) || palm < 0.0001 || imagePalm < 0.008) {
    return { info: null, reason: 'geometry' };
  }
  const palmAxis = palmVector.map(value => value / palm);
  const palmCenter = points[0].map((value, axis) => value + palmVector[axis] / 2);
  const width = minus(points[5], points[17]);
  const parallel = dot(width, palmAxis);
  const radial = width.map((value, axis) => value - parallel * palmAxis[axis]);
  const radialLength = norm(radial);
  if (!Number.isFinite(radialLength) || radialLength < palm * 0.12) return { info: null, reason: 'geometry' };
  const fingers = CHAINS.map(indices => finger(points, indices, palm, palmAxis, palmCenter));
  if (fingers.some(value => !value)) return { info: null, reason: 'geometry' };

  const longStates = fingers.slice(1).map(info => longFingerState(info, config));
  const pinch = norm(minus(points[4], points[8])) / palm;
  const thumbState = classifyThumb(points, palm, radial.map(value => value / radialLength),
    fingers[0], fingers[1], longStates, pinch, config);
  const thumbPosture = thumbState === 'extended' ? 'ext' : thumbState === 'ambiguous' ? '?' : 'flex';
  const posture = [thumbPosture, ...longStates];
  const indexPath = [minus(image[6], image[5]), minus(image[7], image[6]), minus(image[8], image[7])];
  const index = indexPath.reduce((sum, segment) => sum.map((v, i) => v + segment[i]), [0,0,0]);
  const [x, y] = index;
  const projected = Math.hypot(x, y);
  const direction = projected / imagePalm >= config.projection && projected / norm(index) >= config.projectionFraction
    ? wrap(Math.atan2(x, -y) * 180 / Math.PI) : null;
  const info = {
    palm, imagePalm, palmVector, posture, direction, projected: projected / imagePalm,
    geometrySource: hasWorld ? 'world' : 'image', thumbState,
    fingers: fingers.map((fingerInfo, i) => ({ ...fingerInfo, state: posture[i] })),
    joints: fingers.map(item => item.joints),
    pinch,
    lSpread: angle(fingers[0].span, fingers[1].span),
    vSpread: angle(fingers[1].span, fingers[2].span),
  };
  return { info, reason: null };
}

export function handGeometry(hand, aspect, config = CONFIG, axisSign = -1) {
  return inspectHandGeometry(hand, aspect, config, axisSign).info;
}

export function sector(degrees, previous = null, extra = CONFIG.hysteresis) {
  const old = DIRECTIONS.findIndex(([code]) => code === previous);
  if (old >= 0 && angularDistance(degrees, old * 45) <= 22.5 + extra) return previous;
  return DIRECTIONS[Math.floor((wrap(degrees) + 22.5) / 45) % 8][0];
}

const pose = info => info.posture.map(value => value === 'ext' ? 'E' : value === 'flex' ? 'F' : '?').join('');
const within = (value, [low, high]) => value >= low && value <= high;
function leftGesture(info, config) {
  if (info.thumbState === 'pinch') return { candidate: 128, reason: null };
  switch (pose(info)) {
    case 'EEFFF': return within(info.lSpread, config.lSpread) ? { candidate: 16, reason: null } :
      { candidate: null, reason: 'Forma una L abriendo el ángulo entre pulgar e índice.' };
    case 'FEEFF': return within(info.vSpread, config.vSpread) ? { candidate: 32, reason: null } :
      { candidate: null, reason: 'Separa índice y medio para marcar la V.' };
    case 'FFEEE': return { candidate: null, reason: 'Forma un aro y junta las puntas de pulgar e índice para OK.' };
    case 'EEEEE': return info.lSpread >= config.openSpread ? { candidate: 64, reason: null } :
      { candidate: null, reason: 'Abre el pulgar para definir la palma abierta.' };
    default: return { candidate: null, reason: info.fist ? 'Puño neutral.' :
      info.posture.includes('?') ? 'Uno o más dedos de la mano izquierda están en una postura intermedia.' :
        'La combinación de dedos de la mano izquierda no coincide con L, V, OK ni palma abierta.' };
  }
}

function rightGesture(info, degrees, previous, config) {
  if (info.fist) return { candidate: null, reason: 'Puño neutral.' };
  if (info.posture[1] !== 'ext') return { candidate: null, reason: 'Extiende claramente el índice.' };
  if (pose(info) !== 'FEFFF') return { candidate: null, reason: 'Recoge el pulgar y los otros tres dedos.' };
  return degrees === null ? { candidate: null, reason: 'Orienta el índice hacia el plano de la imagen.' } :
    { candidate: sector(degrees, previous, config.hysteresis), reason: null };
}

export function analyzeHands(hands, { aspect = 1, calibration = null, previous = null, config = CONFIG } = {}) {
  const bySide = {};
  const detections = [];
  let ambiguous = false;
  for (const hand of hands) {
    const label = hand?.label ?? null;
    const side = calibration?.labels?.[label] ?? label;
    const detection = { side, label, score: hand?.score ?? null, reason: null };
    detections.push(detection);
    const { info, reason } = inspectHandGeometry(hand, aspect, config, calibration?.axisSign ?? -1);
    const reliableSide = ['Left','Right'].includes(side) && Number.isFinite(detection.score) &&
      detection.score >= config.handednessScore;
    if (!info || !reliableSide || bySide[side]) {
      detection.reason = GEOMETRY_REASONS[reason] ?? (reliableSide ?
        'Dos detecciones tienen la misma lateralidad.' : 'Lateralidad sin confianza suficiente.');
      ambiguous = true;
      continue;
    }
    const reference = calibration?.palms?.[side];
    const scaled = reference ? info.imagePalm / reference : 1;
    if (scaled < 0.34 || scaled > 3.2) {
      detection.reason = 'Distancia de la mano fuera del rango de calibración.';
      ambiguous = true;
      continue;
    }
    bySide[side] = { ...info, hand, fist: info.posture.every(state => state === 'flex'), scaleDeviation: scaled - 1 };
  }
  const { Left: left, Right: right } = bySide;
  const degrees = right?.direction == null ? null : wrap(right.direction - (calibration?.angleOffset ?? 0));
  if (right) Object.assign(right, rightGesture(right, degrees, previous, config));
  if (left) Object.assign(left, leftGesture(left, config));
  const rightCode = right?.candidate ?? null;
  const auxiliary = left?.candidate ?? null;
  const payload = { bySide, detections, degrees, rightCode, auxiliary, leftNeutral: left?.fist === true,
    rightNeutral: right?.fist === true, code: null, reason: null };
  if (ambiguous) return { ...payload, kind: 'ambiguous', reason: detections.find(d => d.reason).reason };
  if (!left || !right) return { ...payload, kind: 'lost',
    reason: left ? 'Falta la mano derecha.' : right ? 'Falta la mano izquierda.' : 'Muestra ambas manos.' };
  if (left.fist && right.fist) return { ...payload, kind: 'stop', code: 0 };
  if (rightCode !== null && auxiliary !== null) return { ...payload, kind: 'conflict',
    reason: 'Se detectaron dos acciones a la vez.' };
  if (left.fist && rightCode !== null) return { ...payload, kind: 'direction', code: rightCode };
  if (right.fist && auxiliary !== null) return { ...payload, kind: 'auxiliary', code: auxiliary };
  return { ...payload, kind: 'ambiguous', reason: rightCode !== null ? 'Cierra el puño izquierdo para mover.' :
    auxiliary !== null ? 'Cierra el puño derecho para usar la función auxiliar.' :
      'Ajusta los dedos según el gesto y mantén la otra mano en puño.' };
}
