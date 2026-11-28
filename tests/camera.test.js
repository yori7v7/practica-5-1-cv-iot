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
