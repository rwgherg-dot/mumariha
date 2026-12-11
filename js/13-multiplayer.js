import { RelayPeer } from './14-relay.js?v=reconnect-rooms';
const VERSION = 3;
const MAX_PLAYERS = 6;
const MAX_HOLES = 180;
const ROOM_CODE = /^[a-f0-9]{20}$/;
const PEER_ID = /^mumarikha-(?:room|player)-[a-f0-9]{20}$/;
const PHASES = new Set(['idle', 'drilling', 'seated', 'waiting', 'bite', 'reeling', 'vehicle']);
const TOW_MODES = new Set(['none', 'hand', 'vehicle']);
function randomCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function parseRoomCode(input) {
  const value = String(input ?? '').trim().toLowerCase();
  if (ROOM_CODE.test(value)) return value;
  try {
    const code = new URL(value).searchParams.get('room');
    return ROOM_CODE.test(code ?? '') ? code : '';
  } catch {
    return '';
  }
}

function inviteLink(code) {
  if (!/^https?:$/.test(location.protocol)) return code;
  let address = new URL(location.href);
  if (address.origin === 'https://rwgherg-dot.github.io') {
    address = new URL('https://sdfsoejiph4213.gitverse.site/mumariha/');
  }
  if (address.pathname.endsWith('/mumariha')) address.pathname += '/';
  address.search = '';
  address.hash = '';
  address.searchParams.set('room', code);
  return address.href;
}

function cleanName(name) {
  if (typeof name !== 'string') return 'Рыбак';
  return name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 22) || 'Рыбак';
}

function cleanPosition(value) {
  if (!value) return null;
  const { x, y, z, yaw } = value;
  if (![x, y, z, yaw].every(Number.isFinite) || Math.abs(x) > 5000 || Math.abs(z) > 5000 ||
      Math.abs(y) > 250 || Math.abs(yaw) > Math.PI + 0.01) return null;
  return { x, y, z, yaw };
}

function boundedNumber(value, limit) {
  return Number.isFinite(value) ? Math.max(-limit, Math.min(limit, value)) : 0;
}

function cleanSnapshot(value) {
  const position = cleanPosition(value);
  if (!position || !PHASES.has(value.phase)) return null;
  const { phase, catchCount, sled, vehicle } = value;
  const sledPosition = cleanPosition(sled);
  const vehiclePosition = cleanPosition(vehicle);
  return {
    ...position, phase,
    drillAngle: phase === 'drilling' ? Math.max(0, boundedNumber(value.drillAngle, 50)) : 0,
    drillProgress: phase === 'drilling' ? Math.max(0, boundedNumber(value.drillProgress, 1)) : 0,
    catchCount: Number.isInteger(catchCount) ? Math.max(0, Math.min(99999, catchCount)) : 0,
    sled: sledPosition && {
      ...sledPosition, tow: TOW_MODES.has(sled.tow) ? sled.tow : 'none',
      pitch: boundedNumber(sled.pitch, 0.8), roll: boundedNumber(sled.roll, 0.8),
      speed: boundedNumber(sled.speed, 30),
      inventory: Object.fromEntries(['drill', 'chair', 'rod', 'bucket'].map(key => [key, sled.inventory?.[key] === true])),
    },
  vehicle: vehiclePosition && { ...vehiclePosition, steer: boundedNumber(vehicle.steer, 1), speed: boundedNumber(vehicle.speed, 30), headlight: vehicle.headlight !== false },
  };
}

function cleanHole(value) {
  if (!value || ![value.x, value.z, value.bucketX, value.bucketZ].every(Number.isFinite)) return null;
  const { x, z, bucketX, bucketZ } = value;
  if (Math.abs(x) > 5000 || Math.abs(z) > 5000 || Math.hypot(x - bucketX, z - bucketZ) > 2) return null;
  const snow = Number.isFinite(value.snow) ? Math.min(1, Math.max(0, value.snow)) : 0;
  return { x, z, bucketX, bucketZ, snow };
}

function cleanSnowClear(value) {
  if (!value || ![value.x, value.z].every(Number.isFinite) || Math.abs(value.x) > 5000 || Math.abs(value.z) > 5000) return null;
  return { x: value.x, z: value.z };
}

function send(link, data, transient = false) {
  if (!link?.open || (transient && (link.dataChannel?.bufferedAmount ?? 0) > 64 * 1024)) return;
  try {
    link.send(data);
  } catch {
    link.close();
  }
}

export function createMultiplayer({ onState, onRoster, onRide = () => {}, onRideDenied = () => {}, onHole, onSnowClear = () => {}, onRejectedHole, onLeave, getHoles }) {
  let session;
  let snapshot = { x: 0, y: 0, z: 0, yaw: Math.PI, phase: 'idle', catchCount: 0 };

  function report(current, phase, message = '') {
    onState({
      phase,
      message,
      roomCode: current?.code ?? '',
      inviteUrl: current ? inviteLink(current.code) : '',
      peers: current && phase !== 'connecting'
        ? [{ id: current.id, name: current.name, catchCount: current.count }, ...current.roster.values()]
        : [],
    });
  }

  function close(phase = 'offline', message = '') {
    const current = session;
    session = undefined;
    if (current) {
      clearTimeout(current.timer);
      clearTimeout(current.retryTimer);
      for (const entry of current.links.values()) clearTimeout(entry.timer);
      current.peer?.destroy();
      onRoster([]);
      onRide(null);
      onLeave();
    }
    report(undefined, phase, message);
  }

  function broadcast(current, packet, transient = false) {
    for (const entry of current.links.values()) {
      if (entry.player) send(entry.link, packet, transient);
    }
  }

  function hostRoster(current) {
    return [
      { id: current.id, name: current.name, ...snapshot, catchCount: current.count },
      ...current.roster.values(),
    ].map(player => ({ ...player, riding: current.rides.get(player.id) ?? null }));
  }

  function requestSeat(current, rider, owner) {
    if (owner === null) {
      current.rides.delete(rider);
      return true;
    }
    const players = hostRoster(current);
    const passenger = players.find(player => player.id === rider);
    const sled = players.find(player => player.id === owner)?.sled;
    if (!passenger || !sled || rider === owner || passenger.phase !== 'idle' ||
        Math.abs(sled.speed) > 2.2 || Math.hypot(passenger.x - sled.x, passenger.z - sled.z) > 3.6 ||
        [...current.rides].some(([id, target]) => id !== rider && target === owner)) return false;
    current.rides.set(rider, owner);
    return true;
  }

  function parseRoster(current, players) {
    const roster = new Map();
    if (!Array.isArray(players) || players.length > MAX_PLAYERS) return roster;
    for (const value of players) {
      if (!value || typeof value.id !== 'string' || !PEER_ID.test(value.id) || value.id === current.id) continue;
      const pose = cleanSnapshot(value);
      if (pose) roster.set(value.id, { id: value.id, name: cleanName(value.name), ...pose,
        riding: typeof value.riding === 'string' && PEER_ID.test(value.riding) ? value.riding : null });
    }
    return roster;
  }

  function publishRoster(current) {
    onRoster(current.role === 'host' ? hostRoster(current).filter(player => player.id !== current.id) : [...current.roster.values()], current.id);
    const key = [current.count, ...[...current.roster.values()].map(({ id, name, catchCount }) => id + '/' + name + '/' + catchCount)].join('|');
    if (key !== current.rosterKey) {
      current.rosterKey = key;
      report(current, current.role === 'host' ? 'hosting' : 'joined');
    }
  }

  function acceptFriend(current, link) {
    if (session !== current) {
      link.close();
      return;
    }
    if (current.links.size >= MAX_PLAYERS - 1 || !PEER_ID.test(link.peer) || current.links.has(link.peer)) {
      link.on('open', () => {
        send(link, { type: 'denied', message: 'Комната заполнена или игрок уже подключён.' });
        setTimeout(() => link.close(), 400);
      });
      return;
    }
    const entry = { link, player: null, timer: setTimeout(() => link.close(), 12000), lastStateAt: 0 };
    current.links.set(link.peer, entry);
    function drop() {
      clearTimeout(entry.timer);
      if (session !== current || current.links.get(link.peer) !== entry) return;
      current.links.delete(link.peer);
      if (current.roster.delete(link.peer)) {
        current.rides.delete(link.peer);
        for (const [rider, owner] of current.rides) {
          if (owner === link.peer) current.rides.delete(rider);
        }
        onRide(current.rides.get(current.id) ?? null);
        publishRoster(current);
        broadcast(current, { type: 'players', players: hostRoster(current) });
      }
    }
    link.on('close', drop);
    link.on('error', () => { drop(); link.close(); });
    link.on('data', (packet) => {
      if (session !== current || current.links.get(link.peer) !== entry || !packet || typeof packet !== 'object') return;
      if (!entry.player) {
        const pose = cleanSnapshot(packet.pose);
        if (packet.type !== 'hello' || packet.version !== VERSION || !pose) {
          if (packet.type === 'hello') send(link, { type: 'denied', message: 'У игроков разные версии. Обновите страницу.' });
          setTimeout(() => link.close(), 400);
          return;
        }
        clearTimeout(entry.timer);
        entry.player = { id: link.peer, name: cleanName(packet.name), ...pose, catchCount: 0 };
        current.roster.set(link.peer, entry.player);
        send(link, { type: 'welcome', version: VERSION, players: hostRoster(current), holes: getHoles().slice(0, MAX_HOLES) });
        publishRoster(current);
        return;
      }
      if (packet.type === 'pose') {
        const now = performance.now();
        if (now - entry.lastStateAt < 50) return;
        const pose = cleanSnapshot(packet.pose);
        if (!pose) return;
        entry.lastStateAt = now;
        Object.assign(entry.player, pose);
        return;
      }
      if (packet.type === 'ride') {
        if (!requestSeat(current, link.peer, packet.owner)) send(link, { type: 'ride-denied' });
        publishRoster(current);
        broadcast(current, { type: 'players', players: hostRoster(current) });
        return;
      }
      if (packet.type === 'snow-clear') {
        const hole = cleanSnowClear(packet.hole);
        if (!hole || Math.hypot(hole.x - entry.player.x, hole.z - entry.player.z) > 5) return;
        onSnowClear(hole);
        broadcast(current, { type: 'snow-clear', hole, owner: link.peer });
        return;
      }
      if (packet.type !== 'hole') return;
      const hole = cleanHole(packet.hole);
      if (!hole) return;
      if (getHoles().length >= MAX_HOLES || !onHole(hole)) {
        send(link, { type: 'rejected-hole', hole, holes: getHoles().slice(0, MAX_HOLES) });
        return;
      }
      broadcast(current, { type: 'hole', hole, owner: link.peer });
    });
  }

  function joinHost(current) {
    const link = current.peer.connect('mumarikha-room-' + current.code, { reliable: true, serialization: 'json' });
    if (!link) {
      close('error', 'Не удалось подключиться к создателю комнаты.');
      return;
    }
    current.hostLink = link;
    link.on('open', () => {
      if (session === current) send(link, { type: 'hello', version: VERSION, name: current.name, pose: snapshot });
    });
    function hostLeft() {
      if (session !== current || current.hostLink !== link) return;
      const message = current.ready ? 'Связь с создателем комнаты потеряна.' : 'Комната недоступна. Проверьте приглашение.';
      close('error', message);
    }
    link.on('error', hostLeft);
    link.on('close', hostLeft);
    link.on('data', (packet) => {
      if (session !== current || !packet || typeof packet !== 'object') return;
      if (!current.ready) {
        if (packet.type === 'denied') {
          close('error', typeof packet.message === 'string' ? packet.message.slice(0, 150) : 'Вход в комнату отклонён.');
        }
        if (packet.type !== 'welcome' || packet.version !== VERSION) return;
        const roster = parseRoster(current, packet.players);
        if (!roster.has(link.peer)) return;
        current.ready = true;
        current.roster = roster;
        current.onWelcome?.();
        clearTimeout(current.timer);
        if (Array.isArray(packet.holes)) {
          for (const data of packet.holes.slice(0, MAX_HOLES)) {
            const hole = cleanHole(data);
            if (hole) onHole(hole);
          }
        }
        publishRoster(current);
        return;
      }
      if (packet.type === 'players') {
        const roster = parseRoster(current, packet.players);
        if (!roster.has(link.peer)) return;
        current.roster = roster;
        publishRoster(current);
        const ownEntry = packet.players.find(player => player?.id === current.id);
        onRide(ownEntry?.riding && roster.has(ownEntry.riding) ? ownEntry.riding : null);
      }
      if (packet.type === 'ride-denied') onRideDenied();
      if (packet.type === 'hole' && packet.owner !== current.id) {
        const hole = cleanHole(packet.hole);
        if (hole) onHole(hole);
      }
      if (packet.type === 'snow-clear' && packet.owner !== current.id) {
        const hole = cleanSnowClear(packet.hole);
        if (hole) onSnowClear(hole);
      }
      if (packet.type === 'rejected-hole') {
        const hole = cleanHole(packet.hole);
        if (hole) onRejectedHole(hole);
        if (Array.isArray(packet.holes)) {
          for (const data of packet.holes.slice(0, MAX_HOLES)) {
            const accepted = cleanHole(data);
            if (accepted) onHole(accepted);
          }
        }
      }
    });
  }

  async function start(role, name, code) {
    if (session) close();
    if (!window.WebSocket || !window.crypto?.getRandomValues) {
      report(undefined, 'error', 'Для игры по сети нужен современный браузер и защищённое соединение HTTPS.');
      return;
    }
    if (!code) {
      report(undefined, 'error', 'Введите ссылку приглашения или код комнаты.');
      return;
    }
    const current = {
      role, name: cleanName(name), code, count: 0, initialCount: snapshot.catchCount,
      id: role === 'host' ? 'mumarikha-room-' + code : 'mumarikha-player-' + randomCode(),
      links: new Map(), roster: new Map(), rides: new Map(), ready: false, lastSent: -Infinity,
    };
    session = current;
    report(current, 'connecting');
    const Peer = RelayPeer;
    let attempt = 0;
    const retryable = new Set(['network', 'server-error', 'socket-error', 'socket-closed']);

    function connectPeer() {
      if (session !== current) return;
      attempt += 1;
      const peer = new Peer(current.id, { brokerIndex: attempt - 1 });
      current.peer = peer;
      current.onWelcome = () => { attempt = 0; };
      const isCurrent = () => session === current && current.peer === peer;

      function retry(errorType) {
        if (!isCurrent() || current.retrying) return;
        current.retrying = true;
        clearTimeout(current.timer);
        if (attempt >= 3 || !retryable.has(errorType)) {
          close('error', errorType === 'unavailable-id'
            ? 'Этот код комнаты уже занят. Создайте новую комнату.'
            : errorType === 'browser-incompatible'
              ? 'Этот браузер не поддерживает сетевую игру. Попробуйте Chrome или Edge.'
              : 'Не удалось связаться с сервисом комнат (код: ' + errorType + '). Проверьте интернет и попробуйте снова.');
          return;
        }
        current.ready = false;
        current.hostLink = undefined;
        current.links.clear();
        current.roster.clear();
        current.rides.clear();
        current.rosterKey = '';
        onRoster([]);
        onRide(null);
        report(current, 'connecting', 'Повторное подключение к сервису комнат…');
        current.peer = undefined;
        peer.destroy();
        current.retryTimer = setTimeout(() => {
          current.retrying = false;
          try { connectPeer(); }
          catch { if (session === current) close('error', 'Не удалось запустить сетевое подключение.'); }
        }, attempt * 900);
      }

      current.timer = setTimeout(() => {
        if (!isCurrent() || current.ready) return;
        if (role === 'guest' && current.hostLink) {
          close('error', 'Соединение с создателем не установилось. Проверьте, что комната открыта.');
        } else {
          retry('network');
        }
      }, 15000);
      peer.on('open', () => {
        if (!isCurrent()) return;
        if (role === 'guest') {
          if (!current.hostLink) joinHost(current);
        } else if (!current.ready) {
          current.ready = true;
          attempt = 0;
          clearTimeout(current.timer);
          publishRoster(current);
        }
      });
      peer.on('connection', (link) => {
        if (isCurrent() && role === 'host' && current.ready) acceptFriend(current, link);
        else link.close();
      });
      peer.on('error', (error) => {
        if (!isCurrent()) return;
        if (error.type === 'peer-unavailable' && role === 'guest') {
          close('error', 'Комната не найдена. Создатель должен открыть игру и остаться в комнате.');
          return;
        }
        retry(error.type || 'unknown');
      });
      peer.on('disconnected', () => {
        if (isCurrent() && current.ready && !peer.destroyed) peer.reconnect();
      });
    }

    try {
      connectPeer();
    } catch {
      close('error', 'Не удалось запустить сетевое подключение.');
    }
  }

  function tick(now, pose) {
    snapshot = pose;
    const current = session;
    if (!current?.ready || now - current.lastSent < 100) return;
    current.lastSent = now;
    current.count = Math.max(0, snapshot.catchCount - current.initialCount);
    if (current.role === 'host') {
      publishRoster(current);
      broadcast(current, { type: 'players', players: hostRoster(current) }, true);
    } else {
      const roomPose = { ...snapshot, catchCount: current.count };
      send(current.hostLink, { type: 'pose', pose: roomPose }, true);
    }
  }

  function shareHole(hole) {
    const current = session;
    if (!current?.ready || !hole) return;
    if (current.role === 'host') broadcast(current, { type: 'hole', hole, owner: current.id });
    else send(current.hostLink, { type: 'hole', hole });
  }

  return {
    create(name) { return start('host', name, randomCode()); },
    join(name, invite) { return start('guest', name, parseRoomCode(invite)); },
    leave() { close(); },
    requestRide(owner) {
      const current = session;
      if (!current?.ready) return false;
      if (current.role === 'guest') send(current.hostLink, { type: 'ride', owner });
      else {
        if (!requestSeat(current, current.id, owner)) { onRideDenied(); return false; }
        onRide(current.rides.get(current.id) ?? null);
        publishRoster(current);
        broadcast(current, { type: 'players', players: hostRoster(current) });
      }
      return true;
    },
    tick,
    shareHole,
    shareSnowClear(hole) {
      const current = session;
      if (!current?.ready) return;
      if (current.role === 'host') broadcast(current, { type: 'snow-clear', hole, owner: current.id });
      else send(current.hostLink, { type: 'snow-clear', hole });
    },
  };
}
