import { mobile, inView } from './33-mobile.js?v=1';
import * as THREE from 'three';
import { createRosterInterpolator } from './25-network-motion.js?v=motion-walk-3';
import { createRemoteSled } from './10-equipment.js?v=smooth-rooms';
import { createSnowmobile, createSnowmobileModel, snowmobileTurn } from './12-snowmobile.js?v=mobile1';

const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const wrapYaw = yaw => Math.atan2(Math.sin(yaw), Math.cos(yaw));
const HITCH_SPEED_LIMIT = 1.2;

export function createTransport(scene, world, spawn, player, equipment, remotePlayers, toast) {
  const vehicle = createSnowmobile(scene, world, spawn);
  const garage = vehicle.position.clone();
  const models = new Map();
  const anchor = new THREE.Vector3();
  const cameraAnchor = new THREE.Vector3();
  const hitch = new THREE.Vector3();
  const seat = new THREE.Vector3();
  const riderRotation = new THREE.Quaternion();
  const inverseRiderRotation = new THREE.Quaternion();
  const gripLeft = new THREE.Vector3(), gripRight = new THREE.Vector3();
  const sledAim = new THREE.Vector3();
  const viewDirection = new THREE.Vector3();
  const driverCamera = { yaw: 0, speed: 0 };
  const exit = new THREE.Vector3();
  let roster = [];
  let renderRoster = [];
  const motion = createRosterInterpolator();
  let localId = null;
  let passengerOf = null;
  let rented = false;
  let braking = false;
  let previousYaw = null;

  function mode() {
    if (vehicle.riding) return 'driver';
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
    objects.vehicle?.dispose();
    models.delete(id);
  }

  function drawFriends(dt) {
    const visible = new Set();
    renderRoster = motion.sample();
    for (const data of renderRoster) {
      visible.add(data.id);
      let objects = models.get(data.id);
      if (!objects) { objects = {}; models.set(data.id, objects); }
      // Keep beams that can reach the player, and preserve the passenger's tow point.
      const showVehicle = data.vehicle && (data.id === passengerOf ||
        inView(data.vehicle, data.vehicle.headlight === false ? 5 : 48, 260));
      if (data.vehicle && !showVehicle) {
        if (objects.vehicle) {
          const model=objects.vehicle;
          if (model.root.visible) model.clearSpray();
          model.root.visible=false;
          model.root.position.set(data.vehicle.x,data.vehicle.y,data.vehicle.z);
          model.root.rotation.y=data.vehicle.yaw;
          objects.prevVehicle=null;
        }
      } else if (data.vehicle) {
        if (!objects.vehicle) {
          objects.vehicle = createSnowmobileModel(scene, { illuminate: true, shadows: false });
          objects.vehicle.root.position.set(data.vehicle.x, data.vehicle.y, data.vehicle.z);
          objects.vehicle.root.rotation.y = data.vehicle.yaw;
        }
        const model = objects.vehicle;
        model.root.visible=true;
        model.root.position.set(data.vehicle.x, data.vehicle.y, data.vehicle.z);
        model.root.rotation.y = data.vehicle.yaw;
        model.setSteer(data.vehicle.steer);

        model.setHeadlight(data.vehicle.headlight !== false);
        const prev = objects.prevVehicle || { x: data.vehicle.x, z: data.vehicle.z };
        const vdx = data.vehicle.x - prev.x;
        const vdz = data.vehicle.z - prev.z;
        const headingX = Math.sin(data.vehicle.yaw);
        const headingZ = Math.cos(data.vehicle.yaw);
        const signedDistance = vdx * headingX + vdz * headingZ;
        const derivedSpeed = dt > 0 ? signedDistance / dt : 0;
        const speed = Number.isFinite(data.vehicle.speed) ? data.vehicle.speed : derivedSpeed;
        const lift = data.admin ? Math.max(0, -(data.vehicle.pitch || 0)) : 0;
        const turn = snowmobileTurn(data.vehicle.steer || 0, speed, lift);
        objects.lean = THREE.MathUtils.damp(objects.lean || 0,
          THREE.MathUtils.clamp(turn * speed * .012, -.14, .14), 7, dt);
        model.setSuspension(objects.lean, -lift, lift);
        // The relay sends speed, so infer braking without adding new packets.
        const magnitude = Math.abs(speed);
        const delta = (objects.lastSpeed ?? magnitude) - magnitude;
        if (delta !== 0) {
          const elapsed = Math.max(dt, (objects.speedAge || 0) + dt);
          if (delta > Math.max(.15, magnitude * .85 * elapsed)) objects.stopLight = .2;
          objects.speedAge = 0;
        } else objects.speedAge = (objects.speedAge || 0) + dt;
        objects.lastSpeed = magnitude;
        objects.stopLight = Math.max(0, (objects.stopLight || 0) - dt);
        model.setBraking(objects.stopLight > 0);
        model.stepMotion(dt, speed);
        objects.prevVehicle = { x: data.vehicle.x, z: data.vehicle.z };

      } else if (objects.vehicle) {
        objects.vehicle.dispose();
        objects.vehicle = null;
        objects.prevVehicle = objects.lastSpeed = null;
        objects.speedAge = objects.lean = objects.stopLight = 0;
      }
      if (data.sled && !objects.sled) objects.sled = createRemoteSled(scene, world);
      if (objects.sled) {
        let front = null;
        if (data.sled?.tow === 'vehicle' && objects.vehicle) front = objects.vehicle.getHitch(hitch);
        if (data.sled?.tow === 'hand') front = hitch.set(data.x + Math.cos(data.yaw) * .17, data.y + .77, data.z - Math.sin(data.yaw) * .17);
        objects.sled.update(dt, data.sled, front, true);
      }
    }
    for (const id of models.keys()) if (!visible.has(id)) removeModels(id);
  }

  return {
    mode,
    getRenderRoster() { return renderRoster; },
    getVehicleSpeed() { return vehicle.speed; },
    canHitchAimed(camera) {
      if (!vehicle.riding || Math.abs(vehicle.speed) > HITCH_SPEED_LIMIT || equipment.state.tow !== 'none') return false;
      equipment.getSeatPosition(sledAim).sub(camera.position).normalize();
      camera.getWorldDirection(viewDirection);
      return sledAim.dot(viewDirection) >= .94 && equipment.canAccess(vehicle.hitch);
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
      if (vehicle.inRange(player.position)) add(vehicle.position, 'KeyM', 'Снегоход');
      const owner = nearestSeat();
      const sled = owner && models.get(owner.id)?.sled;
      if (sled) {
        sled.getSeatPosition(seat);
        add(seat, 'KeyX', 'Сесть в корыто');
      }
      candidates.sort((a, b) => a.distance - b.distance);
      return candidates[0] || null;
    },
    setRoster(values, id, now, clockOffset) {
      const previousId = localId;
      roster = values; motion.push(values, now, clockOffset); localId = id ?? null;
      if (localId && localId !== previousId && !vehicle.riding) {
        const slot = [...localId].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
        const spot = world.getParkingSpot(slot);
        vehicle.position.copy(spot);
        garage.copy(spot);
      }
    },
    setPassenger,
    setAdmin(value) { vehicle.setAdmin(value); },
    setWheelie(value) { vehicle.setWheelie(value); },
    setBrake(active) { braking = active; },
    get headlight() { return vehicle.headlight; },
    toggleHeadlight() {
      return vehicle.toggleHeadlight?.();
    },
    reset() {
      setPassenger(null);
      vehicle.reset();
      const slot = (localId ? [...localId].reduce((a, c) => a + c.charCodeAt(0), 0) : 0) % 3;
      const spot = world.getParkingSpot(slot);
      vehicle.position.copy(spot);
      garage.copy(spot);
      rented = false;
      previousYaw = null;
    },
    useVehicle() {
      if (passengerOf) { toast('Сначала выйди из корыта · X'); return; }
      const result = vehicle.toggle(player.position);
      previousYaw = null;
      if (result === 'mounted') {
        if (equipment.state.tow === 'hand') equipment.toggle(player.position);
        player.face(vehicle.yaw, .23);
        toast(rented ? 'Ты за рулём' : 'Снегоход взят напрокат');
        rented = true;
      } else if (result === 'dismounted') {
        if (vehicle.position.distanceTo(garage) < 2 && equipment.state.tow !== 'vehicle') {
          rented = false;
          toast('Снегоход возвращён в прокат');
        } else toast('Снегоход припаркован');
      } else if (result === 'blocked') {
        toast('Подъедь к свободному месту, чтобы слезть');
      } else toast(result === 'moving' ? 'Остановись, прежде чем слезть' : 'Подойди к снегоходу у проката');
    },
    useRope() {
      if (!vehicle.riding && equipment.state.tow !== 'vehicle') return false;
      if (!vehicle.riding && !vehicle.inRange(player.position)) { toast('Подойди к снегоходу'); return true; }
      if (Math.abs(vehicle.speed) > HITCH_SPEED_LIMIT) { toast('Остановись, чтобы закрепить верёвку'); return true; }
      const result = equipment.toggleVehicle(vehicle.hitch);
      if (result.ok) toast(result.attached ? 'Корыто прицеплено к снегоходу' : 'Корыто отцеплено');
      else toast('Подгони заднюю часть снегохода ближе к корыту');
      return true;
    },
    useSeat(network) {
      if (vehicle.riding) { toast('Сначала слезь со снегохода · M'); return; }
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
      if (vehicle.riding) {
        const input = player.travelInput(false);
        vehicle.update(playing ? dt : 0, { ...input, brake: input.brake || braking });
        vehicle.getDriverPosition(anchor);
        vehicle.getDriverEyePosition(cameraAnchor);
        driverCamera.yaw = vehicle.yaw;
        driverCamera.speed = vehicle.speed;
        return { anchor, cameraAnchor, eyeHeight: 1.25, driverCamera };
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
      const snagged = equipment.update(dt, player.position, forward, equipment.state.tow === 'vehicle' ? vehicle.hitch : null, occupied);
      if (snagged) toast('Верёвка зацепилась и отстегнулась');
    },
    drawAvatars(dt) {
      // Pilots have no avatar or name sprite inside the helicopter.
      const poses = renderRoster.filter(data => !data.helicopter || data.helicopter.occupied === false).map(data => {
        if (data.riding) {
          const sled = data.riding === localId ? equipment : models.get(data.riding)?.sled;
          if (sled) {
            sled.getSeatPosition(seat);
            const { yaw, pitch, roll } = sled.state;
            return { ...data, x: seat.x, y: seat.y - .43, z: seat.z, yaw, pitch, roll, phase: 'passenger' };
          }
        }
        const model = models.get(data.id)?.vehicle;
        if (data.phase === 'vehicle' && model && (!mobile || model.root.visible)) {
          model.getDriverPosition(seat);
          model.getRiderQuaternion(riderRotation);
          inverseRiderRotation.copy(riderRotation).invert();
          model.getRiderGrip(-1, gripLeft).sub(seat).applyQuaternion(inverseRiderRotation);
          model.getRiderGrip(1, gripRight).sub(seat).applyQuaternion(inverseRiderRotation);
          return { ...data, x: seat.x, y: seat.y, z: seat.z, yaw: model.root.rotation.y,
            snowmobileRider: true, riderQuaternion: riderRotation.toArray(),
            riderGrips: [gripLeft.toArray(), gripRight.toArray()],
            pitch: data.admin ? data.vehicle.pitch || 0 : 0 };
        }
        return data;
      });
      remotePlayers.setRoster(poses, true);
      remotePlayers.update(dt);
    },
    snapshot() {
      const { x, y, z, yaw, pitch, roll, tow, inventory, speed } = equipment.state;
      const record = rented || tow === 'vehicle' ? vehicle.getSnapshot() : null;
      return {
        sled: { x, y, z, yaw: wrapYaw(yaw), pitch, roll, tow, inventory, speed },
        vehicle: record && { ...record, yaw: wrapYaw(record.yaw) },
      };
    },
    hint() {
      if (vehicle.riding) return 'Shift / пробел — тормоз · L — фары · G — верёвка';
      if (passengerOf) return 'Ты в корыте · X — выйти после остановки';
      const nearby = [];
      if (vehicle.inRange(player.position)) nearby.push(rented ? 'M — сесть на снегоход' : 'M — прокат снегохода');
      if (nearestSeat()) nearby.push('X — сесть в корыто друга');
      return nearby.join(' · ');
    },
  };
}

