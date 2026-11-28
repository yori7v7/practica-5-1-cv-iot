import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { hand, naturalHand, FIST, INDEX } from './hands.js';

const path = '/practica-5-1-cv-iot/';
const trackerDouble = `export class HandTracker {
  constructor(options){this.options=options}
  async start(){
    window.pushHands=(hands,aspect,now,stalledSince,frameTiming)=>
      this.options.onFrame(hands,aspect,now,stalledSince,frameTiming ?? (stalledSince===undefined
        ? {sampledAt:now,completedAt:now} : undefined));
    return true;
  }
  stop(){delete window.pushHands}
}`;
const platformOrigin = 'https://yori7v7.github.io';

async function servePlatformFixture(page, boundary) {
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== platformOrigin || !url.pathname.startsWith(path)) {
      boundary.push(url.origin + url.pathname);
      return route.abort();
    }
    const file = url.pathname.slice(path.length) || 'index.html';
    const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css'
      : file.endsWith('.svg') ? 'image/svg+xml' : 'text/html';
    if (file === 'js/hand-tracker.js') return route.fulfill({contentType:type,body:trackerDouble});
    return route.fulfill({contentType:type,body:await readFile(new URL('../'+file,import.meta.url))});
  });
}
for (const [name,width,height] of [['escritorio',1440,950],['móvil vertical',390,844],['móvil horizontal',844,390],['móvil estrecho',320,640]]) {
  test(name + ' conserva diseño, foco y STOP accesible', async ({page}) => {
    await page.setViewportSize({width,height});
    await page.goto(path);
    await expect(page.getByRole('heading',{name:'IoT Vision Control'})).toBeVisible();
    await expect(page.locator('#security-state')).toHaveText('DESARMADO');
    await expect(page.locator('#mode')).toHaveText('Modo local');
    await expect(page.locator('#sign-in')).toBeDisabled();
    await expect(page.locator('#enable')).toBeDisabled();
    await expect(page.locator('#guides figure')).toHaveCount(13);
    await expect(page.locator('#compass span')).toHaveCount(9);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link',{name:'Ir al laboratorio'})).toBeFocused();
    const stop=page.getByRole('button',{name:/DETENER/});
    await stop.focus();
    expect(await stop.evaluate(node=>getComputedStyle(node).outlineWidth)).toBe('3px');
    await page.keyboard.press('Escape');
    await expect(page.locator('#announcement')).toContainText('DETENER local');
  });
}

test('Chrome carga MediaPipe real y captura de prueba en localhost sin tráfico externo', async ({page}) => {
  const seen = [], errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    seen.push(url.href);
    return url.hostname === 'localhost' ? route.continue() : route.abort();
  });
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible',{timeout:25000});
  await expect(page.locator('#security-state')).toHaveText('LOCAL');
  await expect.poll(()=>page.locator('#video').evaluate(video=>video.currentTime)).toBeGreaterThan(.15);
  const original = await page.locator('#video').boundingBox();
  const overlay = await page.locator('#canvas').boundingBox();
  expect(overlay).toEqual(original);
  await page.locator('#mirror').uncheck();
  await expect(page.locator('#viewport')).not.toHaveClass(/mirrored/);
  await page.locator('#calibrate').click();
  await expect(page.locator('#calibration-hint')).toContainText('1 de 4');
  await page.locator('#close-camera').click();
  await expect(page.locator('#security-state')).toHaveText('DESARMADO');
  expect(await page.locator('#video').evaluate(video=>video.srcObject)).toBeNull();
  expect(seen.some(url=>url.endsWith('.task'))).toBeTruthy();
  expect(seen.some(url=>url.endsWith('.wasm'))).toBeTruthy();
  expect(seen.every(url=>new URL(url).hostname==='localhost')).toBeTruthy();
  expect(errors).toEqual([]);
  expect(await page.evaluate(()=>({local:localStorage.length,session:sessionStorage.length}))).toEqual({local:0,session:0});
});

test('permisos de cámara denegados se muestran y permiten reintento', async ({page}) => {
  await page.addInitScript(()=>{
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      throw new DOMException('fixture','NotAllowedError');
    }});
  });
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Error');
  await expect(page.locator('#security-state')).toHaveText('ERROR');
  await expect(page.locator('#calibration-hint')).toContainText('Permiso de cámara denegado');
  await expect(page.locator('#start-camera')).toBeEnabled();
});

test('diagnóstico local plegado, captura guiada, previsualización y copia privada', async ({page}) => {
  const transferred = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'localhost') { transferred.push(url.href); return route.abort(); }
    return url.pathname.endsWith('/js/hand-tracker.js')
      ? route.fulfill({ contentType:'text/javascript', body:trackerDouble }) : route.continue();
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', { value: async text => {
      if (window.rejectClipboard) throw new Error('fixture');
      window.copiedDiagnostic = text;
    } });
  });
  await page.setViewportSize({width:320,height:680});
  await page.goto(path);
  await expect(page.locator('#diagnostics')).toHaveJSProperty('open', false);
  await expect(page.locator('#copy-diagnostic')).toBeHidden();
  await page.locator('#diagnostics summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#copy-diagnostic')).toBeVisible();
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  const aspect = await page.locator('#video').evaluate(v => v.videoWidth / v.videoHeight);
  const feed = (hands, times) => page.evaluate(({ hands, times, aspect }) =>
    times.forEach(now => window.pushHands(hands, aspect, now)), { hands, times, aspect });
  await page.locator('#calibrate').click();
  await expect(page.locator('#calibration-hint')).toContainText('1 de 4');
  await feed([], [1]);
  await expect(page.locator('#calibration-hint')).toContainText('fuera del encuadre');
  const right = hand('Right', FIST, { aspect });
  const left = naturalHand('Left', FIST, { aspect, thumbType:'radial' });
  await feed([right], [20,120,220]);
  await expect.poll(() => page.locator('#calibration-progress').evaluate(n => n.value)).toBeGreaterThan(0);
  await expect(page.locator('#calibration-samples')).toContainText('muestras válidas');
  await feed([right], [370]);
  await expect(page.locator('#calibration-hint')).toContainText('2 de 4');
  await feed([right], [500]);
  await expect(page.locator('#calibration-hint')).toContainText('Mano incorrecta detectada');
  await feed([hand('Left','EEFFF',{aspect})], [650]);
  await expect(page.locator('#candidate')).toHaveText('LUCES (previsualización)');
  await expect(page.locator('#stable')).toHaveText('—');
  await expect(page.locator('#enable')).toBeDisabled();
  await feed([left], [750,850,950,1100]);
  await expect(page.locator('#calibration-hint')).toContainText('3 de 4');
  await feed([hand('Right', INDEX, { aspect })], [1200,1300,1400,1550]);
  const across = hand('Right', INDEX, { aspect, direction:90 });
  await feed([across], [1650,1750,1850,2000]);
  await expect(page.locator('#calibration-hint')).toContainText('Calibración válida');
  await expect(page.locator('#calibration-capture')).toBeHidden();
  await feed([across,left], [2200,2325,2450]);
  await expect(page.locator('#diag-right')).toContainText('DERECHA');
  await expect(page.locator('#diag-right')).toContainText('250 ms');
  await expect(page.locator('#diag-left')).toContainText('Puntuación de lateralidad');
  await expect(page.locator('#diag-calibration')).toHaveText('Calibración completada.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.locator('#password').fill('FIXTURE-PRIVADO-456');
  await page.locator('#copy-diagnostic').click();
  await expect(page.locator('#diag-copy-status')).toHaveText('Diagnóstico copiado.');
  const report = await page.evaluate(() => window.copiedDiagnostic);
  expect(report).toContain('Distancia pulgar–índice / palma');
  expect(report).toContain('Longitud proyectada / palma');
  expect(report).not.toMatch(/FIXTURE-PRIVADO|Bearer|Authorization|landmarks\s*=|https:\/\//i);
  await page.evaluate(() => { window.rejectClipboard = true; });
  await page.locator('#copy-diagnostic').click();
  await expect(page.locator('#diag-copy-fallback')).toBeFocused();
  await expect(page.locator('#diag-copy-fallback')).toHaveValue(report);
  await feed([right,left], [2650]);
  await expect(page.locator('#diag-left')).toContainText('0 ms · DETENER inmediato');
  await expect(page.locator('#candidate')).toHaveText('DETENER');
  await expect(page.locator('#stable')).toHaveText('DETENER');
  await expect(page.locator('#requested')).toHaveText('DETENER · Local');
  await expect(page.locator('#compass-stop')).toHaveAttribute('data-active','');
  await expect(page.locator('#compass span[data-active]')).toHaveCount(1);
  await feed([across,left], [2700]);
  await expect(page.locator('#compass-stop')).not.toHaveAttribute('data-active','');
  await page.locator('#calibrate').click();
  await expect(page.locator('#calibration-hint')).toContainText('1 de 4');
  await expect(page.locator('#calibration-progress')).toHaveJSProperty('value', 0);
  await page.locator('#close-camera').click();
  await expect(page.locator('#diag-summary')).toContainText('Inicia la cámara');
  expect(transferred).toEqual([]);
});

test('el espejo visual alinea video y Canvas y conserva el sentido físico', async ({page}) => {
  await page.route('**/js/hand-tracker.js', route => route.fulfill({contentType:'text/javascript',body:trackerDouble}));
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  const aspect = await page.locator('#video').evaluate(v => v.videoWidth/v.videoHeight);
  const left = hand('Left', FIST, { aspect });
  const right = hand('Right', INDEX, { aspect, direction:270 });
  await page.evaluate(({left,right,aspect}) => {
    window.pushHands([left,right],aspect,0);
    window.pushHands([left,right],aspect,250);
  }, {left,right,aspect});
  await expect(page.locator('#stable')).toHaveText('IZQUIERDA');
  const dot = (flip) => page.evaluate(({ point, flip }) => {
    const canvas = document.getElementById('canvas'), video = document.getElementById('video');
    const scale = Math.min(canvas.clientWidth/video.videoWidth,canvas.clientHeight/video.videoHeight);
    const w = video.videoWidth*scale, h = video.videoHeight*scale;
    const x = (canvas.clientWidth-w)/2 + w*(flip?1-point.x:point.x);
    const y = (canvas.clientHeight-h)/2 + h*point.y;
    return canvas.getContext('2d').getImageData(Math.round(x*devicePixelRatio),Math.round(y*devicePixelRatio),1,1).data[3];
  }, {point:right.landmarks[0],flip});
  expect(await dot(true)).toBeGreaterThan(0);
  await page.locator('#mirror').uncheck();
  await expect(page.locator('#viewport')).not.toHaveClass(/mirrored/);
  expect(await dot(false)).toBeGreaterThan(0);
  await expect(page.locator('#stable')).toHaveText('IZQUIERDA');
});

test('L sostenida con ruido se emite una vez y la captura local distingue espera y muestreo', async ({page}) => {
  const outside = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'localhost') { outside.push(url.href); return route.abort(); }
    return url.pathname.endsWith('/js/hand-tracker.js')
      ? route.fulfill({contentType:'text/javascript',body:trackerDouble}) : route.continue();
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard,'writeText',{value:async text => { window.copiedGesture=text; }});
  });
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  await page.locator('#diagnostics summary').click();
  const aspect = await page.locator('#video').evaluate(v => v.videoWidth/v.videoHeight);
  const right = naturalHand('Right',FIST,{aspect});
  const l = naturalHand('Left','EEFFF',{aspect,bearings:{0:-20}});
  const near = naturalHand('Left','EEFFF',{aspect,bearings:{0:-25}});
  const feed = values => page.evaluate(({values,right,aspect}) =>
    values.forEach(([left,t])=>window.pushHands([left,right],aspect,t)),{values,right,aspect});
  await page.clock.install();
  await page.locator('#capture-diagnostic').click();
  await expect(page.locator('#diag-capture-status')).toContainText('Coloca ambas manos');
  await feed([[hand('Left',FIST,{aspect}),0]]);
  await page.clock.runFor(3050);
  await expect(page.locator('#diag-capture-status')).toContainText('Mantén el gesto');
  await feed([[l,100],[near,150],[l,200],[near,250],[l,300],[near,350],[l,380],[near,430]]);
  await expect(page.locator('#candidate')).toHaveText('LUCES · compatible');
  await expect(page.locator('#stable')).toHaveText('DETENER');
  await feed([[l,460],[l,570],[near,620],[l,660],[l,799]]);
  await expect(page.locator('#stable')).toHaveText('DETENER');
  await feed([[l,800]]);
  await expect(page.locator('#stable')).toHaveText('LUCES');
  await expect(page.locator('#events li').filter({hasText:'LUCES · Reconocido'})).toHaveCount(1);
  await feed([[near,910]]);
  await expect(page.locator('#candidate')).toHaveText('Indefinido');
  await feed([[l,930],[near,980],[l,1040],[l,1190]]);
  await expect(page.locator('#events li').filter({hasText:'LUCES · Reconocido'})).toHaveCount(1);
  await page.clock.runFor(2000);
  await expect(page.locator('#diag-capture-status')).toContainText('muestras. Usa Copiar captura.');
  await page.locator('#copy-capture').click();
  const report = await page.evaluate(() => window.copiedGesture);
  expect(report).toContain('Candidato predominante = LUCES');
  expect(report).toContain('Distribución de candidatos = LUCES (');
  expect(report).toContain('LUCES · lectura compatible en pausa');
  expect(report).toContain('LUCES · candidato sin confirmar');
  expect(report).toContain('Gesto estable = LUCES');
  expect(report).toContain('Motivos de rechazo');
  expect(report).not.toContain('DETENER (');
  expect(report).toContain('Fuentes anatómicas = world landmarks');
  expect(report).not.toMatch(/Bearer|Authorization|\b(?:landmarks|worldLandmarks)\s*[:=]|\{\s*"x"\s*:|https:\/\//i);
  expect(outside).toEqual([]);
});

test('la brújula distingue un candidato inmediato del gesto confirmado y limpia la confirmación ante pérdida o STOP', async ({page}) => {
  const writes = [];
  await page.route('**/*', route => {
    const request = route.request();
    if (request.method() !== 'GET' || new URL(request.url()).hostname !== 'localhost') {
      writes.push(request.method());
      return route.abort();
    }
    return request.url().endsWith('/js/hand-tracker.js')
      ? route.fulfill({contentType:'text/javascript',body:trackerDouble}) : route.continue();
  });
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  const aspect = await page.locator('#video').evaluate(v => v.videoWidth / v.videoHeight);
  const left = naturalHand('Left',FIST,{aspect});
  const direction = degrees => naturalHand('Right',INDEX,{aspect,direction:degrees});
  const right = direction(90), diagonal = direction(135);
  const feed = (hands, times) => page.evaluate(({hands,times,aspect}) =>
    times.forEach(now => window.pushHands(hands,aspect,now)),{hands,times,aspect});
  const arrows = page.locator('#compass span[data-active]:not(#compass-stop)');
  const preview = page.locator('#compass [data-preview]');
  await feed([left,right],[0]);
  await expect(arrows).toHaveCount(0);
  await expect(preview).toHaveAttribute('aria-label','DERECHA');
  await feed([left,right],[250]);
  await expect(arrows).toHaveAttribute('aria-label','DERECHA');
  await expect(arrows).toHaveCSS('transition-duration','0s');
  await expect(preview).toHaveCount(0);
  await feed([left,diagonal],[300]);
  await expect(page.locator('#right-preview')).toContainText('RETROCEDER DERECHA');
  await expect(page.locator('#combined-state')).toContainText('candidato sin confirmar');
  await expect(page.locator('#stable')).toHaveText('DERECHA');
  await expect(arrows).toHaveCount(0);
  await expect(preview).toHaveAttribute('aria-label','RETROCEDER DERECHA');
  await feed([left,right],[330]);
  await expect(arrows).toHaveAttribute('aria-label','DERECHA');
  await feed([left,diagonal],[400,650]);
  await expect(arrows).toHaveAttribute('aria-label','RETROCEDER DERECHA');
  await feed([diagonal],[700,899]);
  await expect(page.locator('#right-preview')).toContainText('RETROCEDER DERECHA');
  await expect(page.locator('#combined-state')).toContainText('seguimiento incompleto');
  await expect(arrows).toHaveCount(0);
  await expect(preview).toHaveAttribute('aria-label','RETROCEDER DERECHA');
  await feed([diagonal],[900]);
  await expect(page.locator('#compass-stop')).not.toHaveAttribute('data-active','');
  await expect(page.locator('#requested')).toHaveText('DETENER · Local');
  await feed([left,right],[950,1200]);
  await expect(arrows).toHaveAttribute('aria-label','DERECHA');
  await page.keyboard.press('Escape');
  await expect(arrows).toHaveCount(0);
  await expect(preview).toHaveAttribute('aria-label','DERECHA');
  await expect(page.locator('#compass-stop')).not.toHaveAttribute('data-active','');
  await expect(page.locator('#requested')).toHaveText('DETENER · Local');
  expect(writes).toEqual([]);
});

test('el centro indica ambos puños y se apaga al abrirlos o perderlos sin borrar DETENER operativo', async ({page}) => {
  await page.route('**/js/hand-tracker.js', route =>
    route.fulfill({contentType:'text/javascript',body:trackerDouble}));
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  const aspect = await page.locator('#video').evaluate(v => v.videoWidth / v.videoHeight);
  const left = hand('Left',FIST,{aspect}), right = hand('Right',FIST,{aspect});
  const feed = (hands, now) => page.evaluate(({hands,aspect,now}) =>
    window.pushHands(hands,aspect,now),{hands,aspect,now});
  const center = page.locator('#compass-stop');
  await feed([left,right],0);
  await expect(center).toHaveAttribute('data-active','');
  await feed([naturalHand('Left','EEEEE',{aspect}),naturalHand('Right','EEEEE',{aspect})],40);
  await expect(center).not.toHaveAttribute('data-active','',{timeout:1500});
  await expect(page.locator('#stable')).toHaveText('DETENER');
  await expect(page.locator('#requested')).toHaveText('DETENER · Local');
  await feed([left,right],80);
  await expect(center).toHaveAttribute('data-active','');
  await feed([],120);
  await expect(center).not.toHaveAttribute('data-active','');
  await expect(page.locator('#combined-state')).toHaveText('DETENER · seguimiento incompleto');
});

test('una ausencia breve de resultado deja sólo la última vista previa y una detección perdida la limpia',async ({page})=>{
  await page.route('**/js/hand-tracker.js',route=>route.fulfill({contentType:'text/javascript',body:trackerDouble}));
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  const aspect=await page.locator('#video').evaluate(video=>video.videoWidth/video.videoHeight);
  const handRight=hand('Right',INDEX,{aspect,direction:90});
  const snapshots=await page.evaluate(({handRight,aspect})=>{
    const view=()=>({
      preview:document.getElementById('right-preview').textContent,
      arrows:document.querySelectorAll('#compass span[data-preview]').length,
      confirmed:document.querySelectorAll('#compass span[data-active]').length,
    });
    const now=performance.now();
    window.pushHands([handRight],aspect,now-70);
    window.pushHands([],aspect,now,now-70);
    const brief=view();
    window.pushHands([handRight],aspect,now-101);
    window.pushHands([],aspect,now,now-101);
    const old=view();
    window.pushHands([handRight],aspect,now);
    window.pushHands([],aspect,now+1);
    return {brief,old,lost:view()};
  },{handRight,aspect});
  expect(snapshots.brief).toEqual({preview:'DERECHA · última vista previa, esperando fotograma',arrows:1,confirmed:0});
  expect(snapshots.old.arrows).toBe(0);
  expect(snapshots.lost.arrows).toBe(0);
  await expect(page.locator('#requested')).toHaveText('—');
});

test('cada dirección ilumina la vista previa de la derecha sola y desaparece al perder la postura', async ({page}) => {
  const outside = [];
  await page.route('**/*', route => {
    const request = route.request();
    if (request.method() !== 'GET' || new URL(request.url()).hostname !== 'localhost') {
      outside.push({ method:request.method(), url:request.url() });
      return route.abort();
    }
    return request.url().endsWith('/js/hand-tracker.js')
      ? route.fulfill({contentType:'text/javascript',body:trackerDouble}) : route.continue();
  });
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  const aspect = await page.locator('#video').evaluate(v => v.videoWidth / v.videoHeight);
  const feed = (hands, now) => page.evaluate(({hands,aspect,now}) =>
    window.pushHands(hands,aspect,now), {hands,aspect,now});
  const preview = page.locator('#compass [data-preview]');
  const active = page.locator('#compass [data-active]');
  for (const [i,[direction,name,arrow]] of [
    [357,'AVANZAR','↑'],[45,'AVANZAR DERECHA','↗'],[90,'DERECHA','→'],[135,'RETROCEDER DERECHA','↘'],
    [180,'RETROCEDER','↓'],[225,'RETROCEDER IZQUIERDA','↙'],[270,'IZQUIERDA','←'],[315,'AVANZAR IZQUIERDA','↖'],
  ].entries()) {
    await feed([hand('Right',INDEX,{aspect,direction})],i*40);
    await expect(preview).toHaveAttribute('aria-label',name);
    await expect(preview).toHaveText(arrow);
    await expect(preview).toHaveCSS('background-color','rgb(142, 40, 68)');
    await expect(preview).toHaveCSS('border-top-style','dashed');
    await expect(active).toHaveCount(0);
    await expect(page.locator('#right-preview')).toHaveText(name + ' · postura válida');
    await expect(page.locator('#combined-state')).toHaveText('Bloqueada · seguimiento incompleto');
    if (i === 0) await expect(page.locator('#angle')).toHaveText('357°');
  }
  await expect(page.locator('#requested')).toHaveText('—');
  await expect(page.locator('#http-result')).toHaveText('—');
  await expect(page.locator('#enable')).toBeDisabled();
  const left = hand('Left',FIST,{aspect});
  await feed([left],320);
  await expect(preview).toHaveCount(0);
  await feed([hand('Right',INDEX,{aspect})],360);
  await expect(preview).toHaveCount(1);
  await feed([left,naturalHand('Right','FEEFF',{aspect})],400);
  await expect(preview).toHaveCount(0);
  await feed([left,hand('Right',FIST,{aspect})],440);
  await expect(active).toHaveAttribute('id','compass-stop');
  await expect(preview).toHaveCount(0);
  await expect(page.locator('#requested')).toHaveText('DETENER · Local');
  expect(outside).toEqual([]);
});

test('una sola derecha tiene vista previa y captura, mientras que la pérdida real bloquea la operación', async ({page}) => {
  const requests = [];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (url.hostname !== 'localhost' || method !== 'GET') {
      requests.push({ url:url.href, method });
      return route.abort();
    }
    return url.pathname.endsWith('/js/hand-tracker.js')
      ? route.fulfill({ contentType:'text/javascript', body:trackerDouble }) : route.continue();
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard,'writeText',{value:async text => { window.copiedGesture=text; }});
  });
  await page.goto(path);
  await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  await page.locator('#diagnostics summary').click();
  const aspect = await page.locator('#video').evaluate(video => video.videoWidth/video.videoHeight);
  const left = naturalHand('Left',FIST,{aspect,thumbType:'across'});
  const right = naturalHand('Right',INDEX,{aspect,direction:135,tilt:-16,turn:12,
    thumbType:'across',inclinations:{1:[74,92,108],2:[72,100,110],3:[60,115,168]}});
  const feed = (hands, times) => page.evaluate(({hands,times,aspect}) =>
    times.forEach(now=>window.pushHands(hands,aspect,now)),{hands,times,aspect});
  await feed([right],[0,250,500]);
  await expect(page.locator('#count')).toHaveText('21 / 42 landmarks');
  await expect(page.locator('#right-preview')).toHaveText('RETROCEDER DERECHA · postura válida');
  await expect(page.locator('#combined-state')).toHaveText('Bloqueada · seguimiento incompleto');
  await expect(page.locator('#requested')).toHaveText('—');
  await expect(page.locator('#enable')).toBeDisabled();
  await feed([right,left],[600,850]);
  await expect(page.locator('#stable')).toHaveText('RETROCEDER DERECHA');
  await feed([right],[900,1099]);
  await expect(page.locator('#stable')).toHaveText('RETROCEDER DERECHA');
  await feed([right],[1100]);
  await expect(page.locator('#stable')).toHaveText('DETENER');
  await expect(page.locator('#requested')).toHaveText('DETENER · Local');
  await expect(page.locator('#combined-state')).toHaveText('DETENER · seguimiento incompleto');
  await page.clock.install();
  await page.locator('#capture-diagnostic').click();
  await page.clock.runFor(3050);
  await feed([right],[1200,1350,1500]);
  await page.clock.runFor(2000);
  await page.locator('#copy-capture').click();
  const report = await page.evaluate(() => window.copiedGesture);
  for (const value of ['Candidato individual derecho predominante = RETROCEDER_DERECHA',
    'Sector angular predominante = RETROCEDER_DERECHA','Resultado operativo combinado = DETENER · seguimiento incompleto',
    'world landmarks','Compactación direccional derecha']) expect(report).toContain(value);
  expect(requests).toEqual([]);
});

test('el formulario informa rechazos y limpia credenciales y sesiones incompletas', async ({page}) => {
  const boundary=[];
  await servePlatformFixture(page, boundary);
  await page.clock.install();
  await page.addInitScript(()=>{
    const fixture=window.authFixture={mode:'reject',revocations:0,submissions:0,validPayload:false};
    const token='v'.repeat(43);
    window.fetch=async (url, options)=>{
      const endpoint=new URL(url).pathname;
      if(endpoint==='/')return Response.json({status:'ok',service:'Doble',environment:'development'});
      if(endpoint==='/health/database')return Response.json({status:'ok',database:'available'});
      if(endpoint==='/plataforma/sesion' && options.method==='DELETE'){
        fixture.revocations++;
        return new Response(null,{status:204});
      }
      if(endpoint==='/plataforma/sesion'){
        fixture.submissions++;
        const credentials=JSON.parse(options.body);
        fixture.validPayload=credentials.email==='operador@example.invalid' && credentials.password==='FICTICIO-1234';
        if(fixture.mode==='reject')return Response.json({detail:'RESPUESTA-PRIVADA-DE-PRUEBA'},{status:401});
        if(fixture.mode==='network')throw new TypeError('RESPUESTA-PRIVADA-DE-PRUEBA');
        if(fixture.mode==='timeout')return new Promise((_,reject)=>options.signal
          .addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
        if(fixture.mode==='invalid')return Response.json({token:'INCOMPATIBLE',rol:'usuario'});
        return Response.json({token,id:7,rol:fixture.mode==='admin'?'administrador':'usuario',
          nombre:'Comprador ficticio',vehiculo:null,vence:new Date(Date.now()+60000).toISOString()});
      }
      if(endpoint==='/plataforma/vehiculos')return Response.json(fixture.mode==='no-unit'?[]:
        [{id_vehiculo:1,nombre:'Unidad ficticia'}]);
      if(endpoint.endsWith('/vehiculos/1'))return Response.json({id_vehiculo:1,nombre:'Unidad ficticia',activo:false,
        modelo:null,descripcion:null,microcontrolador:null,fecha_registro:null});
      if(endpoint.endsWith('/despacho'))return Response.json({estado:'inhibido',demo_original:false,
        demo_original_pendiente:false,revision_comandos:''});
      if(endpoint.endsWith('/comandos'))return Response.json([]);
      throw new Error('Ruta inesperada del doble');
    };
  });
  await page.goto(platformOrigin+path);
  const secret=page.locator('#password'), email=page.locator('#email'), button=page.locator('#sign-in');
  const auth=page.locator('#auth-status');
  await email.fill('operador@example.invalid');
  await button.click();
  expect(await page.evaluate(()=>window.authFixture.submissions)).toBe(0);
  const submit=async mode=>{
    await page.evaluate(value=>{window.authFixture.mode=value;},mode);
    await secret.fill('FICTICIO-1234');
    await button.click();
    await expect(secret).toHaveValue('');
    await expect(email).toHaveValue('operador@example.invalid');
  };
  for(const [mode,message] of [
    ['reject','Credenciales incorrectas.'],['network','API inaccesible.'],
    ['invalid','La respuesta no coincide con el contrato.'],['admin','Se requiere una cuenta de comprador.'],
    ['no-unit','Credenciales aceptadas. No se completó la sesión local.'],
  ]){
    await submit(mode);
    await expect(auth).toBeVisible();
    await expect(auth).toContainText(message);
    await expect(page.locator('#session')).toHaveText('Sesión sin iniciar.');
    await expect(page.locator('#enable')).toBeDisabled();
  }
  expect(await page.evaluate(()=>window.authFixture.revocations)).toBe(2);
  await submit('timeout');
  await expect(auth).toHaveText('Iniciando sesión…');
  await expect(button).toBeDisabled();
  await page.clock.runFor(25001);
  await expect(auth).toContainText('agotó el tiempo de espera');
  await expect(button).toBeEnabled();
  await submit('inactive');
  await expect(auth).toHaveText('Sesión iniciada. Configuración del vehículo incompleta.');
  await expect(page.locator('#session')).toContainText('Comprador ficticio');
  await expect(page.locator('#enable')).toBeDisabled();
  await expect(page.locator('#mode')).toHaveText('Modo local');
  const storage=await page.evaluate(()=>({local:localStorage.length,session:sessionStorage.length,
    validPayload:window.authFixture.validPayload}));
  expect(storage).toEqual({local:0,session:0,validPayload:true});
  await expect(page.locator('body')).not.toContainText(/FICTICIO-1234|RESPUESTA-PRIVADA-DE-PRUEBA|v{43}/);
  await page.locator('#sign-out').click();
  await expect(page.locator('#session')).toHaveText('Sesión sin iniciar.');
  expect(boundary).toEqual([]);
});

test('salud informa red, timeout, HTTP, JSON, contrato y RDS por separado', async ({page}) => {
  const boundary=[];
  await servePlatformFixture(page, boundary);
  await page.clock.install();
  await page.addInitScript(()=>{
    const fixture=window.healthFixture={mode:'network'};
    window.fetch=async (url,options)=>{
      const endpoint=new URL(url).pathname;
      if(endpoint==='/health/database') return fixture.mode==='rds'
        ? new Response(null,{status:503}) : Response.json({status:'ok',database:'available'});
      if(endpoint!=='/') throw new Error('Ruta inesperada del doble');
      switch(fixture.mode){
        case 'network': throw new TypeError('Fallo simulado');
        case 'http': return new Response(null,{status:502});
        case 'unexpected': return Response.json({},{status:201});
        case 'json': return new Response('{');
        case 'contract': return Response.json({status:'ok'});
        case 'timeout': return new Promise((_,reject)=>options.signal
          .addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
        default: return Response.json({status:'ok',service:'Doble',environment:'development'});
      }
    };
  });
  await page.goto(platformOrigin+path);
  const detail=page.locator('#api-detail');
  const check=mode=>page.evaluate(value=>{
    window.healthFixture.mode=value;
    window.dispatchEvent(new Event('online'));
  },mode);
  await expect(detail).toContainText('CORS y otros fallos de red');
  for(const [mode,message] of [
    ['http','HTTP 502'],['unexpected','HTTP 201 · Código HTTP inesperado'],
    ['json','JSON válido'],['contract','no coincide con el contrato'],
  ]){
    await check(mode);
    await expect(detail).toContainText(message);
    await expect(page.locator('#api-state')).toHaveText('No disponible');
    await expect(page.locator('#rds-state')).toHaveText('Sin verificar');
  }
  await check('timeout');
  await page.clock.runFor(25001);
  await expect(detail).toContainText('agotó el tiempo de espera');
  await check('rds');
  await expect(page.locator('#api-state')).toHaveText('Disponible');
  await expect(detail).toHaveText('');
  await expect(page.locator('#rds-state')).toHaveText('No disponible');
  await expect(page.locator('#rds-detail')).toContainText('HTTP 503');
  await check('ok');
  await expect(page.locator('#rds-state')).toHaveText('Disponible');
  await expect(page.locator('#rds-detail')).toHaveText('');
  expect(boundary).toEqual([]);
});

async function readyPlatformLab(page, boundary) {
  await servePlatformFixture(page, boundary);
  await page.clock.install();
  await page.addInitScript(()=>{
    const fixture={requests:[], sockets:[], revision:'705,921,922', dispatch:'sin_dispositivo', issued:0,
      failHealth:false, wallShift:0, armClickedAt:0, stopFailure:null, stopEvent:'unique'};
    window.fixture=fixture;
    const now=Date.now.bind(Date);
    Date.now=()=>now()+fixture.wallShift;
    document.addEventListener('click',event=>{
      if(event.target.closest('#enable')) fixture.armClickedAt=performance.now();
    },true);
    const ticket=()=>String(++fixture.issued).padStart(43,'z');
    const token='x'.repeat(43);
    const time='2026-11-27T01:02:03.123456';
    const row=(id,code,name)=>({id_comando:id,id_vehiculo:1,nombre:name,codigo:code,descripcion:null,activo:true});
    const initial={tipo_evento:'estado_actual',id_vehiculo:1,comando:null,codigo:null,timestamp:null,estado:null};
    window.WebSocket=class extends EventTarget {
      constructor(url,protocols){
        super(); this.url=url; this.protocols=protocols; this.protocol='iot43'; this.readyState=0;
        fixture.sockets.push(this);
        setTimeout(()=>{if(this.readyState!==0)return;this.readyState=1;this.dispatchEvent(new Event('open'));this.frame(initial);},15);
      }
      frame(data){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));}
      close(){this.readyState=3;this.dispatchEvent(new Event('close'));}
    };
    window.fetch=async (url,options)=>{
      const p=new URL(url).pathname;
      fixture.requests.push({path:p,method:options.method,body:p.endsWith('/movimientos') ? options.body : undefined});
      if(p==='/')return fixture.failHealth ? new Response(null,{status:503}) :
        Response.json({status:'ok',service:'Doble',environment:'development'});
      if(p==='/health/database')return Response.json({status:'ok',database:'available'});
      if(p==='/plataforma/sesion'&&options.method==='POST'){
        return Response.json({token,id:7,rol:'usuario',nombre:'Cuenta ficticia',vehiculo:null,
          vence:new Date(Date.now()+60000).toISOString()});
      }
      if(p==='/plataforma/sesion'&&options.method==='DELETE')return new Response(null,{status:204});
      if(options.headers.Authorization!=='Bearer '+token)return new Response(null,{status:401});
      if(p==='/plataforma/vehiculos')return Response.json([{id_vehiculo:1,nombre:'Unidad ficticia'}]);
      if(p.endsWith('/vehiculos/1'))return Response.json({id_vehiculo:1,nombre:'Unidad ficticia',activo:true,
        modelo:'Mini RC Forklift HJ2025-1D',descripcion:null,microcontrolador:null,fecha_registro:null});
      if(p.endsWith('/despacho'))return Response.json({estado:fixture.dispatch,demo_original:false,
        demo_original_pendiente:false,revision_comandos:fixture.revision});
      if(p.endsWith('/comandos'))return Response.json([row(705,0,'DETENER'),row(921,8,'DERECHA'),row(922,1,'AVANZAR')]
        .filter(entry=>fixture.revision.split(',').includes(String(entry.id_comando))));
      if(p.endsWith('/ticket'))return Response.json({ticket:ticket()},{status:201});
      if(p.endsWith('/movimientos')){
        const {id_comando}=JSON.parse(options.body);
        if(id_comando===705&&fixture.stopFailure==='timeout'){
          return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
        }
        if(id_comando===705&&fixture.stopFailure==='network')throw new TypeError('Fallo simulado');
        const [codigo,comando]={705:[0,'DETENER'],921:[8,'DERECHA'],922:[1,'AVANZAR']}[id_comando];
        const common={id_vehiculo:1,id_comando,comando,codigo,conectado:false,origen:'API'};
        const ws=fixture.sockets.at(-1);
        if(ws.readyState===1) {
          const event={...common,id_evento:String(fixture.requests.length).padStart(32,'0'),
            tipo_evento:'movimiento',timestamp:time};
          if(codigo!==0 || fixture.stopEvent!=='wrong') ws.frame(event);
          else ws.frame({...event,timestamp:'2026-11-27T01:02:04.123456'});
          if(codigo===0 && fixture.stopEvent==='duplicate') ws.frame({...event,id_evento:'b'.repeat(32)});
        }
        return Response.json({...common,resultado:'ok',fecha_actualizacion:time});
      }
      throw new Error('Ruta imprevista: '+p);
    };
  });
  await page.goto(platformOrigin+path);
  const shapes=await calibratePlatformCamera(page);
  const {left,across,feed}=shapes;
  await feed([across,left],[2000,2250]);
  await expect(page.locator('#count')).toHaveText('42 / 42 landmarks');
  await expect(page.locator('#stable')).toHaveText('DERECHA');
  await expect(page.locator('#http-result')).toHaveText('Sin solicitud HTTP.');
  await page.locator('#email').fill('ejemplo@example.invalid');
  await page.locator('#password').fill('SOLO-FIXTURE');
  await page.locator('#sign-in').click();
  await page.clock.runFor(50);
  await expect(page.locator('#password')).toHaveValue('');
  await expect(page.locator('#wss-state')).toHaveText('Disponible');
  await expect(page.locator('#auth-status')).toHaveText('Sesión iniciada correctamente.');
  await expect(page.locator('#ws-event')).toContainText('Estado inicial');
  return shapes;
}

async function calibratePlatformCamera(page) {
  if (await page.locator('#start-camera').isEnabled()) await page.locator('#start-camera').click();
  await expect(page.locator('#camera-state')).toHaveText('Disponible');
  const aspect=await page.locator('#video').evaluate(v=>v.videoWidth/v.videoHeight);
  const feed=(hands,times)=>page.evaluate(({hands,times,aspect})=>
    times.forEach(now=>window.pushHands(hands,aspect,now)),{hands,times,aspect});
  const right=hand('Right',FIST,{aspect}), left=hand('Left',FIST,{aspect});
  const up=hand('Right',INDEX,{aspect}), across=hand('Right',INDEX,{aspect,direction:90});
  await page.locator('#calibrate').click();
  for(const [index,shape] of [right,left,up,across].entries()) {
    await feed([shape],[0,100,200,350].map(t=>t+index*500));
  }
  await expect(page.locator('#calibration-hint')).toContainText('Calibración válida');
  return {left,right,across,up,aspect,feed};
}

async function recordForArming(page, hands, aspect, {
  start=4250,end=4950,step=50,duration=0,stalled=false,frozen=false,interruption=false,
}={}) {
  await page.evaluate(({hands,aspect,start,end,step,duration,stalled,frozen,interruption})=>{
    const clickedAt=window.fixture.armClickedAt;
    for(let time=start;time<=end;time+=step) {
      setTimeout(()=>{
        const now=performance.now();
        const sampledAt=frozen ? clickedAt+start : now-duration;
        window.pushHands(hands,aspect,now,stalled ? now-70 : undefined,{sampledAt,completedAt:now});
      },Math.max(0,clickedAt+time-performance.now()));
      if(interruption && time+step<=end){
        setTimeout(()=>window.pushHands([],aspect,performance.now(),clickedAt+time-duration),
          Math.max(0,clickedAt+time+step-5-performance.now()));
      }
    }
  },{hands,aspect,start,end,step,duration,stalled,frozen,interruption});
}

async function armWithFists(page, fists, aspect) {
  await page.locator('#enable').click();
  await recordForArming(page,fists,aspect);
  await page.clock.runFor(5000);
  await expect(page.locator('#mode')).toHaveText('Envío remoto habilitado');
}

const actualFrame=(page,hands,aspect)=>page.evaluate(({hands,aspect})=>{
  const now=performance.now();
  window.pushHands(hands,aspect,now);
  return now;
},{hands,aspect});

async function enterAmbiguityPause(page, shapes) {
  const {left,aspect}=shapes;
  const ambiguous=[left,naturalHand('Right','EEEEE',{aspect})];
  await actualFrame(page,ambiguous,aspect);
  await page.clock.runFor(200);
  await actualFrame(page,ambiguous,aspect);
}

async function holdCurrentFists(page,hands,aspect,duration) {
  await page.evaluate(({hands,aspect,duration})=>{
    for(let offset=20;offset<=duration;offset+=50) {
      setTimeout(()=>window.pushHands(hands,aspect,performance.now()),offset);
    }
  },{hands,aspect,duration});
  await page.clock.runFor(duration+25);
}

test('la pausa espera STOP único, exige puños nuevos y confirma una transición nueva de 250 ms',async ({page})=>{
  const boundary=[];
  const shapes=await readyPlatformLab(page,boundary);
  const {left,right,up,aspect}=shapes;
  const fists=[left,right];
  const ids=()=>page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos'))
    .map(r=>JSON.parse(r.body).id_comando));
  await page.locator('#hardware').check();
  await armWithFists(page,fists,aspect);
  await actualFrame(page,[left,up],aspect);
  await page.clock.runFor(251);
  await actualFrame(page,[left,up],aspect);
  await expect.poll(ids).toEqual([922]);
  await enterAmbiguityPause(page,shapes);
  await expect(page.locator('#security-state')).toHaveText('PAUSADO');
  await expect(page.locator('#mode')).toHaveText('Control en pausa por gesto ambiguo');
  await expect(page.locator('#disable')).toBeVisible();
  await expect(page.locator('#pause-instruction')).toContainText('Esperando confirmación HTTP/WSS');
  await expect.poll(ids).toEqual([922,705]);
  await holdCurrentFists(page,fists,aspect,1200);
  await expect(page.locator('#security-state')).toHaveText('PAUSADO');
  await page.clock.runFor(3900);
  await expect(page.locator('#pause-instruction')).toContainText('evento WSS compatible');
  expect(await page.locator('#pause-progress').evaluate(node=>node.value)).toBe(0);
  await actualFrame(page,[left,up],aspect);
  await page.clock.runFor(250);
  await actualFrame(page,[left,up],aspect);
  await expect(page.locator('#combined-state')).toHaveText('Bloqueada · pausa por gesto ambiguo');
  await holdCurrentFists(page,fists,aspect,1120);
  await expect(page.locator('#mode')).toHaveText('Envío remoto habilitado');
  expect(await ids()).toEqual([922,705]);
  await actualFrame(page,[left,up],aspect);
  await page.clock.runFor(251);
  await actualFrame(page,[left,up],aspect);
  await expect.poll(ids).toEqual([922,705,922]);
  await actualFrame(page,fists,aspect);
  await expect.poll(ids).toEqual([922,705,922,705]);
  expect(boundary).toEqual([]);
});

test('correlación de otro STOP, duplicidad de coincidencias y pérdida de API o WSS cancelan la pausa',async ({page})=>{
  const boundary=[];
  const shapes=await readyPlatformLab(page,boundary);
  const {left,right,aspect}=shapes;
  await page.locator('#hardware').check();
  const fists=[left,right];
  for(const behavior of ['wrong','duplicate','wss','api']){
    await page.evaluate(value=>{window.fixture.stopEvent=value;},behavior);
    await armWithFists(page,fists,aspect);
    await enterAmbiguityPause(page,shapes);
    if(behavior==='wrong') await page.clock.runFor(5100);
    if(behavior==='wss') await page.evaluate(()=>window.fixture.sockets.at(-1).close());
    if(behavior==='api') await page.evaluate(()=>{
      window.fixture.failHealth=true;
      window.dispatchEvent(new Event('online'));
    });
    await expect(page.locator('#security-state')).toHaveText('ERROR');
    await expect(page.locator('#pause-countdown')).toBeHidden();
    await expect(page.locator('#arm-feedback')).toContainText(behavior==='wss'?'Canal WSS desconectado':
      behavior==='api'?'API no disponible':'DETENER carece de confirmación WSS suficiente');
    await holdCurrentFists(page,fists,aspect,1120);
    await expect(page.locator('#security-state')).toHaveText('ERROR');
    if(behavior==='wss'){
      await page.clock.runFor(1500);
      await expect(page.locator('#wss-state')).toHaveText('Disponible');
    }
  }
  expect(await page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos'))
    .map(r=>JSON.parse(r.body).id_comando))).toEqual([705,705,705,705]);
  expect(boundary).toEqual([]);
});

test('el panel permanece accesible en móvil y sólo envía tras armar con fotogramas nuevos', async ({page}) => {
  await page.setViewportSize({width:390,height:720});
  const boundary=[];
  const {left,right,across,up,aspect,feed}=await readyPlatformLab(page,boundary);
  await page.locator('#hardware').check();
  await feed([], [2280]);
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  const scrollBefore=await page.evaluate(()=>window.scrollY);
  expect(scrollBefore).toBeGreaterThan(0);
  const enable=page.locator('#enable'), panel=page.locator('.remote-panel');
  const orders=()=>page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos'))
    .map(r=>JSON.parse(r.body).id_comando));
  await expect(enable).toBeEnabled();
  await expect(enable).toBeInViewport({ratio:1});
  await enable.click();
  await expect(page.locator('#mode')).toHaveText('Preparando envío');
  await expect(page.locator('#arm-countdown')).toContainText('Coloca ambos puños frente a la cámara.');
  await expect(page.locator('#arm-time')).toHaveText('5 s');
  await expect(page.locator('#cancel-arm')).toBeFocused();
  await expect(panel).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>window.scrollY)).toBe(scrollBefore);
  await page.clock.runFor(1050);
  await expect(page.locator('#arm-time')).toHaveText('4 s');
  expect(await page.locator('#arm-progress').evaluate(node=>node.value)).toBeGreaterThan(1000);
  await feed([left,across],[2400,2650]);
  await expect(page.locator('#stable')).toHaveText('DERECHA');
  expect(await orders()).toEqual([]);
  await recordForArming(page,[left,right],aspect);
  await page.clock.runFor(4000);
  await expect(page.locator('#mode')).toHaveText('Envío remoto habilitado');
  await expect(page.locator('#disable')).toBeInViewport({ratio:1});
  await expect(page.locator('#enable')).toBeHidden();
  expect(await orders()).toEqual([]);
  await feed([left,right],[7000,7050,7100]);
  expect(await orders()).toEqual([]);
  // Una transición ambigua real durante menos de 200 ms mantiene el armado.
  await feed([left,naturalHand('Right','EEEEE',{aspect})],[7150,7190]);
  await feed([left,up],[7200,7449]);
  expect(await orders()).toEqual([]);
  await feed([left,up],[7450]);
  await expect.poll(orders).toEqual([922]);
  await feed([left,right],[7500]);
  await expect.poll(orders).toEqual([922,705]);
  await page.locator('#disable').click();
  await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
  await expect(page.locator('#arm-feedback')).toHaveText('Envío deshabilitado manualmente.');
  await expect.poll(orders).toEqual([922,705,705]);
  expect(boundary).toEqual([]);
});

test('el vencimiento rechaza un puño, direcciones, evidencia antigua o video congelado', async ({page}) => {
  const boundary=[];
  const {left,right,across,aspect,feed}=await readyPlatformLab(page,boundary);
  await page.locator('#hardware').check();
  const enable=page.locator('#enable');
  for (const [hands, options, reason] of [
    [[right],{end:6950},'La última postura no mostró ambos puños.'],
    [[left,across],{end:6950},'La última postura no mostró ambos puños.'],
    [[left,right],{start:3600,end:4400},'La cámara no entregó fotogramas nuevos al finalizar.'],
    [[left,right],{end:6950,frozen:true},'La cámara no entregó fotogramas nuevos al finalizar.'],
    [[left,right],{end:6950,stalled:true},'La cámara no entregó fotogramas nuevos al finalizar.'],
  ]){
    await enable.click();
    await recordForArming(page,hands,aspect,options);
    await page.clock.runFor(5000);
    await expect(page.locator('#arm-instruction')).toHaveText('Confirmando ambos puños. Mantén la posición.');
    await page.clock.runFor(2000);
    await expect(page.locator('#arm-countdown')).toBeHidden();
    await expect(page.locator('#arm-feedback')).toContainText(reason);
    await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
    await expect(enable).toBeEnabled();
  }
  await feed([left,right],[9000,9250]);
  await page.clock.runFor(5200);
  await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
  expect(await page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos')))).toEqual([]);
  expect(boundary).toEqual([]);
});

test('un cuadro nuevo puede confirmar en la fase adicional pese a avisos breves entre resultados', async ({page}) => {
  const boundary=[];
  const {left,right,aspect,feed}=await readyPlatformLab(page,boundary);
  await page.locator('#hardware').check();
  await page.locator('#enable').click();
  await recordForArming(page,[left,right],aspect,{start:4870,end:5350,step:80,duration:75,interruption:true});
  await page.clock.runFor(5001);
  await expect(page.locator('#arm-instruction')).toHaveText('Confirmando ambos puños. Mantén la posición.');
  await expect(page.locator('#arm-time')).toHaveText('2 s');
  await page.clock.runFor(450);
  await expect(page.locator('#mode')).toHaveText('Envío remoto habilitado');
  await expect(page.locator('#arm-countdown')).toBeHidden();
  const posts=()=>page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos')).length);
  expect(await posts()).toBe(0);
  const stillTrackedAt=await actualFrame(page,[left,right],aspect);
  await feed([],[stillTrackedAt+50,stillTrackedAt+249]);
  await expect(page.locator('#mode')).toHaveText('Envío remoto habilitado');
  await feed([],[stillTrackedAt+250]);
  await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
  await expect(page.locator('#arm-feedback')).toHaveText('Pérdida de seguimiento.');
  await expect.poll(posts).toBe(1);
  await feed([left,right],[9400,9700]);
  await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
  expect(await posts()).toBe(1);
  await armWithFists(page,[left,right],aspect);
  await page.evaluate(()=>{window.fixture.wallShift=8100;});
  await feed([left,right],[10000]);
  await expect(page.locator('#arm-feedback')).toHaveText('El despacho está desactualizado.');
  expect(await posts()).toBe(1);
  expect(boundary).toEqual([]);
});

test('el primer DETENER remoto real distingue timeout y fallo de comunicación sin reintentos', async ({page}) => {
  const boundary=[];
  const {left,right,aspect,feed}=await readyPlatformLab(page,boundary);
  await page.locator('#hardware').check();
  const count=()=>page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos')).length);
  for (const [index, failure] of ['timeout','network'].entries()) {
    await page.evaluate(value=>{window.fixture.stopFailure=value;},failure);
    await armWithFists(page,[left,right],aspect);
    await feed([left,right],[7000,7100]);
    expect(await count()).toBe(index);
    await page.keyboard.press('Escape');
    if (failure==='timeout') {
      await page.clock.runFor(4800);
      await expect(page.locator('#mode')).toHaveText('Envío remoto habilitado');
      await page.clock.runFor(250);
    }
    await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
    await expect(page.locator('#arm-feedback')).toHaveText(failure==='timeout'
      ? 'Timeout HTTP al enviar DETENER.' : 'Error de comunicación al enviar DETENER.');
    await expect(page.locator('#http-result')).toContainText('DETENER sin confirmación HTTP');
    await page.clock.runFor(5300);
    await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
    expect(await count()).toBe(index+1);
  }
  expect(boundary).toEqual([]);
});

test('acciones manuales, página oculta y pérdida de autorización cancelan la preparación', async ({page}) => {
  const boundary=[];
  await readyPlatformLab(page,boundary);
  const hardware=page.locator('#hardware');
  const enable=page.locator('#enable');
  await hardware.check();
  const cancelWith=async (action, reason)=>{
    await enable.click();
    await expect(page.locator('#mode')).toHaveText('Preparando envío');
    await action();
    await expect(page.locator('#arm-countdown')).toBeHidden();
    await expect(page.locator('#arm-feedback')).toContainText(reason);
  };
  await cancelWith(()=>page.locator('#cancel-arm').click(),'El operador canceló');
  await cancelWith(()=>page.keyboard.press('Escape'),'Esc');
  await cancelWith(()=>page.locator('#stop').click(),'DETENER');
  await cancelWith(()=>hardware.uncheck(),'Confirmación de hardware retirada');
  await expect(enable).toBeDisabled();
  await hardware.check();
  await cancelWith(()=>page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  }),'La página dejó de estar visible');
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await cancelWith(()=>page.evaluate(()=>{
    window.fixture.failHealth=true;
    window.dispatchEvent(new Event('online'));
  }),'API no disponible');
  await expect(page.locator('#mode')).toHaveText('Error de conexión');
  await page.evaluate(()=>{
    window.fixture.failHealth=false;
    window.dispatchEvent(new Event('online'));
  });
  await cancelWith(()=>page.evaluate(()=>window.fixture.sockets.at(-1).close()),'Canal WSS desconectado');
  await page.clock.runFor(1500);
  await cancelWith(async ()=>{
    await page.evaluate(()=>{window.fixture.wallShift=8100;});
    await page.clock.runFor(70);
  },'El despacho está desactualizado');
  await page.evaluate(()=>{window.fixture.wallShift=0;});
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.clock.runFor(80);
  await cancelWith(async ()=>{
    await page.evaluate(()=>{window.fixture.revision='705';});
    await page.clock.runFor(3001);
  },'Cambió la revisión del catálogo');
  await cancelWith(()=>page.context().setOffline(true),'Red desconectada');
  await page.context().setOffline(false);
  await cancelWith(()=>page.locator('#sign-out').click(),'Se cerró la sesión');
  await page.clock.runFor(5100);
  await expect(enable).toBeDisabled();
  expect(await page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos')))).toEqual([]);
  expect(boundary).toEqual([]);
});

test('el armado pendiente se cancela si caduca la sesión o se cierra la cámara', async ({page}) => {
  const boundary=[];
  await readyPlatformLab(page,boundary);
  await page.locator('#hardware').check();
  const enable=page.locator('#enable');
  await enable.click();
  await page.locator('#calibrate').click();
  await expect(page.locator('#arm-feedback')).toContainText('Se invalidó la calibración');
  await expect(enable).toBeDisabled();

  await calibratePlatformCamera(page);
  await page.locator('#hardware').check();
  await enable.click();
  await page.locator('#close-camera').click();
  await expect(page.locator('#arm-feedback')).toContainText('Cámara cerrada');

  await calibratePlatformCamera(page);
  await page.locator('#hardware').check();
  await enable.click();
  await page.evaluate(()=>{window.fixture.wallShift=61000;});
  await page.clock.runFor(300);
  await expect(page.locator('#arm-feedback')).toContainText('caducó');
  await expect(page.locator('#mode')).toHaveText('Envío deshabilitado');
  await expect(enable).toBeDisabled();
  expect(await page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos')))).toEqual([]);
  expect(boundary).toEqual([]);
});

test('flujo aislado en navegador con dobles de detector, REST y WSS', async ({page}) => {
  const boundary=[];
  const {left,right,across,aspect,feed}=await readyPlatformLab(page,boundary);
  const fists=[left,right];
  await expect(page.locator('#enable')).toBeDisabled();
  await page.locator('#hardware').check();
  await feed([across],[2260,2270]);
  await expect(page.locator('#enable')).toBeEnabled();
  await expect(page.locator('#right-preview')).toHaveText('DERECHA · postura válida');
  expect(await page.evaluate(()=>window.fixture.requests.filter(r=>r.path.endsWith('/movimientos')))).toEqual([]);
  await feed([across,left],[2300]);
  await armWithFists(page,fists,aspect);
  await feed([across,left],[2400,2650,2700]);
  await expect(page.locator('#correlation')).toContainText('Evento compatible');
  await expect(page.locator('#http-result')).toHaveText('Aceptado por HTTP.');
  await page.keyboard.press('Escape');
  await expect(page.locator('#http-result')).toContainText('Evento WSS compatible');
  await expect(page.locator('#ws-event')).toContainText('DETENER');
  await page.evaluate(()=>window.fixture.sockets[0].close());
  await expect(page.locator('#security-state')).toHaveText('ERROR');
  await page.clock.runFor(1500);
  await expect.poll(()=>page.evaluate(()=>window.fixture.issued)).toBe(2);
  await expect(page.locator('#wss-state')).toHaveText('Disponible');
  await feed([across,left],[3000,3350]);
  await expect(page.locator('#security-state')).toHaveText('ERROR');
  await armWithFists(page,fists,aspect);
  await page.evaluate(()=>{window.fixture.revision='705';});
  await page.clock.runFor(3001);
  await expect(page.locator('#security-state')).toHaveText('ERROR',{timeout:6500});
  await expect(page.locator('#enable')).toBeEnabled();
  await armWithFists(page,fists,aspect);
  await feed([across,left],[4000,4350]);
  await expect(page.locator('#requested')).toHaveText('DERECHA · Sin envío');
  await page.evaluate(()=>{window.fixture.dispatch='disponible_sin_ack';});
  await page.clock.runFor(3001);
  await expect(page.locator('#security-state')).toHaveText('ERROR',{timeout:6500});
  await expect(page.locator('#http-result')).toContainText('DETENER no pudo enviarse');
  await page.evaluate(()=>{window.fixture.dispatch='inhibido';});
  await page.clock.runFor(3001);
  await expect(page.locator('#enable')).toBeEnabled({timeout:6500});
  await armWithFists(page,fists,aspect);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('#security-state')).toHaveText('ERROR');
  await expect(page.locator('#http-result')).toContainText('Evento WSS compatible');
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await armWithFists(page,fists,aspect);
  await page.context().setOffline(true);
  await expect(page.locator('#security-state')).toHaveText('ERROR');
  await expect(page.locator('#api-state')).toHaveText('No disponible');
  await expect(page.locator('#rds-state')).toHaveText('Sin verificar');
  await expect(page.locator('#http-result')).toContainText('DETENER no pudo enviarse');
  await page.context().setOffline(false);
  await page.locator('#sign-out').click();
  await expect(page.locator('#session')).toHaveText('Sesión sin iniciar.');
  const details=await page.evaluate(()=>({
    orderIds:window.fixture.requests.filter(r=>r.path.endsWith('/movimientos')).map(r=>JSON.parse(r.body).id_comando),
    protocols:window.fixture.sockets.map(s=>s.protocols),local:localStorage.length,session:sessionStorage.length,
  }));
  expect(details.orderIds).toEqual([921,705,705,705,705]);
  expect(details.protocols.map(p=>p[0])).toEqual(['iot43','iot43']);
  expect(details.protocols[0][1]).not.toEqual(details.protocols[1][1]);
  expect(details.local+details.session).toBe(0);
  expect(boundary).toEqual([]);
});
