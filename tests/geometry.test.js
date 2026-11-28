import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeHands, handGeometry, complete, angle, sector, angularDistance } from '../js/gesture-engine.js';
import { Calibration } from '../js/calibration.js';
import { DIRECTIONS } from '../js/config.js';
import { hand, FIST, INDEX } from './hands.js';

const aspect = 16 / 9;
const left = () => hand('Left', FIST);
const right = () => hand('Right', FIST);

test('valida 21 coordenadas 3D completas y rechaza degeneración de articulaciones', () => {
  const fixture = hand('Right', INDEX);
  assert.equal(complete(fixture.landmarks), true);
  assert.equal(complete(fixture.landmarks.slice(0,20)), false);
  fixture.landmarks[5].x = Infinity;
  assert.equal(handGeometry(fixture, aspect), null);
  const outOfFrame = hand('Right', INDEX);
  outOfFrame.landmarks[0].x = 1.5;
  assert.equal(handGeometry(outOfFrame, aspect), null);
  const collapsed = hand('Right', INDEX);
  collapsed.world[6] = collapsed.world[5];
  assert.equal(handGeometry(collapsed, aspect), null);
  assert.equal(angle([1,0,0],[0,1,0]),90);
  assert.equal(angle([1,0,0],[-1,0,0]),180);
  assert.ok(Number.isNaN(angle([0,0,0],[0,1,0])));
});

for (const [index, [code, name]] of DIRECTIONS.entries()) {
  test(name + ' usa índice derecho y puño izquierdo en cada relación de aspecto', () => {
    for (const imageAspect of [9/16, 1, 16/9, 2]) {
      const options = { aspect: imageAspect, direction: index * 45, scale: .18 };
      const result = analyzeHands([hand('Right', INDEX, options), hand('Left', FIST, options)], { aspect: imageAspect });
      assert.equal(result.kind, 'direction');
      assert.equal(result.code, code);
      assert.ok(angularDistance(result.degrees, index*45) < .001);
      assert.equal(result.leftNeutral, true);
    }
  });
}

test('normaliza tamaño, conserva la clasificación tras rotar y admite geometría de imagen', () => {
  const small = handGeometry(hand('Left','EEFFF',{ scale:.12 }), aspect);
  const grown = handGeometry(hand('Left','EEFFF',{ scale:.30, rotate:70 }), aspect);
  assert.ok(Math.abs(small.pinch - grown.pinch) < .00001);
  assert.ok(Math.abs(small.lSpread - grown.lSpread) < .00001);
  assert.deepEqual(small.posture, grown.posture);
  assert.ok(Math.abs(grown.palm / small.palm - 2.5) < .00001);
  const imageOnly = hand('Right', INDEX, { rotate:45 });
  delete imageOnly.world;
  assert.equal(analyzeHands([left(), imageOnly], { aspect }).code, 9);
});

test('límites de sector e histéresis envuelven 0° y 360°', () => {
  assert.equal(sector(22.49),1);
  assert.equal(sector(22.5),9);
  assert.equal(sector(27.5,1),1);
  assert.equal(sector(27.6,1),9);
  assert.equal(sector(337.49),5);
  assert.equal(sector(337.5),1);
  assert.equal(sector(334,1),1);
  assert.equal(sector(332,1),5);
});

for (const [name, shape, code] of [['LUCES','EEFFF',16],['VELOCIDAD','FEEFF',32],
  ['CLAXON','FFEEE',128],['DEMO_ORIGINAL','EEEEE',64]]) {
  test(name + ' requiere la mano izquierda y un puño derecho', () => {
    const result = analyzeHands([right(),hand('Left',shape,{ rotate:41 })], { aspect });
    assert.equal(result.kind,'auxiliary');
    assert.equal(result.code,code);
    assert.equal(result.rightNeutral,true);
  });
}

test('distingue STOP, ausencia, lateralidad dudosa, conflicto y proyección hacia cámara', () => {
  assert.equal(analyzeHands([right(),left()],{aspect}).code,0);
  assert.equal(analyzeHands([right()],{aspect}).kind,'lost');
  assert.equal(analyzeHands([right(),right()],{aspect}).kind,'ambiguous');
  assert.equal(analyzeHands([right(),{ ...left(), score:.5 }],{aspect}).kind,'ambiguous');
  assert.equal(analyzeHands([hand('Right',INDEX),hand('Left','EEEEE')],{aspect}).kind,'conflict');
  assert.equal(analyzeHands([hand('Right',INDEX,{ toward:true }),left()],{aspect}).code,null);
  assert.equal(analyzeHands([hand('Right','FEEFF'),left()],{aspect}).code,null);
  assert.equal(analyzeHands([right(),hand('Left','FFEEE',{ pinch:false })],{aspect}).code,null);
});

test('calibra etiquetas intercambiadas, ejes espejados y tamaño sin usar posición horizontal', () => {
  const calibration = new Calibration();
  calibration.reset({ sourceMirrored: true });
  let now = 0;
  for (const sample of [hand('Left',FIST),hand('Right',FIST),hand('Left',INDEX,{flip:true}),
    hand('Left',INDEX,{ direction:90, flip:true })]) {
    for (let i=0; i<5; i++) { calibration.update([sample],aspect,now); now += 100; }
  }
  assert.deepEqual(calibration.result.labels,{Right:'Left',Left:'Right'});
  assert.equal(calibration.result.axisSign,1);
  const result = analyzeHands([hand('Right',FIST),hand('Left',INDEX,{ direction:90,flip:true })],
    { aspect, calibration:calibration.result });
  assert.equal(result.code,8);
  assert.ok(Math.abs(result.bySide.Right.scaleDeviation) < .00001);
});
