import { api } from './api.js';
import { publicMessage, publicClose } from './public-room.js';

const peers = new Map();
const decoder = new TextDecoder('utf-8', { fatal: true });
const MAX_PACKET = 65536;
const TOPIC = /^mumarikha\/v2\/(mumarikha-(?:room|player)-[a-f0-9]{20})$/;

function readString(bytes, offset) {
  if (offset + 2 > bytes.length) throw new Error('short string');
  const length = bytes[offset] * 256 + bytes[offset + 1];
  const end = offset + 2 + length;
  if (end > bytes.length) throw new Error('short string');
  return [decoder.decode(bytes.subarray(offset + 2, end)), end];
}

function packet(bytes) {
  if (bytes.length < 2 || bytes.length > MAX_PACKET) throw new Error('invalid packet');
  let offset = 1;
  let length = 0;
  let multiplier = 1;
  let digit;
  do {
    if (offset >= bytes.length || multiplier > 128 ** 3) throw new Error('invalid length');
    digit = bytes[offset++];
    length += (digit & 127) * multiplier;
    multiplier *= 128;
  } while (digit & 128);
  if (length !== bytes.length - offset) throw new Error('incomplete packet');
  return { type: bytes[0], body: bytes.subarray(offset) };
}

function disconnect(ws) {
  if (ws.data.topic && peers.get(ws.data.topic) === ws) peers.delete(ws.data.topic);
}

function handle(ws, input) {
  if (!(input instanceof Uint8Array)) throw new Error('binary required');
  const { type, body } = packet(input);
  if (type === 0x10 && !ws.data.connected) {
    let [protocol, offset] = readString(body, 0);
    if (protocol !== 'MQTT' || body[offset] !== 4 || body[offset + 1] !== 2 || body.length < offset + 4) throw new Error('invalid connect');
    offset += 4;
    const [clientId, end] = readString(body, offset);
    if (!clientId || clientId.length > 64 || end !== body.length) throw new Error('invalid client');
    ws.data.connected = true;
    ws.send(new Uint8Array([0x20, 2, 0, 0]));
    return;
  }
  if (!ws.data.connected) throw new Error('not connected');
  if (type === 0x82) {
    if (ws.data.topic || body.length < 5) throw new Error('invalid subscribe');
    const [topic, end] = readString(body, 2);
    if (!TOPIC.test(topic) || end + 1 !== body.length || body[end] !== 0) throw new Error('invalid topic');
    if (peers.has(topic)) throw new Error('duplicate peer');
    ws.data.topic = topic;
    peers.set(topic, ws);
    ws.send(new Uint8Array([0x90, 3, body[0], body[1], 0]));
  } else if (type === 0x30) {
    if (!ws.data.topic) throw new Error('not subscribed');
    const [topic, offset] = readString(body, 0);
    if (!TOPIC.test(topic)) throw new Error('invalid topic');
    const message = JSON.parse(decoder.decode(body.subarray(offset)));
    if (!message || message.from !== ws.data.topic.slice('mumarikha/v2/'.length)) throw new Error('invalid sender');
    if (message.type === 'connect' && !message.from.startsWith('mumarikha-player-')) throw new Error('invalid sender');
    const destination = peers.get(topic);
    if (destination && destination.readyState === WebSocket.OPEN) destination.send(input);
  } else if (type === 0xc0 && body.length === 0) {
    ws.send(new Uint8Array([0xd0, 0]));
  } else if (type === 0xe0 && body.length === 0) {
    ws.close();
  } else throw new Error('unsupported packet');
}

Bun.serve({
  hostname: '0.0.0.0',
  port: Number(process.env.PORT) || 3000,
  fetch(request, server) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return api(request, server.requestIP(request)?.address || 'unknown');
    if (url.pathname === '/health') return Response.json({ ok: true });
    if (url.pathname === '/public' && server.upgrade(request, { data: { kind: 'public' } })) return;
    if (url.pathname !== '/mqtt') return new Response('Mumarikha relay', { status: 200 });
    if (request.headers.get('sec-websocket-protocol')?.split(',').map(v => v.trim()).includes('mqtt') &&
        server.upgrade(request, { data: { connected: false, topic: null } })) return;
    return new Response('WebSocket MQTT required', { status: 400 });
  },
  websocket: {
    maxPayloadLength: MAX_PACKET,
    idleTimeout: 60,
    message(ws, message) {
      if (ws.data.kind === 'public') { void publicMessage(ws, message).catch(() => ws.close(1011, 'Server error')); return; }
      try { handle(ws, message); } catch { ws.close(1008, 'Invalid packet'); }
    },
    close(ws) { if (ws.data.kind === 'public') publicClose(ws); else disconnect(ws); },
  },
});
