import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import WebSocket, { WebSocketServer } from 'ws';

test('observador externo configura Origin y subprotocolos, con dos tickets de un uso', async () => {
  const origin = 'https://yori7v7.github.io';
  const a = 'a'.repeat(43), b = 'b'.repeat(43);
  const tickets = new Set([a,b]);
  const sockets = [];
  const server = new WebSocketServer({ host:'127.0.0.1', port:0,
    verifyClient({ req }) {
      const [protocol,ticket] = (req.headers['sec-websocket-protocol'] ?? '').split(/,\s*/);
      return req.headers.origin === origin && protocol === 'iot43' && tickets.delete(ticket);
    },
    handleProtocols: protocols => protocols.has('iot43') ? 'iot43' : false,
  });
  await once(server,'listening');
  const url = 'ws://127.0.0.1:' + server.address().port + '/plataforma/ws/vehiculos/1';
  try {
    const connect = (ticket, from = origin) => {
      const client = new WebSocket(url,['iot43',ticket],{origin:from});
      sockets.push(client);
      return once(client,'open').then(()=>client);
    };
    await assert.rejects(connect(a,'https://other.example.invalid'),/401/);
    const [cv, observer] = await Promise.all([connect(a),connect(b)]);
    assert.deepEqual([cv.protocol,observer.protocol],['iot43','iot43']);
    await assert.rejects(connect(a),/401/);
    const event = JSON.stringify({tipo_evento:'estado_actual',id_vehiculo:1,comando:null,codigo:null,
      timestamp:null,estado:null});
    const output = [once(cv,'message'),once(observer,'message')];
    for (const socket of server.clients) socket.send(event);
    for (const item of await Promise.all(output)) assert.equal(item[0].toString(),event);
  } finally {
    for (const client of sockets) if (client.readyState < 2) client.terminate();
    await new Promise(resolve=>server.close(resolve));
  }
});
