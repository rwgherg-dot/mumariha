const URL = 'wss://mumariha-rwgherg-7qfs.onreza.app/public';

export function createPublicMultiplayer({ onState, onRoster, onRide = () => {}, onRideDenied = () => {}, onHole, onSnowClear = () => {}, onRejectedHole, onLeave }) {
  let socket;
  let timer;
  let generation = 0;
  let name = 'Рыбак';
  let id = null;
  let ready = false;
  let roster = [];
  let snapshot = { x: 0, y: 0, z: 0, yaw: Math.PI, phase: 'idle', catchCount: 0 };
  let lastSent = -Infinity;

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
    id = null;
    roster = [];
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
        link.onopen = () => { if (current === generation && socket === link) send({ type: 'hello', name, pose: snapshot }); };
        link.onmessage = ({ data }) => {
          if (current !== generation) return;
          let packet;
          try { packet = JSON.parse(data); } catch { return; }
          if (!packet || typeof packet !== 'object') return;
          if (packet.type === 'welcome') {
            id = packet.id;
            ready = true;
            if (Array.isArray(packet.holes)) for (const hole of packet.holes) onHole(hole);
          }
          if (packet.type === 'welcome' || packet.type === 'players') {
            if (!Array.isArray(packet.players)) return;
            roster = packet.players;
            onRoster(roster.filter(player => player.id !== id), id);
            const own = roster.find(player => player.id === id);
            onRide(own?.riding ?? null);
            report('joined');
          }
          if (packet.type === 'hole') onHole(packet.hole);
          if (packet.type === 'snow-clear') onSnowClear(packet.hole);
          if (packet.type === 'ride-denied') onRideDenied();
          if (packet.type === 'rejected-hole' && packet.hole) onRejectedHole(packet.hole, packet.reason);
          if (packet.type === 'error') report('error', packet.message || 'Ошибка общего сервера.');
        };
        link.onclose = () => {
          if (current !== generation) return;
          clearConnection();
          open(Math.min(5000, 900 + current * 400));
        };
        link.onerror = () => link.close();
      } catch {
        if (current === generation) open(2000);
      }
    }, delay);
  }

  return {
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
      snapshot = pose;
      if (!ready || now - lastSent < 50 || socket?.bufferedAmount > 16 * 1024) return;
      lastSent = now;
      send({ type: 'pose', pose });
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
