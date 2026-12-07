import * as THREE from 'three';
import { createRemoteSled } from './10-equipment.js?v=shared-ice-fish';
import { createSnowmobile, createSnowmobileModel } from './12-snowmobile.js?v=shared-ice-fish';

const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const wrapYaw = yaw => Math.atan2(Math.sin(yaw), Math.cos(yaw));

export function createTransport(scene, world, spawn, player, equipment, remotePlayersOrToast, maybeToast) {
  const toast = typeof remotePlayersOrToast === 'function' ? remotePlayersOrToast : (maybeToast || (() => {}));
  const remotePlayers = typeof remotePlayersOrToast === 'function' ? null : remotePlayersOrToast;

  const vehicles = [
    createSnowmobile(scene, world, spawn, {
      variant: 'weak',
      label: 'Нищий снегоход',
      offsetX: -1.6,
      offsetZ: -4.1,
      maxSpeed: 11.5,
      accel: 5.2,
    }),
    createSnowmobile(scene, world, spawn, {
      variant: 'pro',
      label: 'Мощный снегоход',
      offsetX: 1.2,
      offsetZ: -4.1,
      maxSpeed: 19.5,
      accel: 10.5,
    }),
  ];
  const garages = new Map(vehicles.map(v => [v, v.position.clone()]));
  const rentedSet = new Set();
  let hitchedVehicle = vehicles[0];

  const models = new Map();
  const anchor = new THREE.Vector3();
  const hitch = new THREE.Vector3();
  const seat = new THREE.Vector3();
  const exit = new THREE.Vector3();
  let roster = [];
  let localId = null;
  let passengerOf = null;
  let braking = false;
  let previousYaw = null;

  function activeVehicle() {
    return vehicles.find(v => v.riding) || null;
  }

  function nearestVehicle() {
    let best = null;
    let bestDist = Infinity;
    for (const v of vehicles) {
      if (!v.inRange(player.position)) continue;
      const d = Math.hypot(v.position.x - player.position.x, v.position.z - player.position.z);
      if (d < bestDist) {
        best = v;
        bestDist = d;
      }
    }
    return best;
  }

  function mode() {
    if (activeVehicle()) return 'driver';
    return passengerOf ? 'passenger' : null;
  }

  function nearestSeat() {
    let nearest = null;
    let distance = 2.7;
    for (const playerData of roster) {
      const sled = models.get(playerData.id)?.sled;
      if (!playerData.sled || !sled || roster.some(friend => friend.riding === playerData.id)) continue;
      const point = sled.getSeatPosition(seat);
      const gap = Math.hypot(point.x - player.position.x, point.z - player.position.z);
      if (gap < distance && world.canWalkPath(player.position.x, player.position.z, point.x, point.z)) {
        nearest = playerData;
        distance = gap;
      }
    }
    return nearest;
  }

  function findPassengerExit(sled) {
    sled.getSeatPosition(seat);
    const yaw = sled.state.yaw;
    for (const [side, along] of [[1.08, 0], [-1.08, 0], [0, -1.32], [0, 1.92]]) {
      const x = seat.x + Math.cos(yaw) * side + Math.sin(yaw) * along;
      const z = seat.z - Math.sin(yaw) * side + Math.cos(yaw) * along;
      if (world.canWalkPath(seat.x, seat.z, x, z)) return exit.set(x, world.surfaceHeight(x, z), z);
    }
    return null;
  }

  function setPassenger(owner) {
    if (owner === passengerOf) return;
    const formerSled = models.get(passengerOf)?.sled;
    passengerOf = owner;
    previousYaw = null;
    if (owner) {
      if (equipment.state.tow === 'hand') equipment.toggle(player.position);
      const sled = models.get(owner)?.sled;
      if (sled) player.face(sled.state.yaw, 0.15);
      toast('Ты в корыте. X — выйти после остановки');
    } else if (formerSled) {
      const spot = formerSled.state && findPassengerExit(formerSled);
      if (spot) player.position.copy(spot);
    }
  }

  function removeModels(id) {
    const objects = models.get(id);
    if (!objects) return;
    objects.sled?.dispose();
    if (objects.vehicles) {
      for (const entry of objects.vehicles) entry.model.dispose();
    }
    models.delete(id);
  }

  function getFriendVehiclesList(data) {
    if (Array.isArray(data.vehicles) && data.vehicles.length > 0) return data.vehicles;
    if (data.vehicle) return [data.vehicle];
    return [];
  }

  function drawFriends(dt) {
    const visible = new Set();
    for (const data of roster) {
      visible.add(data.id);
      let objects = models.get(data.id);
      if (!objects) { objects = { vehicles: [] }; models.set(data.id, objects); }
      if (!objects.vehicles) objects.vehicles = [];

      const list = getFriendVehiclesList(data);
      while (objects.vehicles.length > list.length) {
        const removed = objects.vehicles.pop();
        removed?.model.dispose();
      }

      for (let i = 0; i < list.length; i++) {
        const vData = list[i];
        const isProByYaw = typeof vData.yaw === 'number' && vData.yaw > 6;
        const variant = vData.variant || (isProByYaw ? 'pro' : (i === 1 ? 'pro' : 'weak'));
        let entry = objects.vehicles[i];
        if (!entry || entry.variant !== variant) {
          if (entry) entry.model.dispose();
          const model = createSnowmobileModel(scene, variant);
          model.root.position.set(vData.x, vData.y, vData.z);
          model.root.rotation.y = vData.yaw;
          entry = { variant, model };
          objects.vehicles[i] = entry;
        }
        const model = entry.model;
        const prevX = model.root.position.x;
        const prevZ = model.root.position.z;
        const blend = 1 - Math.exp(-10 * dt);
        model.root.position.x = THREE.MathUtils.lerp(model.root.position.x, vData.x, blend);
        model.root.position.y = THREE.MathUtils.lerp(model.root.position.y, vData.y, blend);
        model.root.position.z = THREE.MathUtils.lerp(model.root.position.z, vData.z, blend);
        model.root.rotation.y += angleBetween(model.root.rotation.y, vData.yaw) * blend;
        model.setSteer(vData.steer ?? 0);
        if (dt > 0) {
          const dx = model.root.position.x - prevX;
          const dz = model.root.position.z - prevZ;
          const fwdSpeed = (dx * Math.sin(model.root.rotation.y) + dz * Math.cos(model.root.rotation.y)) / dt;
          model.advanceTrack(dt, fwdSpeed);
        }
        model.setRiderVisible(data.phase === 'vehicle' && (!data.vehicle || data.vehicle.variant === variant || list.length === 1));
      }

      if (data.sled && !objects.sled) objects.sled = createRemoteSled(scene, world);
      if (objects.sled) {
        let front = null;
        if (data.sled?.tow === 'vehicle' && objects.vehicles.length > 0) {
          const activeEntry = (data.vehicle?.variant && objects.vehicles.find(e => e.variant === data.vehicle.variant)) || objects.vehicles[0];
          front = activeEntry.model.getHitch(hitch);
        }
        if (data.sled?.tow === 'hand') front = hitch.set(data.x + Math.cos(data.yaw) * .17, data.y + .77, data.z - Math.sin(data.yaw) * .17);
        objects.sled.update(dt, data.sled, front);
      }
    }
    for (const id of models.keys()) if (!visible.has(id)) removeModels(id);
  }

  return {
    mode,
    getVehicleSpeed() { return activeVehicle()?.speed ?? 0; },
    canHitchAimed(forward) {
      if (activeVehicle()) return Math.abs(activeVehicle().speed) <= 1.2;
      const target = equipment.state.tow === 'vehicle' ? hitchedVehicle : nearestVehicle();
      if (!target || !target.inRange(player.position) || Math.abs(target.speed) > 1.2) return false;
      if (!forward) return true;
      const dx = target.position.x - player.position.x;
      const dz = target.position.z - player.position.z;
      const dist = Math.hypot(dx, dz);
      return dist <= 0.2 || (dx * forward.x + dz * forward.z) / dist >= 0.45;
    },
    touchTarget(forward) {
      const candidates = [];
      function add(point, code, label) {
        const dx = point.x - player.position.x;
        const dz = point.z - player.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance > 0.2 && (dx * forward.x + dz * forward.z) / distance < 0.55) return;
        candidates.push({ code, label, distance });
      }
      const near = nearestVehicle();
      if (near) add(near.position, 'KeyM', near.label);
      const owner = nearestSeat();
      const sled = owner && models.get(owner.id)?.sled;
      if (sled) {
        sled.getSeatPosition(seat);
        add(seat, 'KeyX', 'Сесть в корыто');
      }
      candidates.sort((a, b) => a.distance - b.distance);
      return candidates[0] || null;
    },
    setRoster(values, id) { roster = values; localId = id ?? null; },
    setPassenger,
    setBrake(active) { braking = active; },
    reset() {
      setPassenger(null);
      for (const v of vehicles) v.reset();
      rentedSet.clear();
      hitchedVehicle = vehicles[0];
      previousYaw = null;
    },
    useVehicle() {
      if (passengerOf) { toast('Сначала выйди из корыта · X'); return; }
      const current = activeVehicle();
      if (current) {
        const result = current.toggle(player.position);
        previousYaw = null;
        if (result === 'dismounted') {
          const garage = garages.get(current);
          if (garage && current.position.distanceTo(garage) < 2 && !(equipment.state.tow === 'vehicle' && hitchedVehicle === current)) {
            rentedSet.delete(current);
            toast(`${current.label} возвращён`);
          } else toast(`${current.label} припаркован`);
        } else if (result === 'blocked') {
          toast('Подъедь к свободному месту, чтобы слезть');
        } else if (result === 'moving') {
          toast('Остановись, прежде чем слезть');
        }
        return;
      }

      const target = nearestVehicle();
      if (!target) { toast('Подойди к снегоходу у проката'); return; }
      const result = target.toggle(player.position);
      previousYaw = null;
      if (result === 'mounted') {
        if (equipment.state.tow === 'hand') equipment.toggle(player.position);
        player.face(target.yaw, .23);
        toast(rentedSet.has(target) ? `Ты за рулём (${target.label})` : `Взят: ${target.label}`);
        rentedSet.add(target);
      }
    },
    useRope() {
      const target = activeVehicle() || (equipment.state.tow === 'vehicle' ? hitchedVehicle : nearestVehicle());
      if (!activeVehicle() && equipment.state.tow !== 'vehicle') return false;
      if (!activeVehicle() && (!target || !target.inRange(player.position))) { toast('Подойди к снегоходу'); return true; }
      if (Math.abs(target.speed) > 1.2) { toast('Остановись, чтобы закрепить верёвку'); return true; }
      const result = equipment.toggleVehicle(target.hitch);
      if (result.ok) {
        if (result.attached) hitchedVehicle = target;
        toast(result.attached ? 'Корыто прицеплено к снегоходу' : 'Корыто отцеплено');
      } else toast('Подгони заднюю часть снегохода ближе к корыту');
      return true;
    },
    useSeat(network) {
      if (activeVehicle()) { toast('Сначала слезь со снегохода · M'); return; }
      if (passengerOf) {
        const speed = roster.find(data => data.id === passengerOf)?.sled?.speed ?? 0;
        if (Math.abs(speed) > 2.2) { toast('Подожди, пока корыто остановится'); return; }
        const sled = models.get(passengerOf)?.sled;
        if (sled?.state && !findPassengerExit(sled)) { toast('Рядом с корытом нет места для выхода'); return; }
        network.requestRide(null);
        return;
      }
      const owner = nearestSeat();
      if (!owner) { toast('Подойди к свободному корыту друга'); return; }
      if (Math.abs(owner.sled.speed) > 2.2) { toast('Попроси друга остановиться'); return; }
      network.requestRide(owner.id);
    },
    update(dt, playing) {
      drawFriends(dt);
      let yaw;
      let eyeHeight;
      let eyeRoll;
      const current = activeVehicle();
      const input = current ? player.travelInput(false) : null;
      for (const v of vehicles) {
        if (v === current) {
          v.update(playing ? dt : 0, { ...input, brake: input.brake || braking });
        } else {
          v.update(playing ? dt : 0, { brake: true });
        }
      }
      if (current) {
        current.getDriverPosition(anchor);
        yaw = current.yaw;
        eyeHeight = 1.46;
      } else if (passengerOf) {
        const sled = models.get(passengerOf)?.sled;
        if (sled) {
          sled.getSeatPosition(anchor);
          yaw = sled.state.yaw;
          eyeHeight = .84;
          eyeRoll = sled.state.roll * .55;
        }
      }
      if (yaw === undefined) { previousYaw = null; return {}; }
      if (previousYaw !== null) player.turnView(angleBetween(previousYaw, yaw));
      previousYaw = yaw;
      return { anchor, eyeHeight, eyeRoll };
    },
    updateSled(dt, forward) {
      const occupied = Boolean(localId && roster.some(data => data.riding === localId));
      const towHitch = equipment.state.tow === 'vehicle' && hitchedVehicle ? hitchedVehicle.hitch : null;
      const snagged = equipment.update(dt, player.position, forward, towHitch, occupied);
      if (snagged) toast('Верёвка зацепилась и отстегнулась');
    },
    getRenderRoster() {
      return roster.map(data => {
        if (data.riding) {
          const sled = data.riding === localId ? equipment : models.get(data.riding)?.sled;
          if (sled) {
            sled.getSeatPosition(seat);
            const { yaw, pitch, roll } = sled.state;
            return { ...data, x: seat.x, y: seat.y - .43, z: seat.z, yaw, pitch, roll, phase: 'passenger' };
          }
        }
        const entries = models.get(data.id)?.vehicles || [];
        const activeEntry = (data.vehicle?.variant && entries.find(e => e.variant === data.vehicle.variant)) || entries[0];
        const model = activeEntry?.model;
        if (data.phase === 'vehicle' && model) {
          model.getDriverPosition(seat);
          return { ...data, x: seat.x, y: seat.y, z: seat.z, yaw: model.root.rotation.y };
        }
        return data;
      });
    },
    drawAvatars(dt) {
      const poses = this.getRenderRoster();
      if (remotePlayers) {
        remotePlayers.setRoster(poses);
        remotePlayers.update(dt);
      }
    },
    snapshot() {
      const { x, y, z, yaw, pitch, roll, tow, inventory, speed } = equipment.state;
      const tracked = activeVehicle() || (tow === 'vehicle' ? hitchedVehicle : vehicles.find(v => rentedSet.has(v))) || vehicles[0] || null;
      const record = tracked ? tracked.getSnapshot() : null;
      const encodeYaw = (a, variant) => wrapYaw(a) + (variant === 'pro' ? Math.PI * 4 : 0);
      return {
        sled: { x, y, z, yaw: wrapYaw(yaw), pitch, roll, tow, inventory, speed },
        vehicle: record && { ...record, variant: tracked.variant, yaw: encodeYaw(record.yaw, tracked.variant) },
        vehicles: vehicles.map(v => ({
          variant: v.variant,
          ...v.getSnapshot(),
          yaw: encodeYaw(v.yaw, v.variant),
        })),
      };
    },
    hint() {
      const current = activeVehicle();
      if (current) return `${current.label}: ${Math.round(Math.abs(current.speed) * 3.6)} км/ч · Shift / пробел — тормоз · G — верёвка`;
      if (passengerOf) return 'Ты в корыте · X — выйти после остановки';
      const nearby = [];
      const near = nearestVehicle();
      if (near) nearby.push(`M — сесть (${near.label})`);
      if (nearestSeat()) nearby.push('X — сесть в корыто друга');
      return nearby.join(' · ');
    },
  };
}
