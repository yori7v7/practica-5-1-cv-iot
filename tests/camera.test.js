import test from 'node:test';
import assert from 'node:assert/strict';
import { Camera } from '../js/camera.js';
import { HandTracker } from '../js/hand-tracker.js';

function video() {
  return Object.assign(new EventTarget(), {videoWidth:0,srcObject:null,pause(){},async play(){}});
}

test('permiso tardío libera tracks y no vuelve a activar la cámara', async () => {
  let grant, stopped=0;
  const element=video();
  const camera=new Camera(element,{getUserMedia:options=>{
    assert.deepEqual(options,{video:true,audio:false});
    return new Promise(resolve=>{grant=resolve;});
  }});
  const opening=camera.start();
  camera.stop();
  grant({getTracks:()=>[{stop(){stopped++;}}]});
  assert.equal(await opening,false);
  assert.equal(stopped,1);
  assert.equal(element.srcObject,null);
});

test('cerrar durante los metadatos libera todos los recursos de captura', async () => {
  let stopped=0;
  const element=video();
  const track=Object.assign(new EventTarget(),{stop(){stopped++;}});
  const camera=new Camera(element,{getUserMedia:async()=>({getTracks:()=>[track],getVideoTracks:()=>[track]})});
  const opening=camera.start();
  await Promise.resolve();
  camera.stop();
  assert.equal(await opening,false);
  assert.equal(stopped,1);
  assert.equal(element.srcObject,null);
});

test('un detector que termina de cargar después del cierre se libera', async () => {
  let load, closed=0;
  const tracker=new HandTracker({video:video(),load:()=>new Promise(resolve=>{load=resolve;})});
  const start=tracker.start();
  tracker.stop();
  load({close(){closed++;}});
  assert.equal(await start,false);
  assert.equal(closed,1);
});

test('el seguimiento informa muestra e inferencia por separado y un aviso no produce cuadro nuevo', async ({mock}) => {
  const element=Object.assign(video(),{readyState:2,currentTime:0,videoWidth:640,videoHeight:480});
  let callback, wall=4800;
  mock.method(performance,'now',()=>wall);
  globalThis.requestAnimationFrame=fn=>{callback=fn;return 1;};
  globalThis.cancelAnimationFrame=()=>{};
  const samples=[];
  const tracker=new HandTracker({video:element,
    load:async()=>({detectForVideo(){wall+=80;return {landmarks:[]};},close(){}}),
    onFrame:(_,__,raf,stalledSince,timing)=>samples.push({raf,stalledSince,timing}),
    onError:error=>{throw error;},
  });
  try {
    await tracker.start();
    wall=4905; callback(4900);
    wall=4990; callback(4990);
    element.currentTime=.1;
    wall=5005; callback(5000);
    assert.deepEqual(samples,[
      {raf:4900,stalledSince:undefined,timing:{sampledAt:4905,completedAt:4985}},
      {raf:4990,stalledSince:4900,timing:undefined},
      {raf:5000,stalledSince:undefined,timing:{sampledAt:5005,completedAt:5085}},
    ]);
  } finally {
    tracker.stop();
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  }
});
