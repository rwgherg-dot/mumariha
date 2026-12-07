const BROKERS = ['wss://mumariha-rwgherg-7qfs.onreza.app/mqtt'];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function field(value) {
  const bytes = encoder.encode(value);
  return [bytes.length >> 8, bytes.length & 255, ...bytes];
}

function packet(type, body) {
  let length = body.length;
  const remaining = [];
  do {
    let byte = length % 128;
    length = Math.floor(length / 128);
    if (length) byte |= 128;
    remaining.push(byte);
  } while (length);
  return new Uint8Array([type, ...remaining, ...body]);
}

class Emitter {
  constructor() { this.events = new Map(); }
  on(name, fn) {
    const list = this.events.get(name) || [];
    list.push(fn);
    this.events.set(name, list);
  }
  emit(name, value) {
    for (const fn of this.events.get(name) || []) fn(value);
  }
}

class RelayLink extends Emitter {
  constructor(owner, peer, connectionId) {
    super();
    this.owner = owner;
    this.peer = peer;
    this.connectionId = connectionId;
    this.open = false;
    this.closed = false;
    this.lastSeen = Date.now();
    this.connectTimer = null;
    this.dataChannel = { bufferedAmount: 0 };
  }
  send(data) {
    if (!this.open || this.closed) throw new Error('Connection closed');
    this.owner.transmit(this.peer, { type: 'data', connectionId: this.connectionId, data });
  }
  close(notify = true) {
    if (this.closed) return;
    clearInterval(this.connectTimer);
    this.closed = true;
    this.open = false;
    this.owner.links.delete(this.connectionId);
    if (notify) this.owner.transmit(this.peer, { type: 'close', connectionId: this.connectionId });
    this.emit('close');
  }
}

export class RelayPeer extends Emitter {
  constructor(id, options = {}) {
    super();
    this.id = id;
    this.links = new Map();
    this.destroyed = false;
    this.disconnected = false;
    this.subscribed = false;
    this.socket = new WebSocket(BROKERS[options.brokerIndex % BROKERS.length || 0], ['mqtt']);
    this.socket.binaryType = 'arraybuffer';
    this.socket.onopen = () => {
      const clientId = 'mum' + crypto.randomUUID().replaceAll('-', '').slice(0, 18);
      const body = [...field('MQTT'), 4, 2, 0, 30, ...field(clientId)];
      this.socket.send(packet(0x10, body));
    };
    this.socket.onmessage = ({ data }) => this.receive(new Uint8Array(data));
    this.socket.onerror = () => this.fail('network');
    this.socket.onclose = () => this.fail('socket-closed');
    this.pulse = setInterval(() => {
      if (!this.subscribed) return;
      this.socket.send(new Uint8Array([0xc0, 0]));
      const now = Date.now();
      for (const link of this.links.values()) {
        if (now - link.lastSeen > 22000) {
          link.close(false);
        } else if (link.open) {
          this.transmit(link.peer, { type: 'ping', connectionId: link.connectionId });
        }
      }
    }, 5000);
  }

  fail(type) {
    if (this.destroyed) return;
    this.emit('error', { type });
    if (!this.destroyed) this.destroy();
  }

  transmit(to, message) {
    if (!this.subscribed || this.socket.readyState !== WebSocket.OPEN) return;
    const payload = encoder.encode(JSON.stringify({ ...message, from: this.id }));
    if (payload.length > 50000) return;
    this.socket.send(packet(0x30, [...field('mumarikha/v2/' + to), ...payload]));
  }

  receive(bytes) {
    let length = 0;
    let multiplier = 1;
    let offset = 1;
    let byte;
    do {
      if (offset >= bytes.length || multiplier > 128 ** 3) return;
      byte = bytes[offset++];
      length += (byte & 127) * multiplier;
      multiplier *= 128;
    } while (byte & 128);
    if (offset + length > bytes.length) return;
    const type = bytes[0] >> 4;
    if (type === 2) {
      if (bytes[offset + 1] !== 0) { this.fail('server-error'); return; }
      this.socket.send(packet(0x82, [0, 1, ...field('mumarikha/v2/' + this.id), 0]));
    } else if (type === 9) {
      if (bytes[offset + 2] === 0x80) { this.fail('server-error'); return; }
      this.subscribed = true;
      this.emit('open', this.id);
    } else if (type === 3) {
      const topicLength = bytes[offset] * 256 + bytes[offset + 1];
      const content = offset + 2 + topicLength;
      if (content > offset + length) return;
      let message;
      try { message = JSON.parse(decoder.decode(bytes.subarray(content, offset + length))); }
      catch { return; }
      this.handle(message);
    }
  }

  handle(message) {
    if (!message || typeof message.from !== 'string' || typeof message.connectionId !== 'string') return;
    if (message.from.length > 64 || message.connectionId.length > 100) return;
    let link = this.links.get(message.connectionId);
    if (message.type === 'connect') {
      if (link) return;
      if (!this.id.startsWith('mumarikha-room-') || this.links.size >= 8) return;
      link = new RelayLink(this, message.from, message.connectionId);
      this.links.set(message.connectionId, link);
      this.emit('connection', link);
      link.open = true;
      link.emit('open');
      this.transmit(link.peer, { type: 'accept', connectionId: link.connectionId });
      return;
    }
    if (!link || link.peer !== message.from) return;
    link.lastSeen = Date.now();
    if (message.type === 'accept' && !link.open) {
      clearInterval(link.connectTimer);
      link.open = true;
      link.emit('open');
    } else if (message.type === 'data') {
      link.emit('data', message.data);
    } else if (message.type === 'close') {
      link.close(false);
    } else if (message.type === 'ping') {
      this.transmit(link.peer, { type: 'pong', connectionId: link.connectionId });
    }
  }

  connect(peer) {
    const link = new RelayLink(this, peer, crypto.randomUUID());
    this.links.set(link.connectionId, link);
    const request = () => {
      if (link.closed || link.open) return;
      this.transmit(peer, { type: 'connect', connectionId: link.connectionId });
    };
    request();
    link.connectTimer = setInterval(request, 1200);
    return link;
  }

  reconnect() {}

  destroy() {
    if (this.destroyed) return;
    for (const link of [...this.links.values()]) link.close();
    this.destroyed = true;
    clearInterval(this.pulse);
    if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(new Uint8Array([0xe0, 0]));
    }
    this.socket.close();
  }
}
