import test from 'node:test';
import assert from 'node:assert/strict';
import { Calibration } from '../js/calibration.js';
import { CONFIG, DIRECTIONS } from '../js/config.js';
import { analyzeHands, angularDistance, displayFlipsCamera, handGeometry } from '../js/gesture-engine.js';
import { hand, naturalHand, FIST, INDEX } from './hands.js';

const aspect = 16 / 9;
const frame = (left, right, options) => analyzeHands([left, right], { aspect, ...options });
const fist = (side, opts = {}) => naturalHand(side, FIST, { aspect, ...opts });
const index = (direction, opts = {}) => naturalHand('Right', INDEX, { aspect, direction, ...opts });

function hold(calibration, sample, from) {
  for (const t of [0,100,200,350]) calibration.update([sample], aspect, from + t);
}

test('la referencia opuesta ya no puede cambiar el signo de una cámara normal', () => {
  const calibration = new Calibration();
  hold(calibration, fist('Right'), 0);
  hold(calibration, fist('Left'), 500);
  hold(calibration, index(0), 1000);
  hold(calibration, index(270), 1500);
  assert.equal(calibration.status.condition, 'opposite-side');
  assert.equal(calibration.result, null);
  hold(calibration, index(90), 2000);
  assert.equal(calibration.result.axisSign, -1);
  assert.ok(angularDistance(calibration.result.references.rawRight, 270) < 2);
  assert.equal(frame(fist('Left'), index(270), { calibration:calibration.result }).code, 4);
  assert.equal(frame(fist('Left'), index(90), { calibration:calibration.result }).code, 8);
});

test('un origen espejado usa su ajuste explícito y la vista de pantalla es independiente', () => {
  for (const sourceMirrored of [false,true]) {
    const options = { flip:sourceMirrored };
    const detector = new Calibration();
    detector.reset({ sourceMirrored });
    hold(detector, fist('Right', options), 0);
    hold(detector, fist('Left', options), 500);
    hold(detector, index(0, options), 1000);
    hold(detector, index(90, options), 1500);
    assert.equal(detector.result.axisSign, sourceMirrored ? 1 : -1);
    assert.equal(detector.result.labels.Right, 'Right');
    for (const mirror of [false,true]) {
      assert.equal(displayFlipsCamera(mirror, sourceMirrored), mirror !== sourceMirrored);
      for (const [i,[code]] of DIRECTIONS.entries()) {
        const result = frame(fist('Left', options), index(i*45, options), { calibration:detector.result });
        assert.equal(result.code, code, 'sentido ' + i*45);
        const { rawIndex, operatorIndex } = result.bySide.Right;
        assert.equal(operatorIndex[0], rawIndex[0] * detector.result.axisSign);
      }
    }
  }
});

for (const [i,[code,name]] of DIRECTIONS.entries()) {
  test(name + ' con muñeca rotada y anular recogido irregularmente', () => {
    for (const [ratio,scale,tilt,turn,thumbType] of [
      [16/9,.15,-22,21,'folded'], [3/4,.12,15,-15,'wrapped'], [2,.19,-12,17,'across'],
    ]) {
      const common = {aspect:ratio,scale,tilt,turn};
      const right = index(i*45, { ...common, thumbType, inclinations:{2:[72,118,167]} });
      assert.equal(frame(fist('Left',common), right,{aspect:ratio}).code, code);
    }
  });
}

test('un segundo dedo extendido y una proyección axial siguen sin generar dirección', () => {
  assert.equal(frame(fist('Left'), naturalHand('Right','FEFEF',{aspect,direction:180})).code,null);
  assert.equal(frame(fist('Left'),hand('Right',INDEX,{aspect,toward:true,direction:180})).code,null);
});

function fingertipContact({ aspect:ratio = aspect, scale = .18, roll = 0, curve = .13, depth = 0,
  thumbOffset = 0, outer = {} } = {}) {
  const sample = naturalHand('Left','EEEEE',{aspect:ratio,scale,noise:0,inclinations:outer,bearings:{0:0}});
  for (const [start,first] of [[1,2],[5,6]]) {
    const anchor = sample.world[start];
    const tip = [-.75 + (start === 1 ? thumbOffset : 0),-1.1,.13 + (start === 1 ? depth : 0)];
    [0.40,0.72,1].forEach((position,i) => {
      const [x,y,z] = Object.values(anchor).map((value,j) => value + (tip[j] * scale - value) * position);
      sample.world[first+i] = { x, y, z:z + (i<2 ? (start === 1 ? 1 : -1)*curve*scale : 0) };
    });
  }
  const t = roll * Math.PI / 180;
  sample.world = sample.world.map(({x,y,z}) => ({x:x*Math.cos(t)-y*Math.sin(t),y:x*Math.sin(t)+y*Math.cos(t),z}));
  sample.landmarks = sample.world.map(({x,y,z}) => ({x:.34-x/ratio,y:.58+y,z:z/ratio}));
  return sample;
}

test('CLAXON identifica puntas cercanas aun con ambos dedos parcialmente extendidos', () => {
  for (const [scale,ratio,roll,thumbOffset] of [[.12,1,-18,.025],[.18,aspect,0,0],[.21,2,27,-.03]]) {
    const ok = fingertipContact({scale,aspect:ratio,roll,thumbOffset,outer:{1:[7,29,65],2:[9,28,64],3:[9,32,66]}});
    const result = frame(ok,fist('Right',{aspect:ratio}),{aspect:ratio});
    assert.equal(result.code,128);
    const data = result.bySide.Left;
    assert.equal(data.ok.proximity3D,true);
    assert.equal(data.ok.proximity2D,true);
    assert.deepEqual(data.ok.outer,[true,true,true]);
    assert.match(data.openReason,/OK/);
  }
});

test('contacto geométricamente dudoso y superposición con profundidad son ambiguos, nunca palma abierta', () => {
  for (const sample of [fingertipContact({curve:.025}),fingertipContact({depth:.42}),
    fingertipContact({thumbOffset:-.27})]) {
    const result = frame(sample,fist('Right'));
    assert.equal(result.code,null);
    assert.equal(result.kind,'ambiguous');
    assert.match(result.bySide.Left.openReason,/cercanos o solapados/);
  }
});

test('palma abierta, V y L se conservan, y la pinza exige los tres dedos restantes extendidos', () => {
  for (const [pose,code] of [['EEEEE',64],['FEEFF',32],['EEFFF',16]]) {
    const result = frame(naturalHand('Left',pose,{aspect,tilt:13,turn:-14}),fist('Right'));
    assert.equal(result.code,code);
    assert.notEqual(result.bySide.Left.thumbState,'pinch');
  }
  const bad = fingertipContact({outer:{2:[53,141,192]}});
  assert.equal(frame(bad,fist('Right')).code,null);
});

test('L usa margen de retención sólo después de reconocimiento y libera al cerrar más', () => {
  const leftAt = bearing => naturalHand('Left','EEFFF',{aspect,bearings:{0:bearing}});
  const neutral = fist('Right');
  assert.equal(frame(leftAt(-20),neutral).code,16);
  assert.equal(frame(leftAt(-25),neutral).code,null);
  assert.equal(frame(leftAt(-25),neutral,{retainLights:true}).bySide.Left.lightsRetained,true);
  assert.equal(frame(leftAt(-25),neutral,{retainLights:true}).code,16);
  assert.equal(frame(leftAt(-30),neutral,{retainLights:true}).code,null);
  assert.equal(frame(leftAt(-25),index(0),{retainLights:true}).kind,'conflict');
  assert.equal(CONFIG.stableMs,250);
  assert.equal(CONFIG.ambiguityMs,200);
  assert.equal(CONFIG.hysteresis,5);
  assert.ok(handGeometry(leftAt(-25),aspect).lSpread < CONFIG.lSpread[0]);
});
