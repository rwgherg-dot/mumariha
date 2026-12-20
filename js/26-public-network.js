// The public relay keeps known numeric vehicle fields but may strip new keys.
// Carry the light bit in a reserved steering band and decode before rendering.
function encodePose(pose) {
  if (!pose.vehicle) return pose;
  const vehicle = pose.vehicle;
  const steer = Math.max(-1, Math.min(1, vehicle.steer || 0));
  return { ...pose, vehicle: { ...vehicle,
    steer: (vehicle.headlight === false ? -.7 : .7) + steer * .05,
  } };
}

function decodePlayer(player) {
  const vehicle = player.vehicle;
  if (!vehicle || !Number.isFinite(vehicle.steer)) return player;
  const encoded = vehicle.steer;
  if (Math.abs(encoded) < .649 || Math.abs(encoded) > .751) return player;
  const on = encoded > 0;
  return { ...player, vehicle: { ...vehicle,
    headlight: on,
    steer: Math.max(-1, Math.min(1, (encoded - (on ? .7 : -.7)) / .05)),
  } };
}

const URL = 'wss://mumariha-rwgherg-7qfs.onreza.app/public';

export function createPublicMultiplayer({ onTree = () => {}, getToken = () => null, onPermissions = () => {}, onAdmin = () => {}, onFishingRules = () => {}, onState, onRoster, onSnowState = () => {}, onWorldClock = () => {}, onServerTime = () => {}, onRide = () => {}, onRideDenied = () => {}, onHole, onSnowClear = () => {}, onRejectedHole, onLeave }) {
  let socket;
  let timer;
  let generation = 0;
  let name = 'Рыбак';
  let id = null;
  let ready = false;
  let roster = [];
  let snapshotProvider = null;
  let snapshot = { x: 0, y: 0, z: 0, yaw: Math.PI, phase: 'idle', catchCount: 0 };
  let lastSent = -Infinity;
  let clockOffset = Infinity;
  let rosterKey = null;
  let canManage = false, requestId = 0;
  let pending;
  function finish(ok, message) {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.resolve({ ok, message });
    pending = null;
  }

  function report(phase, message = '') {
    onState({ phase, message, roomCode: '', inviteUrl: '', peers: ready ? roster.map(({ id, name, catchCount }) => ({ id, name, catchCount })) : [] });
  }

  function send(packet) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(packet));
  }

  function clearConnection() {
    clearTimeout(timer);
    if (socket) {
      const old = socket;
      socket = undefined;
      old.close();
    }
    ready = false;
    canManage = false;
    finish(false, 'Соединение прервано.');
    onFishingRules(null);
    onPermissions(false);
    id = null;
    roster = [];
    lastSent = -Infinity;
    clockOffset = Infinity;
    rosterKey = null;
    onRoster([]);
    onRide(null);
    onLeave?.();
  }

  function open(delay = 0) {
    const current = ++generation;
    report('connecting', 'Подключение к общему серверу…');
    timer = setTimeout(() => {
      if (current !== generation) return;
      try {
        const link = new WebSocket(URL);
        socket = link;
        link.onopen = () => { if (current === generation && socket === link) send({ type: 'hello', name, token: getToken(), pose: encodePose(snapshotProvider ? snapshotProvider() : snapshot) }); };
        link.onmessage = ({ data }) => {
          if (current !== generation) return;
          let packet;
          try { packet = JSON.parse(data); } catch { return; }
          if (!packet || typeof packet !== 'object') return;
          if (packet.type === 'holiday-tree' && ready) onTree(packet);
          if (packet.type === 'fishing-rules' && ready) {
            onFishingRules(packet.rules);
            onAdmin({ type:'admin-notice', kind:'fishing', actor:'Сервер', text:packet.message });
          }
          if (packet.type === 'admin-notice') onAdmin(packet);
          if (packet.type === 'admin-state' && ready) {
            canManage = true;
            onAdmin(packet);
          }
          if (packet.type === 'admin-result' && pending && pending.id === packet.request) {
            finish(packet.ok === true, packet.message);
          }
          if (packet.type === 'welcome') {
            id = packet.id;
            onFishingRules(packet.fishingRules || null);
            onPermissions(packet.helicopterAllowed === true);
            ready = true;
            if (Array.isArray(packet.holes)) for (const hole of packet.holes) onHole(hole);
          }
          if (packet.type === 'welcome' || packet.type === 'players') {
            if (!Array.isArray(packet.players)) return;
            roster = packet.players.map(decodePlayer);
            if (Array.isArray(packet.holes)) onSnowState(packet.holes);
            const now = performance.now();
            if (Number.isFinite(packet.serverNow)) onServerTime(packet.serverNow);
            // Estimate the clock difference using the quickest packet seen so far.
            if (Number.isFinite(packet.sentAt)) clockOffset = Math.min(clockOffset, now - packet.sentAt);
            if (Number.isFinite(packet.worldElapsed) && packet.worldElapsed >= 0) {
              const late = Number.isFinite(packet.sentAt) && Number.isFinite(clockOffset)
                ? Math.max(0, now - clockOffset - packet.sentAt) / 1000 : 0;
              onWorldClock(packet.worldElapsed + late, packet.clockShift, packet.weatherOverride);
            }
            onRoster(roster.filter(player => player.id !== id), id, now, clockOffset);
            const own = roster.find(player => player.id === id);
            onRide(own?.riding ?? null);
            const key = JSON.stringify(roster.map(({ id, name, catchCount }) => [id, name, catchCount]));
            if (key !== rosterKey) {
              rosterKey = key;
              report('joined');
            }
          }
          if (packet.type === 'hole') onHole(packet.hole);
          if (packet.type === 'snow-clear') onSnowClear(packet.hole);
          if (packet.type === 'ride-denied') onRideDenied();
          if (packet.type === 'rejected-hole' && packet.hole) onRejectedHole(packet.hole, packet.reason);
          if (packet.type === 'error') {
            rosterKey = null;
            report('error', packet.message || 'Ошибка общего сервера.');
          }
        };
        link.onclose = event => {
          if (current !== generation) return;
          clearConnection();
          if (event.code === 4004) {
            report('offline', 'Доступ к общему серверу ограничен. Повтор через 30 с.');
            timer = setTimeout(() => { if (generation === current) open(); }, 30000);
          } else open(Math.min(5000, 900 + current * 400));
        };
        link.onerror = () => link.close();
      } catch {
        if (current === generation) open(2000);
      }
    }, delay);
  }

  return {
    moderate(action, details) {
      if (!ready || !canManage || socket?.readyState !== WebSocket.OPEN || pending) {
        return Promise.resolve({ ok: false, message: 'Команда сейчас недоступна.' });
      }
      return new Promise(resolve => {
        const id = ++requestId;
        pending = { id, resolve, timer: setTimeout(() => finish(false, 'Нет ответа. Проверь журнал перед повтором.'), 8000) };
        send({ ...details, type: 'admin', request: id, action });
      });
    },
    connect(playerName) {
      name = String(playerName || 'Рыбак').trim().slice(0, 22) || 'Рыбак';
      generation++;
      clearConnection();
      open();
    },
    leave() {
      generation++;
      clearConnection();
      open();
    },
    tick(now, pose) {
      snapshotProvider = typeof pose === 'function' ? pose : null;
      if(!snapshotProvider) snapshot = pose;
      if (!ready || now - lastSent < 100 || socket?.bufferedAmount > 16 * 1024) return;
      lastSent = Math.max(lastSent + 100, now - 20);
      send({ type: 'pose', pose: encodePose(snapshotProvider ? snapshotProvider() : snapshot) });
    },
    shareHole(hole) { if (ready) send({ type: 'hole', hole }); },
    shareSnowClear(hole) { if (ready) send({ type: 'snow-clear', hole }); },
    requestRide(owner) {
      if (!ready) return false;
      send({ type: 'ride', owner });
      return true;
    },
  };
}

