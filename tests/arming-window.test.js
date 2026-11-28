import test from 'node:test';
import assert from 'node:assert/strict';
import { ArmingWindow } from '../js/arming-window.js';

const start = 1000;
const end = 6000;
const record = (window, kind, sampledAt, duration=0) =>
  window.record(kind,{ sampledAt,completedAt:sampledAt+duration });
const fists = (window, from, to, step=50, duration=0) => {
  for (let time=from; time<=to; time+=step) record(window,'stop',time,duration);
};

test('el armado confirma 250 ms de cuadros nuevos al finalizar cinco segundos', () => {
  const window = new ArmingWindow(start);
  assert.equal(window.remaining(start),5000);
  assert.equal(window.remaining(end-1),1);
  fists(window,5720,5970);
  assert.equal(window.hasRecentFists(end-1),false);
  assert.equal(window.hasRecentFists(end),true);
  assert.equal(window.remaining(end+1),0);
});

test('un puño, una dirección, una auxiliar o una interrupción rompen la confirmación', () => {
  for (const kind of ['lost','direction','auxiliary','ambiguous','conflict']) {
    const window = new ArmingWindow(start);
    fists(window,5530,5830);
    record(window,kind,5850);
    fists(window,5870,5970);
    assert.equal(window.hasRecentFists(end),false,kind);
  }
});

test('el armado rechaza evidencia anterior al clic y evidencia antigua al vencer', () => {
  const window = new ArmingWindow(start);
  fists(window,600,900);
  fists(window,5580,5880);
  assert.equal(window.hasRecentFists(end),false);
});

test('un hueco, un fotograma congelado o un aviso sin un cuadro posterior impiden la confirmación', () => {
  const interrupted = new ArmingWindow(start);
  fists(interrupted,5530,5780);
  fists(interrupted,5900,6000);
  assert.equal(interrupted.hasRecentFists(end),false);

  const frozen = new ArmingWindow(start);
  fists(frozen,5530,5830);
  for (let i=0; i<10; i++) record(frozen,'stop',5830);
  assert.equal(frozen.hasRecentFists(end),false);

  const stalled = new ArmingWindow(start);
  fists(stalled,5650,5950);
  stalled.noteMissingFrame();
  assert.equal(stalled.hasRecentFists(end),false);
});

test('una lectura nueva después del contador confirma sin extender el plazo máximo', () => {
  const window = new ArmingWindow(start);
  fists(window,5770,5970);
  assert.equal(window.hasRecentFists(end),false);
  record(window,'stop',6020,45);
  assert.equal(window.hasRecentFists(6064),false);
  assert.equal(window.hasRecentFists(6065),true);
  fists(window,7650,7950);
  assert.equal(window.hasRecentFists(7999),true);
  assert.equal(window.hasRecentFists(8000),false);
  record(window,'stop',8001);
  assert.equal(window.hasRecentFists(8001),false);
});

test('un temporizador tardío espera evidencia reciente en vez de usar una postura antigua', () => {
  const delayed = new ArmingWindow(start);
  fists(delayed,5650,5950);
  assert.equal(delayed.hasRecentFists(6100),false);
  fists(delayed,6110,6360);
  assert.equal(delayed.hasRecentFists(6360),true);
});

test('cadencia de 30, 20 y 12.5 cuadros por segundo con inferencia y avisos intercalados', () => {
  for (const [gap, duration] of [[34,18],[50,35],[80,80]]) {
    const window = new ArmingWindow(start);
    let sample = 5500;
    while (sample+gap+duration<end+100) {
      record(window,'stop',sample,duration);
      if (gap>70) window.noteMissingFrame();
      sample+=gap;
    }
    record(window,'stop',sample,duration);
    assert.equal(window.hasRecentFists(sample+duration),true);
  }
});

test('la confirmación cuenta antigüedad desde la muestra y conserva el diagnóstico exacto al vencer', () => {
  const slow = new ArmingWindow(start);
  fists(slow,7800,7900,50,101);
  assert.equal(slow.hasRecentFists(7989),false);
  assert.equal(slow.failureReason(),'La inferencia entregó fotogramas demasiado antiguos.');
  record(slow,'ambiguous',7970,10);
  assert.equal(slow.failureReason(),'La última postura no mostró ambos puños.');
  const short = new ArmingWindow(start);
  fists(short,7850,7950);
  assert.match(short.failureReason(),/250 ms seguidos/);
  const stale = new ArmingWindow(start);
  fists(stale,7550,7850,50,65);
  assert.equal(stale.failureReason(),'El último fotograma era demasiado antiguo.');
});
