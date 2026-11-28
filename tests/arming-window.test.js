import test from 'node:test';
import assert from 'node:assert/strict';
import { ArmingWindow } from '../js/arming-window.js';

const start = 1000;
const end = 6000;
const fists = (window, from, to, step=50) => {
  for (let time=from; time<=to; time+=step) window.record('stop',time);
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
    window.record(kind,5850);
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

test('un hueco entre cuadros, un fotograma congelado o el aviso de video estancado interrumpen la postura', () => {
  const interrupted = new ArmingWindow(start);
  fists(interrupted,5530,5780);
  fists(interrupted,5900,6000);
  assert.equal(interrupted.hasRecentFists(end),false);

  const frozen = new ArmingWindow(start);
  fists(frozen,5530,5830);
  for (let i=0; i<10; i++) frozen.record('stop',5830);
  assert.equal(frozen.hasRecentFists(end),false);

  const stalled = new ArmingWindow(start);
  fists(stalled,5650,5950);
  stalled.record('stop',5990,5910);
  assert.equal(stalled.hasRecentFists(end),false);
});

test('la cuenta termina aunque los dos puños se completen tarde o el navegador demore el resultado', () => {
  const window = new ArmingWindow(start);
  fists(window,5770,6020);
  assert.equal(window.hasRecentFists(6020),false);
  const delayed = new ArmingWindow(start);
  fists(delayed,5650,5950);
  assert.equal(delayed.hasRecentFists(6100),false);
});
