import test from 'node:test';
import assert from 'node:assert/strict';
import { CommandController } from '../js/command-controller.js';
import { gesture } from './hands.js';

function setup({ local = false, asyncSend } = {}) {
  const notices = [], sends = [];
  const access = { operate:true, stop:true, codes:new Set([0,1,2,4,8,16,32,128]) };
  const controller = new CommandController({ onNotice: note => notices.push(note),
    adapter: { eligible: () => access.operate, canStop: () => access.stop,
      resolve: code => access.codes.has(code) && { code },
      send: (code, current) => { sends.push(code); return asyncSend ? asyncSend(code,current) : Promise.resolve({ codigo:code }); } } });
  controller.start();
  if (!local) assert.ok(controller.arm());
  return { controller, access, notices, sends };
}

const drive = (c, code, t) => c.update(gesture('direction',code),t);
const aux = (c, code, t) => c.update(gesture('auxiliary',code),t);
const fists = (c,t) => c.update(gesture('stop',0),t);
const compatibleLights = (c,t) => c.update({ ...gesture('auxiliary',16), evidence:'compatible' },t);

test('espera 250 ms, envía una vez por transición y descarta cuadros repetidos', async () => {
  const {controller:c,sends} = setup();
  drive(c,1,0); drive(c,1,249);
  assert.deepEqual(sends,[]);
  drive(c,1,250); await c.settled();
  for (let t=251;t<800;t++) drive(c,1,t);
  assert.deepEqual(sends,[1]);
  drive(c,8,800); drive(c,8,1050); await c.settled();
  assert.deepEqual(sends,[1,8]);
});

for (const kind of ['lost','ambiguous','conflict']) {
  test(kind + ' solicita DETENER a 200 ms y exige rearme', async () => {
    const {controller:c,sends} = setup();
    drive(c,1,0); drive(c,1,250); await c.settled();
    c.update(gesture(kind),400); c.update(gesture(kind),599);
    assert.deepEqual(sends,[1]);
    c.update(gesture(kind),600); await c.settled();
    assert.deepEqual(sends,[1,0]);
    assert.equal(c.state,'ERROR');
    assert.equal(c.disarmReason,{lost:'Pérdida de seguimiento.',ambiguous:'Gesto ambiguo.',
      conflict:'Conflicto entre manos.'}[kind]);
    drive(c,8,800); drive(c,8,1100);
    assert.deepEqual(sends,[1,0]);
    assert.equal(c.arm(),true);
    assert.deepEqual(sends,[1,0]);
  });
}

test('ambos puños solicitan STOP inmediato una vez; el botón bloquea repetición de gesto sostenido', async () => {
  const {controller:c,sends} = setup();
  fists(c,0); await c.settled(); fists(c,1);
  assert.deepEqual(sends,[0]);
  drive(c,1,100); drive(c,1,350); await c.settled();
  c.stop(); await c.settled();
  drive(c,1,500); drive(c,1,750);
  assert.deepEqual(sends,[0,1,0]);
  drive(c,2,800); drive(c,2,1050); await c.settled();
  assert.deepEqual(sends,[0,1,0,2]);
});

test('el DETENER inicial del flujo sin postura confirmada puede agotar HTTP y desarmar', async () => {
  const {controller:c,sends,notices}=setup({asyncSend:async ()=>{
    throw Object.assign(new Error('La solicitud agotó el tiempo de espera.'),{kind:'timeout'});
  }});
  fists(c,0);
  await c.settled();
  assert.deepEqual(sends,[0]);
  assert.equal(c.state,'ERROR');
  assert.equal(c.disarmReason,'Timeout HTTP al enviar DETENER.');
  assert.ok(notices.some(n=>n.phase==='stopUnconfirmed'));
});

test('los puños que armaron son neutrales hasta una transición y un DETENER realmente nuevo', async () => {
  const {controller:c,sends}=setup({local:true});
  fists(c,0);
  assert.equal(c.arm({fistsAlreadyObserved:true}),true);
  fists(c,100); fists(c,400);
  assert.deepEqual(sends,[]);
  c.update(gesture('ambiguous'),420);
  drive(c,1,550); drive(c,1,799);
  assert.deepEqual(sends,[]);
  drive(c,1,800);
  await c.settled();
  fists(c,900);
  await c.settled();
  assert.deepEqual(sends,[1,0]);
});

test('la función auxiliar tiene disparo único y exige neutral antes de repetirse', async () => {
  const {controller:c,sends} = setup();
  aux(c,16,0); aux(c,16,250); await c.settled();
  aux(c,32,300); aux(c,32,550);
  assert.deepEqual(sends,[16]);
  fists(c,600); await c.settled(); fists(c,900);
  aux(c,32,1000); aux(c,32,1250); await c.settled();
  assert.deepEqual(sends,[16,0,32]);
});

test('L compatible pausa la evidencia y conserva la activación única hasta neutral confirmado', async () => {
  const {controller:c,sends} = setup();
  aux(c,16,0); aux(c,16,80);
  compatibleLights(c,110); aux(c,16,150); aux(c,16,220);
  compatibleLights(c,252); aux(c,16,280); aux(c,16,379);
  assert.equal(c.gestureStatus().elapsedMs,249);
  assert.deepEqual(sends,[]);
  aux(c,16,380); await c.settled();
  assert.deepEqual(sends,[16]);
  for (let t=420;t<=5420;t+=50) {
    compatibleLights(c,t);
    aux(c,16,t+25);
  }
  drive(c,1,6000);
  compatibleLights(c,6200); // No acredita una liberación neutral.
  drive(c,1,6249);
  aux(c,16,6300); aux(c,16,6550);
  assert.deepEqual(sends,[16]);
  fists(c,6900); await c.settled(); fists(c,7150);
  aux(c,16,7200); aux(c,16,7450); await c.settled();
  assert.deepEqual(sends,[16,0,16]);
});

test('los 200 ms empiezan en el primer cuadro débil y vencen aunque regrese L estricta', async () => {
  for (const final of [gesture('auxiliary',16), gesture('ambiguous'), gesture('lost')]) {
    const {controller:c,sends} = setup();
    aux(c,16,0); aux(c,16,250); await c.settled();
    compatibleLights(c,300); compatibleLights(c,340);
    c.update(gesture('ambiguous'),385);
    c.update(gesture('ambiguous'),499);
    assert.deepEqual(sends,[16]);
    c.update(final,500); await c.settled();
    assert.deepEqual(sends,[16,0]);
    assert.equal(c.state,'ERROR');
    assert.equal(c.remote,false);
  }
});

test('sólo evidencia débil nunca confirma L aunque persista, y ambos puños interrumpen al instante', async () => {
  const {controller:c,sends} = setup();
  aux(c,16,0); aux(c,16,100);
  compatibleLights(c,150); compatibleLights(c,180);
  fists(c,181); await c.settled();
  assert.deepEqual(sends,[0]);
  for (let t=210;t<410;t+=40) compatibleLights(c,t);
  await c.settled();
  assert.deepEqual(sends,[0]);
  assert.equal(c.gestureStatus().stable,0);

  const weak = setup();
  for (let t=0;t<=400;t+=40) compatibleLights(weak.controller,t);
  await weak.controller.settled();
  assert.deepEqual(weak.sends,[0]);
  assert.equal(weak.controller.state,'ERROR');
});

test('pulsaciones repetidas de STOP después de un HTTP rápido no generan ráfaga', async () => {
  const {controller:c,sends} = setup();
  c.stop(); await c.settled(); c.stop(); c.stop();
  assert.deepEqual(sends,[0]);
});

test('un fotograma ambiguo entre ambos puños no reemite el mismo DETENER', () => {
  const {controller:c,sends,notices} = setup({local:true});
  fists(c,0);
  c.update(gesture('ambiguous'),300);
  fists(c,350);
  assert.deepEqual(sends,[]);
  assert.equal(notices.filter(n => n.phase === 'local' && n.code === 0).length,1);
  assert.deepEqual(c.gestureStatus(350),{candidate:null,stable:0,elapsedMs:0});
});

test('modo local reconoce las auxiliares y el STOP sin emitir POST', () => {
  const {controller:c,sends,notices} = setup({local:true});
  aux(c,64,0); aux(c,64,250); fists(c,300);
  assert.deepEqual(sends,[]);
  assert.ok(notices.some(note => note.phase === 'local' && note.code === 64));
  assert.equal(c.state,'LOCAL');
});

test('DEMO_ORIGINAL y códigos fuera del catálogo no se envían; se resuelve el movimiento previo', async () => {
  const {controller:c,sends,notices,access} = setup();
  access.codes.add(64);
  drive(c,1,0); drive(c,1,250); await c.settled();
  aux(c,64,300); aux(c,64,550); await c.settled();
  drive(c,9,600); drive(c,9,850);
  assert.deepEqual(sends,[1,0]);
  assert.ok(notices.some(n => n.phase === 'unavailable' && n.code === 64));
  assert.ok(notices.some(n => n.phase === 'unavailable' && n.code === 9));
});

test('STOP espera la petición en curso, invalida la respuesta tardía y descarta otro movimiento', async () => {
  let deliver, active;
  const {controller:c,sends,notices} = setup({asyncSend:(code,current) => code === 0
    ? Promise.resolve({ codigo:0 }) : new Promise(resolve => { deliver=resolve; active=current; })});
  drive(c,1,0); drive(c,1,250);
  c.stop();
  drive(c,2,400); drive(c,2,650);
  assert.deepEqual(sends,[1]);
  assert.equal(active(),false);
  deliver({codigo:1});
  await c.settled();
  assert.deepEqual(sends,[1,0]);
  assert.deepEqual(notices.filter(n=>n.phase==='accepted').map(n=>n.code),[0]);
});

test('cámara cerrada, página oculta y pérdida WSS desarman con estado real de STOP', async () => {
  for (const cause of ['cierre','página oculta','desconexión WSS']) {
    const {controller:c,sends,access,notices} = setup();
    if (cause === 'desconexión WSS') access.stop = false;
    if (cause === 'cierre') c.close();
    else c.fail(cause);
    await c.settled();
    assert.equal(c.state,cause === 'cierre' ? 'DESARMADO' : 'ERROR');
    if (access.stop) assert.deepEqual(sends,[0]);
    else assert.ok(notices.some(n=>n.phase==='stopUnavailable'));
    drive(c,1,500); drive(c,1,900);
    assert.deepEqual(sends,access.stop ? [0] : []);
  }
});

test('error HTTP produce intento STOP; falla de STOP queda sin confirmar', async () => {
  const {controller:c,sends,notices} = setup({asyncSend:async () => { throw new Error('Timeout'); }});
  drive(c,1,0); drive(c,1,250); await c.settled();
  assert.deepEqual(sends,[1,0]);
  assert.equal(c.state,'ERROR');
  assert.ok(notices.some(n=>n.phase==='stopUnconfirmed'));
});
