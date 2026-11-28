import test from 'node:test';
import assert from 'node:assert/strict';
import { Calibration } from '../js/calibration.js';
import { DIRECTIONS } from '../js/config.js';
import { analyzeHands, angularDistance, sector } from '../js/gesture-engine.js';
import { hand, naturalHand, FIST, INDEX } from './hands.js';

const aspect = 16/9;

function capturedPose(direction, options = {}) {
  return naturalHand('Right', INDEX, {
    aspect, direction, thumbType:'across', tilt:-20, turn:18,
    inclinations:{1:[74,92,108],2:[72,100,110],3:[60,115,168]}, ...options,
  });
}

const analyze = (right, options = {}) => analyzeHands([
  naturalHand('Left',FIST,{aspect:options.aspect ?? aspect}),right,
], {aspect,...options});

test('la rotación longitudinal conserva las posturas y el sector responde a la proyección visible del índice', () => {
  for(const [index,[code]] of DIRECTIONS.entries()) {
    const direction=index*45;
    for(const roll of [-45,-30,0,30,45]) {
      for(const [thumbType,tilt,turn] of [['across',-12,12],['wrapped',8,-12],['folded',0,0]]) {
        const result=analyze(naturalHand('Right',INDEX,{aspect,direction,roll,thumbType,tilt,turn}));
        assert.ok(result.bySide.Right.directional.valid);
        const crosses=roll===45&&thumbType==='across';
        assert.equal(result.code,crosses?DIRECTIONS[(index+1)%8][0]:code);
        if(crosses) assert.ok(angularDistance(result.degrees,direction)>22.5);
      }
    }
    for(const roll of [-45,0,45]) for(const pose of ['FEEFF','EEEEE','FEFEF']){
      assert.equal(analyze(naturalHand('Right',pose,{aspect,direction,roll})).code,null);
    }
  }
});

test('la geometría local recupera dos dedos recogidos desde MCP aunque el estado genérico diga extendido', () => {
  for (const [direction,code] of [[0,1],[45,9],[90,8],[135,10],[180,2],[225,6],[270,4],[315,5]]) {
    const result = analyze(capturedPose(direction));
    const right = result.bySide.Right;
    assert.deepEqual(right.posture.slice(2,4), ['ext','ext']);
    assert.deepEqual(right.directional.fingers.slice(2,4).map(f=>f.state), ['recogido','recogido']);
    assert.ok(right.directional.fingers[2].mcp > 60);
    assert.ok(right.directional.fingers[2].advance < .22);
    assert.equal(result.code,code,direction + '°');
  }
});

test('el marco local resiste un giro completo, escala y relaciones de aspecto', () => {
  for (const [imageAspect,scale] of [[.75,.13],[16/9,.18],[2,.15]]) {
    for (let direction=0; direction<=360; direction+=15) {
      const result = analyze(capturedPose(direction,{aspect:imageAspect,scale,tilt:-7,turn:5,thumbType:'wrapped'}),
        {aspect:imageAspect});
      assert.equal(result.code,sector(direction),imageAspect + ' / ' + direction);
      assert.ok(angularDistance(result.degrees,direction) < 7);
    }
  }
});

test('un segmento mundial degenerado se recupera del segmento de imagen verificable', () => {
  const sample = capturedPose(180);
  sample.world[14] = {...sample.world[13]};
  const result = analyze(sample);
  assert.equal(result.code,2);
  assert.equal(result.bySide.Right.directional.source,'world landmarks + image landmarks');
  assert.equal(result.bySide.Right.directional.fingers[3].source,'image landmarks');
  sample.landmarks[14] = {...sample.landmarks[13]};
  const insufficient = analyze(sample);
  assert.equal(insufficient.code,null);
  assert.ok(insufficient.detections.some(d=>d.directional?.reason.includes('Anular sin geometría')));
});

test('world landmarks coherentes con repliegue y una extensión clara contradicha producen ambigüedad', () => {
  const open = capturedPose(180,{inclinations:{2:[0,9,17]}});
  for (const inclinations of [[72,100,110],[60,115,168]]) {
    const bent = capturedPose(180,{inclinations:{2:inclinations}});
    bent.landmarks.splice(13,4,...open.landmarks.slice(13,17));
    const result = analyze(bent);
    assert.equal(result.code,null);
    assert.equal(result.bySide.Right.directional.fingers[3].state,'ambiguo');
  }
});

test('las ocho direcciones recuperan el pulgar recogido verificado en 3D cuando su imagen discrepa', () => {
  for (const [i, [code, name]] of DIRECTIONS.entries()) {
    for (const [imageAspect, scale, tilt, turn] of [[.75,.13,-7,5],[aspect,.18,-20,18],[2,.15,12,-9]]) {
      const options = { aspect:imageAspect, scale, tilt, turn };
      const right = capturedPose(i * 45, options);
      const extended = capturedPose(i * 45, { ...options, thumbType:'open' });
      right.landmarks.splice(1, 4, ...extended.landmarks.slice(1, 5));

      const imageOnly = analyze({ ...right, world:undefined }, { aspect:imageAspect });
      assert.equal(imageOnly.bySide.Right.directional.fingers[0].state, 'extendido', name);
      assert.equal(imageOnly.rightCode, null, name);

      const restored = analyze(right, { aspect:imageAspect });
      assert.equal(restored.leftNeutral, true, name);
      assert.equal(restored.bySide.Right.thumbState, 'across', name);
      assert.equal(restored.bySide.Right.directional.fingers[0].source, 'world landmarks', name);
      assert.equal(restored.code, code, name);
      assert.equal(analyze(extended, { aspect:imageAspect }).code, null, name);
    }
  }
});

test('geometría de imagen puede confirmar un repliegue claro y rechaza falta de puntos', () => {
  const sample = capturedPose(225);
  delete sample.world;
  const result = analyze(sample);
  assert.equal(result.rightCode,6);
  assert.equal(result.bySide.Right.directional.source,'image landmarks');
  delete sample.landmarks[11];
  assert.equal(analyze(sample).rightCode,null);
});

test('el sector geométrico permanece informativo aunque la palma o un dedo estén extendidos', () => {
  for (const pose of ['FEEFF','EEEEE','FEFEF']) {
    const result = analyze(naturalHand('Right',pose,{aspect,direction:135}));
    assert.equal(result.angularSector,10);
    assert.equal(result.rightCode,null);
    assert.equal(result.code,null);
  }
  const downFolded = analyze(naturalHand('Right',FIST,{aspect,direction:180}));
  assert.equal(downFolded.code,0);
  assert.equal(downFolded.rightCode,null);
  const axial = analyze(hand('Right',INDEX,{aspect,toward:true}));
  assert.equal(axial.angularSector,null);
  assert.equal(axial.code,null);
});

test('el vector combina cuerdas solapadas y conserva la continuidad circular', () => {
  const displaced = hand('Right',INDEX,{aspect,direction:0});
  displaced.landmarks[8].x -= .035;
  const result = analyze(displaced);
  assert.equal(result.code,1);
  assert.ok(angularDistance(result.degrees,result.bySide.Right.view.raw) > 2);
  for (const direction of [357,359,0,2,5]) {
    const near = analyze(hand('Right',INDEX,{aspect,direction}),{previous:1});
    assert.equal(near.code,1);
    assert.ok(angularDistance(near.degrees,direction) < .01);
  }
});

test('histéresis de 5° separa vista previa y par operativo y acepta un cambio real', () => {
  const at = direction => hand('Right',INDEX,{aspect,direction});
  assert.equal(analyze(at(64),{previous:8}).code,8);
  assert.equal(analyze(at(59),{previous:8}).code,9);
  const alone = analyzeHands([at(64)],{aspect,previousPreview:8});
  assert.equal(alone.rightCode,8);
  assert.equal(alone.code,null);
  assert.equal(alone.kind,'lost');
  assert.equal(analyze(at(64),{previousPreview:8}).code,9);
});

test('la referencia 300.6° de cámara se rechaza como diagonal sin cambiar eje ni tiempos', () => {
  const calibration = new Calibration();
  const feed = (sample,start) => [0,100,200,350].forEach(dt=>calibration.update([sample],aspect,start+dt));
  feed(hand('Right',FIST,{aspect}),0);
  feed(hand('Left',FIST,{aspect}),500);
  feed(hand('Right',INDEX,{aspect,direction:-5.6}),1000);
  feed(hand('Right',INDEX,{aspect,direction:59.4}),1500);
  assert.equal(calibration.result,null);
  assert.equal(calibration.status.condition,'horizontal');
  assert.equal(calibration.status.requiredMs,350);
  assert.equal(calibration.status.requiredSamples,4);
  feed(hand('Right',INDEX,{aspect,direction:84.4}),2000);
  assert.equal(calibration.result.axisSign,-1);
  assert.ok(Math.abs(calibration.result.angleOffset+5.6) < .01);
  const point = analyze(hand('Right',INDEX,{aspect,direction:-2.8}),{calibration:calibration.result});
  assert.ok(angularDistance(point.bySide.Right.view.raw,2.8) < .01);
  assert.ok(angularDistance(point.degrees,2.8) < .01);
});
