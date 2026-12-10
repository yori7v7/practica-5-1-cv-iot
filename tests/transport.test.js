import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, catalogFor, eligibility, safeDispatch } from '../js/api-client.js';
import { Correlation } from '../js/correlation.js';
import { WsClient, socketUrl, validEvent } from '../js/ws-client.js';

const base = 'https://laboratory.example.invalid';
const timestamp = '2026-11-27T01:02:03.123456';
const row = (id,code,name) => ({id_comando:id,id_vehiculo:1,nombre:name,codigo:code,descripcion:null,activo:true});
const catalog = () => catalogFor([row(107,0,'DETENER'),row(308,8,'DERECHA')],1);
const body = {resultado:'ok',id_vehiculo:1,id_comando:308,comando:'DERECHA',codigo:8,origen:'API',
  conectado:false,fecha_actualizacion:timestamp};
const movement = {id_evento:'a'.repeat(32),tipo_evento:'movimiento',id_vehiculo:1,id_comando:308,
  comando:'DERECHA',codigo:8,timestamp,conectado:false,origen:'API'};
const initial = {tipo_evento:'estado_actual',id_vehiculo:1,comando:null,codigo:null,timestamp:null,estado:null};
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));

test('catálogo traduce código a ID de unidad y detecta filas defectuosas', () => {
  assert.deepEqual(catalog().get(8),{id:308,code:8,name:'DERECHA'});
  assert.equal(catalog().get(0).id,107);
  assert.equal(catalog().get(64),undefined);
  for (const rows of [[row(0,0,'DETENER')],[row('5',1,'X')],[row(4,1,'X'),row(4,2,'Y')],
    [row(4,1,'X'),row(5,1,'Y')],[{...row(5,1,'X'),id_vehiculo:2}]]) {
    assert.throws(()=>catalogFor(rows,1),{kind:'format'});
  }
  assert.throws(()=>catalogFor([],0),{kind:'format'});
});

test('gate exige todos los requisitos y DETENER autorizado con despacho reciente', () => {
  const now = Date.now();
  const context = { session:{rol:'usuario',vence:new Date(now+10000).toISOString()},
    unit:{id_vehiculo:1,activo:true},catalog:catalog(),dispatch:{estado:'sin_dispositivo',demo_original:false,
      demo_original_pendiente:false,revision_comandos:'107,308'},checkedAt:now,now,hardwareOff:true,
    api:true,online:true,ws:true,camera:true,calibration:true,catalogReady:true };
  assert.deepEqual(eligibility(context),{stop:true,operate:true});
  for (const key of ['hardwareOff','api','online','ws','camera','calibration','catalogReady']) {
    assert.equal(eligibility({...context,[key]:false}).operate,false);
  }
  for (const overrides of [{checkedAt:now-8001},{unit:{id_vehiculo:4,activo:true}},{catalog:new Map()},
    {session:{rol:'administrador',vence:context.session.vence}},{session:{rol:'usuario',vence:new Date(now).toISOString()}},
    {dispatch:{...context.dispatch,estado:'disponible_sin_ack'}},{dispatch:{...context.dispatch,estado:'?'}},
    {dispatch:{...context.dispatch,revision_comandos:'308'}}]) {
    assert.deepEqual(eligibility({...context,...overrides}),{stop:false,operate:false});
  }
  assert.equal(safeDispatch({...context.dispatch,estado:'inhibido'},now,now),true);
  assert.deepEqual(eligibility({...context,ws:false}),{stop:true,operate:false});
});

test('POST de orden usa el ID real y valida todos los campos de respuesta; no envía 64', async () => {
  let calls = 0;
  const api = new ApiClient({base,fetchImpl:async (url,opts)=>{
    calls++;
    assert.equal(url.pathname,'/plataforma/vehiculos/1/movimientos');
    assert.equal(opts.method,'POST');
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.headers.Authorization,'Bearer FICTICIO');
    assert.equal(opts.headers['Content-Type'],'application/json');
    assert.deepEqual(JSON.parse(opts.body),{id_comando:308,duracion_ms:5000,modalidad:'gestos'});
    return Response.json(body);
  }});
  assert.deepEqual(await api.sendCommand('FICTICIO',1,catalog().get(8)),body);
  assert.throws(()=>api.sendCommand('FICTICIO',1,{id:64,code:64,name:'DEMO_ORIGINAL'}),{kind:'input'});
  assert.throws(()=>api.sendCommand('FICTICIO',1,{id:NaN,code:0}),{kind:'input'});
  assert.throws(()=>api.sendCommand('FICTICIO',-1,catalog().get(8)),{kind:'input'});
  for (const key of Object.keys(body)) {
    const response = Object.fromEntries(Object.entries(body).filter(([field])=>field!==key));
    const broken = new ApiClient({base,fetchImpl:async()=>Response.json(response)});
    await assert.rejects(broken.sendCommand(null,1,catalog().get(8)),{kind:'format'});
  }
  assert.equal(calls,1);
});

test('maneja timeout, HTTP no exitoso, 401 y JSON inválido', async () => {
  const timeout = new ApiClient({base,timeout:5,fetchImpl:(_, options)=>new Promise((_,reject)=>
    options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}))});
  await assert.rejects(timeout.health(),{kind:'timeout'});
  let bad;
  const unauthorized = new ApiClient({base,onUnauthorized:token=>{bad=token;},
    fetchImpl:async()=>new Response(null,{status:401})});
  await assert.rejects(unauthorized.vehicles('FICTICIO'),{kind:'http',status:401});
  assert.equal(bad,'FICTICIO');
  const invalid = new ApiClient({base,fetchImpl:async()=>new Response('{')});
  await assert.rejects(invalid.health(),{kind:'format'});
  const offline = new ApiClient({base,fetchImpl:async()=>{throw new Error();}});
  await assert.rejects(offline.health(),{kind:'network'});
});

test('salud e inicio tienen margen adicional y el envío, despacho y ticket mantienen 5000 ms', async ({mock}) => {
  mock.timers.enable({apis:['setTimeout']});
  const signals = new Map();
  const api = new ApiClient({base,fetchImpl:(url,options)=>new Promise((_,reject)=>{
    signals.set(url.pathname,options.signal);
    options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true});
  })});
  const completion=Promise.allSettled([
    api.health(), api.database(), api.login('demo@example.invalid','FICTICIO'),
    api.vehicles('FICTICIO'), api.vehicle('FICTICIO',1), api.dispatch('FICTICIO',1),
    api.ticket('FICTICIO',1), api.sendCommand('FICTICIO',1,catalog().get(8)),
  ]);
  mock.timers.tick(4999);
  assert.ok([...signals.values()].every(signal=>!signal.aborted));
  mock.timers.tick(1);
  for (const [path,signal] of signals) {
    assert.equal(signal.aborted, /\/(despacho|ticket|movimientos)$/.test(path), path);
  }
  mock.timers.tick(20000);
  assert.ok([...signals.values()].every(signal=>signal.aborted));
  for (const response of await completion) {
    assert.equal(response.status,'rejected');
    assert.equal(response.reason.kind,'timeout');
  }
});

test('autenticación, diagnóstico y emisión de ticket respetan método, cuerpo y estado', async () => {
  const token = 'x'.repeat(43), ticket = 'y'.repeat(43);
  const api = new ApiClient({base, fetchImpl:async(url,options)=>{
    switch (url.pathname) {
      case '/': return Response.json({status:'ok',service:'Doble',environment:'development'});
      case '/health/database': return Response.json({status:'ok',database:'available'});
      case '/plataforma/sesion':
        if (options.method==='DELETE') return new Response(null,{status:204});
        assert.equal(options.method,'POST');
        assert.deepEqual(JSON.parse(options.body),{email:'demo@example.invalid',password:'FICTICIO'});
        return Response.json({token,id:10,nombre:'Prueba',rol:'usuario',vehiculo:null,
          vence:new Date(Date.now()+60000).toISOString()});
      case '/plataforma/vehiculos/1/ticket':
        assert.equal(options.body,undefined);
        assert.equal(options.method,'POST');
        assert.equal(options.headers.Authorization,'Bearer '+token);
        return Response.json({ticket},{status:201});
      default: throw new Error('Ruta imprevista');
    }
  }});
  assert.equal((await api.login('demo@example.invalid','FICTICIO')).token,token);
  assert.equal((await api.health()).service,'Doble');
  assert.equal((await api.database()).database,'available');
  assert.equal((await api.ticket(token,1)).ticket,ticket);
  assert.equal(await api.logout(token),null);
});

test('correlación admite evento anticipado, deduplica y detecta ambigüedad', () => {
  const observations = new Correlation(catalog().get(8),1);
  assert.equal(observations.observe(movement,0).status,'pending');
  assert.equal(observations.accept(body,10).status,'compatible');
  assert.equal(observations.observe({...movement},20).status,'compatible');
  assert.equal(observations.observe({...movement,id_evento:'b'.repeat(32)},30).status,'ambiguous');
  const late = new Correlation(catalog().get(8),1);
  late.accept(body,10);
  assert.equal(late.observe(movement,6010).status,'pending');
  assert.equal(late.observe({...movement,timestamp:null},100).status,'pending');
  assert.equal(late.observe({...movement,id_vehiculo:2},120).status,'pending');
});

test('WSS valida ruta, instantánea, unidad y tipos', () => {
  assert.equal(socketUrl(1,base),'wss://laboratory.example.invalid/plataforma/ws/vehiculos/1');
  assert.throws(()=>socketUrl(-1,base));
  assert.throws(()=>socketUrl(1,'http://laboratory.example.invalid'));
  assert.equal(validEvent(initial,1),true);
  assert.equal(validEvent(movement,1),true);
  assert.equal(validEvent({...movement,id_vehiculo:4},1),false);
  assert.equal(validEvent({...movement,id_comando:'308'},1),false);
});

test('reconexión usa tickets distintos y se detiene al agotar el límite', async () => {
  const sockets=[], used=new Set(), states=[], seen=[];
  class FakeSocket extends EventTarget {
    constructor(url,protocols) {
      super();
      assert.equal(url,socketUrl(1,base));
      assert.equal(protocols[0],'iot43');
      assert.ok(!used.has(protocols[1]));
      used.add(protocols[1]); sockets.push(this);
      this.protocol='iot43';
      this.readyState=1;
    }
    close() { this.readyState=3; }
  }
  let number=0;
  const client=new WsClient({base,vehicle:1,ticket:async()=>({ticket:String(++number).padStart(43,'x')}),
    retryBase:1,maxAttempts:1,WebSocketImpl:FakeSocket,onState:s=>states.push(s),onEvent:e=>seen.push(e)});
  try {
    client.start(); await delay(0);
    sockets[0].dispatchEvent(new Event('open'));
    sockets[0].dispatchEvent(new MessageEvent('message',{data:JSON.stringify(initial)}));
    for (let i=0;i<2;i++) sockets[0].dispatchEvent(new MessageEvent('message',{data:JSON.stringify(movement)}));
    sockets[0].dispatchEvent(new Event('close'));
    await delay(20);
    assert.equal(used.size,2);
    assert.equal(seen.length,2);
    sockets[1].dispatchEvent(new Event('error'));
    assert.equal(states.at(-1),'Error');
    assert.deepEqual(states.slice(0,4),['Conectando','Disponible','Desconectado','Reconectando']);
  } finally { client.stop(); }
});
