import test from 'node:test';
import assert from 'node:assert/strict';
import { CommandController } from '../js/command-controller.js';

function laboratory(t, send=async ()=>({resultado:'ok'})) {
  let time=0;
  const orders=[];
  const permissions={eligible:true,stop:true};
  const controller=new CommandController({clock:()=>time,adapter:{
    eligible:()=>permissions.eligible, canStop:()=>permissions.stop, resolve:()=>({id:7}),
    blockReason:()=> 'Canal WSS desconectado.',
    send:(code,_current,generation)=>{
      orders.push({code,generation});
      return send(code);
    },
  }});
  controller.start();
  assert.ok(controller.arm({fistsAlreadyObserved:true}));
  t.after(()=>controller.disable());
  const clock=at=>{time=at;};
  const frame=(kind, at, { code=kind==='direction'?1:kind==='stop'?0:null, sampledAt=at }={})=>{
    clock(at);
    controller.update({kind,code,bySide:kind==='lost'?{Right:{}}:{Left:{},Right:{}},leftNeutral:true},at,
      {frame:{sampledAt,completedAt:at}});
  };
  const waitForFrame=(at,since)=>{
    clock(at);
    controller.update({kind:'lost',bySide:{},since},at,{stalled:true});
  };
  const pause=()=>{frame('ambiguous',400);frame('ambiguous',600);};
  const stopResult=(at,status='compatible',final=true,generation=orders.at(-1).generation)=>{
    clock(at);
    controller.observePauseStop(generation,status,final);
  };
  const fists=(start,end)=>{
    for(let at=start;at<=end;at+=50) frame('stop',at);
  };
  return {controller,orders,permissions,clock,frame,waitForFrame,pause,stopResult,fists};
}

test('una ausencia sintética corta conserva el progreso previo pero el hueco no cuenta para los 250 ms',async t=>{
  const {controller,orders,frame,waitForFrame}=laboratory(t);
  frame('direction',0);frame('direction',180);
  waitForFrame(250,180);
  frame('direction',260);frame('direction',329);
  assert.deepEqual(orders,[]);
  frame('direction',330);
  await controller.settled();
  assert.deepEqual(orders.map(o=>o.code),[1]);
});

test('ambigüedad dura 200 ms, solicita una parada y sólo admite puños posteriores a la confirmación única',async t=>{
  const lab=laboratory(t);
  const {controller:c,frame,orders,fists,stopResult}=lab;
  frame('direction',0);frame('direction',250);
  await c.settled();
  frame('ambiguous',400);frame('ambiguous',599);
  assert.equal(c.remote,true);
  assert.deepEqual(orders.map(o=>o.code),[1]);
  frame('ambiguous',600);
  assert.equal(c.state,'PAUSADO');
  assert.equal(c.remote,false);
  assert.deepEqual(orders.map(o=>o.code),[1,0]);
  await c.settled();
  fists(700,1800);
  stopResult(1900,'compatible',false);
  stopResult(1950,'compatible',true,orders[0].generation);
  assert.equal(c.pause.evidence,null);
  stopResult(2000);
  frame('stop',2010,{sampledAt:1990});
  frame('direction',2050);frame('direction',2300);
  assert.equal(c.pause.evidence.elapsed(2300),0);
  fists(2350,3300);
  assert.equal(c.remote,false);
  frame('stop',3350);
  assert.equal(c.remote,true);
  frame('stop',3400);
  frame('direction',3450);frame('direction',3699);
  assert.deepEqual(orders.map(o=>o.code),[1,0]);
  frame('direction',3700);
  await c.settled();
  assert.deepEqual(orders.map(o=>o.code),[1,0,1]);
  frame('stop',3800);
  await c.settled();
  assert.deepEqual(orders.map(o=>o.code),[1,0,1,0]);
});

test('un movimiento todavía pendiente obliga a desarmar y conserva la prioridad de DETENER',async t=>{
  let acceptMotion;
  const {controller:c,orders,frame,pause,stopResult}=laboratory(t,code=>code===1
    ? new Promise(resolve=>{acceptMotion=resolve;}) : Promise.resolve({resultado:'ok'}));
  frame('direction',0);frame('direction',250);
  pause();
  assert.equal(c.pause,null);
  assert.equal(c.state,'ERROR');
  assert.deepEqual(orders.map(o=>o.code),[1]);
  acceptMotion({resultado:'ok'});
  await c.settled();
  assert.deepEqual(orders.map(o=>o.code),[1,0]);
  stopResult(1200);
  assert.equal(c.remote,false);
});

test('una respuesta pendiente, una coincidencia ambigua o la falta de WSS nunca habilitan los puños',async t=>{
  for(const status of ['pending','ambiguous']){
    let release;
    const {controller:c,orders,pause,stopResult,fists}=laboratory(t,()=>new Promise(resolve=>{release=resolve;}));
    pause();
    stopResult(800);
    fists(850,1900);
    assert.equal(c.pause.evidence,null);
    assert.equal(c.remote,false);
    release({resultado:'ok'});
    await c.settled();
    stopResult(3000,status);
    fists(3100,4250);
    assert.equal(c.pause,null);
    assert.match(c.disarmReason,/carece de confirmación WSS/);
    assert.deepEqual(orders.map(o=>o.code),[0]);
  }
});

test('un episodio con pérdida real o cámara sin cuadros no se convierte en pausa recuperable',async t=>{
  const first=laboratory(t);
  first.frame('lost',400);
  first.frame('ambiguous',600);
  await first.controller.settled();
  assert.equal(first.controller.pause,null);
  assert.match(first.controller.disarmReason,/Pérdida de seguimiento/);
  const second=laboratory(t);
  second.frame('ambiguous',400);
  second.waitForFrame(470,400);
  second.waitForFrame(600,400);
  await second.controller.settled();
  assert.equal(second.controller.pause,null);
  assert.match(second.controller.disarmReason,/Cámara sin fotogramas nuevos/);
});

test('la pausa revoca por pérdida, conflicto, congelación, WSS, deshabilitación o vencimiento',async t=>{
  for(const [reason, action] of [
    [/Pérdida/,lab=>lab.frame('lost',700)],
    [/Conflicto/,lab=>lab.frame('conflict',700)],
    [/Cámara/,lab=>{lab.waitForFrame(740,670);lab.clock(870);lab.controller.tickPause();}],
    [/WSS/,lab=>{lab.permissions.eligible=false;lab.controller.tickPause();}],
    [/manualmente/,lab=>lab.controller.disable()],
    [/Venció/,lab=>{lab.clock(10600);lab.controller.tickPause();}],
  ]){
    const lab=laboratory(t);
    lab.pause();
    await lab.controller.settled();
    action(lab);
    assert.equal(lab.controller.pause,null);
    assert.equal(lab.controller.remote,false);
    assert.match(lab.controller.disarmReason,reason);
    lab.stopResult(10700);
    lab.fists(10800,11900);
    assert.equal(lab.controller.remote,false);
    assert.deepEqual(lab.orders.map(o=>o.code),[0]);
  }
});

test('timeout del DETENER de pausa revoca el consentimiento sin reintentar el POST',async t=>{
  const {controller:c,pause,orders,fists}=laboratory(t,async ()=>{
    throw Object.assign(new Error('Timeout simulado'),{kind:'timeout'});
  });
  pause();
  await c.settled();
  assert.equal(c.pause,null);
  assert.equal(c.disarmReason,'Timeout HTTP al enviar DETENER.');
  fists(900,2400);
  assert.deepEqual(orders.map(o=>o.code),[0]);
});
