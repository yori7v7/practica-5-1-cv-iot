import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeHands, angularDistance } from '../js/gesture-engine.js';
import { Calibration } from '../js/calibration.js';
import { DIRECTIONS } from '../js/config.js';
import { FIST, INDEX, naturalHand } from './hands.js';

const aspect = 16 / 9;
const frame = (...hands) => analyzeHands(hands, { aspect });
const raisedIndex = { 0: [7, 29, 64] };
const neutral = (side, options) => naturalHand(side, FIST, options);

test('ambos puños aceptan pulgares recogidos, encima y al lado de los nudillos', () => {
  for (const [leftThumb, rightThumb] of [['across', 'folded'], ['radial', 'wrapped'],
    ['wrapped', 'radial'], ['folded', 'across']]) {
    const result = frame(
      neutral('Left', { thumbType: leftThumb, direction: -34, tilt: 12, scale: .15 }),
      neutral('Right', { thumbType: rightThumb, direction: 52, turn: -16, scale: .24 }),
    );
    assert.equal(result.kind, 'stop', leftThumb + '/' + rightThumb);
    assert.equal(result.code, 0);
    assert.ok(result.leftNeutral && result.rightNeutral);
  }
});

test('un pulgar abierto o un dedo adicional levantado no cuentan como puño', () => {
  for (const hand of [
    neutral('Left', { thumbType: 'open', direction: 35 }),
    naturalHand('Left', 'FFFFE', { direction: 12 }),
    naturalHand('Left', INDEX, { thumbType: 'across', direction: -73 }),
  ]) {
    const result = frame(hand, neutral('Right', { direction: 20 }));
    assert.equal(result.leftNeutral, false);
    assert.equal(result.code, null);
  }
});

test('un pulgar relajado junto a los nudillos cuenta como puño sólo con los cuatro dedos recogidos', () => {
  for (const [x,y,z] of [[-.32,-.18,.07],[-.30,-.18,.13]]) {
    const beside = (side, pose = FIST) => {
      const hand = naturalHand(side, pose, { thumbType: 'folded' });
      for (let i = 2; i <= 4; i++) {
        const step = .18 * (i - 1) / 3;
        hand.world[i].x += x * step;
        hand.world[i].y += y * step;
        hand.world[i].z += z * step;
        hand.landmarks[i].x -= x * step / aspect;
        hand.landmarks[i].y += y * step;
        hand.landmarks[i].z += z * step / aspect;
      }
      return hand;
    };
    const left = beside('Left'), right = beside('Right');
    const stopped = frame(left, right);
    assert.equal(stopped.bySide.Right.thumbState, 'ambiguous');
    assert.equal(stopped.bySide.Left.thumbState, 'ambiguous');
    assert.equal(stopped.kind, 'stop');
    assert.equal(stopped.code, 0);
    assert.equal(frame(left).kind, 'lost');
    const move = frame(left, naturalHand('Right', INDEX, { direction:225, thumbType:'across' }));
    assert.equal(move.leftNeutral, true);
    assert.equal(move.code, 6);
    assert.equal(frame(beside('Left', 'FFFFE'), right).leftNeutral, false);
    assert.equal(frame(left, beside('Right', INDEX)).rightNeutral, false);
  }
});

for (const [index, [code, name]] of DIRECTIONS.entries()) {
  test(name + ' tolera articulaciones, inclinación, ruido y variación de tamaño', () => {
    for (const [seed, shapeAspect, leftScale, rightScale] of [[7, 4 / 3, .16, .22], [18, 9 / 16, .12, .15], [34, 2, .24, .13]]) {
      const hands = [
        neutral('Left', { aspect: shapeAspect, scale: leftScale, thumbType: 'radial', direction: -15, seed }),
        naturalHand('Right', INDEX, {
          aspect: shapeAspect, scale: rightScale, direction: index * 45 + 3, turn: -9, tilt: 11,
          thumbType: 'across', inclinations: raisedIndex, seed: seed + 1,
        }),
      ];
      const result = analyzeHands(hands, { aspect: shapeAspect });
      assert.equal(result.code, code, 'semilla ' + seed);
      assert.ok(angularDistance(result.degrees, index * 45) < 17);
    }
  });
}

test('la curvatura moderada del índice funciona en los ocho sectores con muñeca y dedos relajados', () => {
  for (const [i,[code,name]] of DIRECTIONS.entries()) {
    for (const options of [
      { aspect:16/9, scale:.18, tilt:-14, turn:12, seed:1, thumbType:'folded' },
      { aspect:1, scale:.16, tilt:8, turn:-12, seed:4, thumbType:'across' },
      { aspect:4/3, scale:.14, tilt:-8, turn:14, seed:7, thumbType:'wrapped' },
    ]) {
      const left = neutral('Left', options);
      const right = naturalHand('Right',INDEX,{...options,direction:i*45,inclinations:{0:[8,55,62],2:[49,95,141]}});
      const result = analyzeHands([left,right],{aspect:options.aspect});
      assert.equal(result.bySide.Right.posture[1],'?',name);
      assert.equal(result.bySide.Right.directional.fingers[1].state,'extendido',name);
      assert.equal(result.code,code,name);
    }
  }
});

test('un índice curvado no permite otro dedo extendido ni una mano abierta', () => {
  const left = neutral('Left');
  for (const pose of ['FEEFF', 'FEFEF', 'EEEEE']) {
    const right = naturalHand('Right',pose,{direction:180,tilt:-14,turn:12,inclinations:{0:[8,55,62]}});
    assert.equal(frame(left,right).code,null,pose);
  }
});

for (const [name, pose, code, thumbType, inclinations] of [
  ['L', 'EEFFF', 16, 'open', raisedIndex],
  ['V', 'FEEFF', 32, 'wrapped', { 1: [2, 25, 62] }],
  ['OK', 'FFEEE', 128, 'ok', { 3: [12, 33, 67] }],
  ['Palma abierta', 'EEEEE', 64, 'open', { 2: [10, 35, 67] }],
]) {
  test(name + ' izquierda conserva el gesto con una articulación suavemente flexionada', () => {
    for (const [seed, direction, scale] of [[2, -34, .14], [15, 32, .19], [26, 98, .23]]) {
      const result = frame(
        naturalHand('Left', pose, { thumbType, inclinations, direction, scale, seed, tilt: 8, turn: -12 }),
        neutral('Right', { thumbType: 'across', direction: 20, seed: seed + 1 }),
      );
      assert.equal(result.kind, 'auxiliary');
      assert.equal(result.code, code, 'semilla ' + seed);
    }
  });
}

test('rechaza posturas vecinas, pinza separada, V estrecha y mezcla de órdenes', () => {
  const off = neutral('Right', { thumbType: 'across' });
  const right = naturalHand('Right', INDEX, { thumbType: 'across' });
  const tooClose = naturalHand('Left', 'FEEFF', { bearings: { 0: 3, 1: 4 }, inclinations: { 1: [5, 21, 35] } });
  const pinchApart = naturalHand('Left', 'FFEEE', { tipGap: .26, turn: 8 });
  const partlyOpen = naturalHand('Left', 'EEEEE', { inclinations: { 3: [34, 85, 129] } });
  const extraFinger = naturalHand('Right', 'FEEFF', { bearings: { 0: 10, 1: 38 } });
  for (const hand of [tooClose, pinchApart, partlyOpen]) assert.equal(frame(hand, off).code, null);
  assert.equal(frame(neutral('Left'), extraFinger).code, null);
  const conflict = frame(naturalHand('Left', 'EEFFF'), right);
  assert.equal(conflict.code, null);
  assert.equal(conflict.kind, 'conflict');
});

test('L permite un pulgar algo curvo y sólo retiene un anular ambiguo cuando sigue recogido', () => {
  const right = neutral('Right');
  const bentThumb = naturalHand('Left','EEFFF',{noise:0});
  for (const [i, x] of [[2,-.52],[3,-.56],[4,-.88]]) {
    bentThumb.world[i].x = x * .18;
    bentThumb.landmarks[i].x = .34 - x * .18 / aspect;
  }
  const strict = frame(bentThumb,right);
  assert.equal(strict.bySide.Left.thumbState,'ambiguous');
  assert.equal(strict.code,16);
  assert.equal(strict.evidence,undefined);
  const relaxedRing = naturalHand('Left','EEFFF',{inclinations:{2:[60,120,150]}});
  assert.equal(frame(relaxedRing,right).code,null);
  const weak = analyzeHands([relaxedRing,right],{aspect,retainLights:true});
  assert.equal(weak.bySide.Left.posture[3],'?');
  assert.equal(weak.code,16);
  assert.equal(weak.evidence,'compatible');
  for (const [pose,code] of [['FEEFF',32],['FFEEE',128],['EEEEE',64],['EEFEF',null]]) {
    const result = analyzeHands([naturalHand('Left',pose),right],{aspect,retainLights:true});
    assert.equal(result.code,code,pose);
    assert.equal(result.evidence,undefined);
  }
});

test('un índice en una posición intermedia se mantiene ambiguo en vez de producir una dirección', () => {
  const partial = naturalHand('Right', INDEX, { inclinations: { 0: [13, 68, 90] } });
  const result = frame(neutral('Left'), partial);
  assert.equal(result.bySide.Right.posture[1], '?');
  assert.equal(result.kind, 'ambiguous');
  assert.equal(result.code, null);
});

test('etiquetas anatómicas calibradas siguen a las manos al cruzar posiciones y con espejo', () => {
  const humanLeft = neutral('Right', { x: .72, direction: 17, thumbType: 'wrapped', flip: true });
  const humanRight = naturalHand('Left', INDEX, { x: .23, direction: 90, flip: true, inclinations: raisedIndex });
  const result = analyzeHands([humanRight, humanLeft], {
    aspect, calibration: { labels: { Right: 'Left', Left: 'Right' }, axisSign: 1 },
  });
  assert.equal(result.code, 8);
  assert.equal(result.bySide.Left.hand, humanLeft);
  assert.equal(result.bySide.Right.hand, humanRight);
});

const feed = (calibration, hand, times) => times.forEach(now => calibration.update([hand], aspect, now));

test('calibración captura ambos puños naturales y las referencias del índice con ruido', () => {
  const calibration = new Calibration();
  const steps = [
    () => neutral('Right', { thumbType: 'across' }),
    seed => neutral('Left', { thumbType: 'radial', seed, direction: -34, scale: .16 }),
    seed => naturalHand('Right', INDEX, { direction: 5 + seed / 4, seed, inclinations: raisedIndex }),
    seed => naturalHand('Right', INDEX, { direction: 90 - seed / 4, seed, inclinations: raisedIndex }),
  ];
  for (const [step, sample] of steps.entries()) {
    for (const [seed, time] of [0, 100, 200, 350].entries()) {
      calibration.update([sample(seed + 1)], aspect, step * 500 + time);
    }
    assert.equal(calibration.step, step + 1);
  }
  assert.deepEqual(calibration.result.labels, { Right: 'Right', Left: 'Left' });
  assert.equal(calibration.status.progress, 1);
  assert.equal(calibration.status.complete, true);
  calibration.reset();
  assert.equal(calibration.step, 0);
  assert.equal(calibration.result, null);
  assert.equal(calibration.status.progress, 0);
});

test('una muestra inválida breve pausa la captura y permite recuperarla sin acreditar el hueco', () => {
  const calibration = new Calibration();
  const sample = neutral('Right', { thumbType: 'wrapped' });
  feed(calibration, sample, [0, 100, 200]);
  const before = calibration.status;
  assert.equal(before.validSamples, 3);
  assert.ok(before.progress > .4);
  calibration.update([], aspect, 230);
  assert.equal(calibration.status.validSamples, 3);
  assert.equal(calibration.status.elapsedMs, before.elapsedMs);
  feed(calibration, sample, [300]);
  assert.equal(calibration.step, 0);
  assert.equal(calibration.status.elapsedMs, before.elapsedMs);
  feed(calibration, sample, [400, 450]);
  assert.equal(calibration.step, 1);
});

test('mano equivocada, ausencia prolongada y dirección errónea impiden aprobar por tiempo', () => {
  const calibration = new Calibration();
  const right = neutral('Right', { thumbType: 'wrapped' });
  const left = neutral('Left', { thumbType: 'radial' });
  feed(calibration, right, [0, 100, 200, 350]);
  feed(calibration, right, [450, 550, 650, 800, 900, 1050]);
  assert.equal(calibration.step, 1);
  assert.equal(calibration.status.condition, 'wrong-hand');
  assert.equal(calibration.status.validSamples, 0);
  feed(calibration, left, [1200, 1300]);
  calibration.update([], aspect, 1600);
  assert.equal(calibration.step, 1);
  assert.equal(calibration.status.validSamples, 0);
  feed(calibration, left, [1700, 1800, 1900, 2050]);
  assert.equal(calibration.step, 2);
  const down = naturalHand('Right', INDEX, { direction: 182 });
  feed(calibration, down, [2150, 2250, 2350, 2500, 2650]);
  assert.equal(calibration.step, 2);
  assert.equal(calibration.status.condition, 'direction');
  assert.equal(calibration.status.validSamples, 0);
  assert.equal(calibration.result, null);
});

test('calibración distingue recorte, landmarks incompletos y lateralidad de confianza baja', () => {
  const calibration = new Calibration();
  const clipped = neutral('Right');
  clipped.landmarks[8].x = 1.08;
  feed(calibration, clipped, [0]);
  assert.equal(calibration.status.condition, 'out-of-frame');
  const incomplete = neutral('Right');
  incomplete.landmarks.pop();
  feed(calibration, incomplete, [100]);
  assert.equal(calibration.status.condition, 'landmarks');
  feed(calibration, neutral('Right', { score: .60 }), [200]);
  assert.equal(calibration.status.condition, 'handedness');
  feed(calibration, naturalHand('Right', 'EEEEE'), [300]);
  assert.equal(calibration.status.condition, 'fist');
  assert.equal(calibration.status.validSamples, 0);
  assert.equal(calibration.step, 0);
});
