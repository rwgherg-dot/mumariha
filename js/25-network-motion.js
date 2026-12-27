// Render remote objects on one local timeline without increasing packet frequency.
const lerp = (a, b, t) => a + (b - a) * t;
const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const copy = pose => ({ ...pose, vehicle: pose.vehicle && { ...pose.vehicle }, sled: pose.sled && { ...pose.sled } });

function blendPose(a, b, t, span, extrapolating) {
  if (!a || !b) return t < 1 ? a : b;
  const result = { ...(t < 1 ? a : b) };
  let motionT = t;
  if (extrapolating) {
    const distance = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const scale = distance > 0 ? Math.min(1, 30 * span / 1000 / distance) : 1;
    motionT = 1 + (t - 1) * scale;
  }
  for (const key of ['x', 'y', 'z']) result[key] = lerp(a[key], b[key], motionT);
  const turn = angleDelta(a.yaw, b.yaw);
  const extraTurn = extrapolating ? Math.max(-4 * span / 1000, Math.min(4 * span / 1000, turn)) : turn;
  const yaw = extrapolating ? b.yaw + extraTurn * (t - 1) : a.yaw + turn * t;
  result.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  for (const key of ['pitch', 'roll', 'steer', 'speed']) {
    if (Number.isFinite(a[key]) && Number.isFinite(b[key])) result[key] = lerp(a[key], b[key], Math.min(t, 1));
  }
  return result;
}

function blendPlayer(a, b, t, span, extrapolating = false) {
  if (extrapolating && (a.phase !== b.phase || a.riding !== b.riding ||
      Boolean(a.vehicle) !== Boolean(b.vehicle))) return b;
  const result = blendPose(a, b, t, span, extrapolating);
  // Keep the last cut depth until the auger disappears. Idle packets carry zeros.
  if (a.phase === 'drilling' && b.phase === 'drilling' && b.drillProgress >= a.drillProgress) {
    for (const key of ['drillAngle','drillProgress']) {
      if (Number.isFinite(a[key]) && Number.isFinite(b[key])) result[key] = lerp(a[key],b[key],Math.min(t,1));
    }
    result.cuttingRate = extrapolating ? 0 : Math.min(1,(b.drillProgress-a.drillProgress)*6000/span);
  }
  result.vehicle = blendPose(a.vehicle, b.vehicle, t, span, extrapolating);
  result.sled = extrapolating && a.sled?.tow !== b.sled?.tow
    ? b.sled : blendPose(a.sled, b.sled, t, span, extrapolating);
  return result;
}

function jumped(a, b, span) {
  const limit = Math.max(8, span * .04);
  return ['player', 'vehicle', 'sled'].some(key => {
    const from = key === 'player' ? a : a[key];
    const to = key === 'player' ? b : b[key];
    return from && to && Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) > limit;
  });
}

export function createRosterInterpolator({ delay = 180, extrapolation = 100 } = {}) {
  const tracks = new Map();
  return {
    push(roster, now = performance.now(), clockOffset) {
      const ids = new Set();
      for (const player of roster) {
        ids.add(player.id);
        let history = tracks.get(player.id);
        if (!history) { history = []; tracks.set(player.id, history); }
        const previous = history.at(-1);
        const timed = Number.isFinite(clockOffset) && Number.isFinite(player.poseTime);
        const duplicate = timed && previous?.pose.poseTime === player.poseTime;
        // A broadcast can repeat the last pose. Only a ride change makes that a new sample.
        if (duplicate) {
          previous.pose.riding = player.riding;
          continue;
        }
        const time = timed ? Math.min(now, player.poseTime + clockOffset) : now;
        if (previous && time <= previous.time) continue;
        if (previous && (time - previous.time > 600 || jumped(previous.pose, player, time - previous.time))) history.length = 0;
        history.push({ time, pose: copy(player) });
        if (history.length > 32) history.shift();
      }
      for (const id of tracks.keys()) if (!ids.has(id)) tracks.delete(id);
    },
    sample(now = performance.now()) {
      const time = now - delay;
      const result = [];
      for (const history of tracks.values()) {
        while (history.length > 2 && history[1].time <= time) history.shift();
        const first = history[0];
        if (history.length === 1 || time <= first.time) { result.push(first.pose); continue; }
        let index = 1;
        while (index < history.length - 1 && history[index].time < time) index++;
        const a = history[index - 1];
        const b = history[index];
        const span = b.time - a.time;
        const late = time > b.time;
        // Ease the prediction to a stop if updates are late.
        const extra = late ? Math.min(time - b.time, extrapolation) : 0;
        const sampleTime = late && extrapolation > 0 ? b.time + extra * (1 - extra / (2 * extrapolation)) : late ? b.time : time;
        result.push(blendPlayer(a.pose, b.pose, (sampleTime - a.time) / span, span, late));
      }
      return result;
    },
  };
}
