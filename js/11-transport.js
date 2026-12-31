import {chooseLodgeParking,mustYieldParking,chooseStarterSled,mustYieldStarterSled} from './69-lodge-parking.js?v=base27r';
import {vehicleById} from './68-career.js?v=betaBalance1';
import { steeringGrip } from './59-snowmobile-dynamics.js?v=drive2';
import * as THREE from 'three';
import {createVehicleLights} from './77-vehicle-lights.js?v=buran1';
import { createRosterInterpolator } from './25-network-motion.js?v=lake28a';
import { createRemoteSled } from './10-equipment.js?v=winterPlay1';
import { createSnowmobile, createSnowmobileModel, snowmobileTurn, alignSnowmobileToGround } from './12-snowmobile.js?v=lamp12';

const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const wrapYaw = yaw => Math.atan2(Math.sin(yaw), Math.cos(yaw));
const HITCH_SPEED_LIMIT = 1.2;

export function createTransport(scene, world, spawn, player, equipment, remotePlayers, toast, storage, refreshMoney, readIdlePulse) {
  const vehicle = createSnowmobile(scene, world, spawn,vehicleById(storage.state.market.career.active||storage.rentalStatus().model),readIdlePulse);
  const garage = vehicle.position.clone();
  const parkingSpots=Array.from({length:world.parkingCapacity||3},(_,i)=>world.getParkingSpot(i));
  const starterSpots=Array.from({length:world.starterSledCapacity||0},(_,i)=>world.getStarterSledSpot(i));
  let garageSlot=0,garageYaw=world.parkingYaw,automaticParking=true,starterNeedsAssignment=true;
  const models = new Map();
  const updateLights=createVehicleLights(scene);
  const anchor = new THREE.Vector3();
  const cameraAnchor = new THREE.Vector3();
  const hitch = new THREE.Vector3();
  const seat = new THREE.Vector3();
  const riderRotation = new THREE.Quaternion();
  const inverseRiderRotation = new THREE.Quaternion();
  const gripLeft = new THREE.Vector3(), gripRight = new THREE.Vector3();
  const driverCamera = { yaw: 0, speed: 0 };
  const exit = new THREE.Vector3();
  let roster = [];
  let renderRoster = [];
  const motion = createRosterInterpolator();
  let localId = null;
  let passengerOf = null;
  const hasVehicle=lease=>Boolean(storage.state.market.career.active)||(lease??storage.rentalStatus()).active;
  const parkedBuran=lease=>vehicle.edition==='trail'&&garageSlot>=0&&!mode()&&hasVehicle(lease);
  const syncVehicle=()=>{
    if(hasVehicle())vehicle.setEdition(vehicleById(storage.state.market.career.active||storage.rentalStatus().model));
    vehicle.setAvailable(hasVehicle());
  };
  syncVehicle();
  function assignGarage(index){
    if(index<0||!parkingSpots[index])return false;
    const spot=world.getParkingSpot(index);
    garageYaw=world.getParkingYaw?.(index)??world.parkingYaw;
    vehicle.parkAt(spot,garageYaw);garage.copy(spot);garageSlot=index;automaticParking=true;
    return true;
  }
  const atGarage=()=>garageSlot>=0&&Math.hypot(vehicle.position.x-garage.x,vehicle.position.z-garage.z)<1.9;
  let warnedLate=false;
  function returnVehicle(){
    const lease=storage.rentalStatus();
    if(mode()||!hasVehicle(lease))return false;
    const result=lease.active?storage.returnSnowmobile():storage.selectVehicle('');
    if(!result)return false;
    // Release the tow before moving the hidden vehicle back to its spawn.
    if(equipment.tow==='vehicle')equipment.toggleVehicle(vehicle.hitch);
    if(garageSlot>=0)vehicle.parkAt(garage,garageYaw);
    automaticParking=true;
    syncVehicle();
    refreshMoney();
    warnedLate=false;
    toast(!lease.active?'Снегоход в гараже':result.debt?'Снегоход возвращён · долг '+result.debt+' ₽':result.late?'Снегоход возвращён · штраф '+result.late+' ₽':'Снегоход возвращён в прокат');
    return true;
  }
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
      if (equipment.tow === 'hand') equipment.toggle(player.position);
      const sled = models.get(owner)?.sled;
      if (sled) player.face(sled.state.yaw, 0.15);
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
      if (data.vehicle) {
        // Older servers may omit the optional edition field.
        const edition=vehicleById(data.vehicle.edition);
        if(!objects.vehicle||objects.vehicle.root.userData.edition!==(edition?.id||'rental')){
          objects.vehicle?.dispose();
          objects.vehicle=createSnowmobileModel(scene,{shadows:false,edition});
          objects.vehicle.root.position.set(data.vehicle.x, data.vehicle.y, data.vehicle.z);
          objects.vehicle.root.rotation.y = data.vehicle.yaw;
        }
         const model = objects.vehicle;
        alignSnowmobileToGround(model.root,world,data.vehicle.x,data.vehicle.z,data.vehicle.yaw,dt,data.vehicle.steer);
        model.setSkins(data.skins,edition?.color);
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
        const lift=data.admin?Math.max(0,-(data.vehicle.pitch||0)):0;
        const ice=world.isIce?.(data.vehicle.x,data.vehicle.z)??false;
        const factor=world.travelFactor?.(data.vehicle.x,data.vehicle.z,true)??1;
        const turn=snowmobileTurn(data.vehicle.steer||0,speed,lift,steeringGrip(ice,factor),edition?.id==='trail');
        objects.lean=THREE.MathUtils.damp(objects.lean||0,THREE.MathUtils.clamp(turn*speed*.022,-.15,.15),5.4,dt);
        const magnitude=Math.abs(speed),delta=(objects.lastSpeed??magnitude)-magnitude;
        const deceleration=dt>0?THREE.MathUtils.clamp(delta/dt,-8,8):0;
        objects.deceleration=THREE.MathUtils.damp(objects.deceleration||0,deceleration,6,dt);
        objects.pitch=THREE.MathUtils.damp(objects.pitch||0,THREE.MathUtils.clamp(objects.deceleration*.016,-.075,.085),5.8,dt);
        model.setSuspension(objects.lean,objects.pitch-lift,lift);
        // New relay sends the actual input, including a stationary brake. Legacy
        // peers remain compatible via a damped speed-based estimate.
        if(objects.deceleration>(ice?.85:1.55)&&magnitude>.08)objects.stopLight=.4;
        objects.stopLight=Math.max(0,(objects.stopLight||0)-dt);
        objects.lastSpeed=magnitude;
        model.setBraking(typeof data.vehicle.brake==='boolean'?data.vehicle.brake:objects.stopLight>0);
        model.stepMotion(dt,speed,{ice,factor,ground:world.vehicleSurfaceHeight??world.surfaceHeight});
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
        objects.sled.setDrill(data.skins?.[1]);
        objects.sled.update(dt, data.sled, front, true);
      }
    }
    for (const id of models.keys()) if (!visible.has(id)) removeModels(id);
  }

  return {
    mode,
    updateVisibility(camera) { vehicle.updateVisibility(camera,garageSlot>=0&&hasVehicle()); equipment.updateVisibility(camera); },
    prepareMaterials(visit){vehicle.lights.root.traverse(visit);},
    updateLights(view){updateLights(view,vehicle.lights,models);},
    getRenderRoster() { return renderRoster; },
    get sledOccupied(){return Boolean(localId&&renderRoster.some(data=>data.riding===localId));},
    get starting(){return vehicle.starting;},
    getVehicleSpeed() { return vehicle.speed; },
    getVehicleThrottle(){return vehicle.throttle;},
    parkedIdleGain(lease){
      if(!vehicle.warm||!parkedBuran(lease))return 0;
      const d2=vehicle.position.distanceToSquared(player.position);
      return .34*(1-THREE.MathUtils.smoothstep(d2,9,64))/(1+.11*d2);
    },
    get vehiclePosition() { return vehicle.position; },
    get parkingSlot() { return garageSlot; },
    get parkingLabel() { return garageSlot<0?'':('№ '+(garageSlot+1)+(garageSlot<3?' под навесом':' у северной ограды')); },
    canRentNow(){return garageSlot>=0&&chooseLodgeParking(localId,roster,parkingSpots,garageSlot)>=0;},
    prepareRental(){
      if(garageSlot<0||!atGarage()||hasVehicle())return false;
      const slot=chooseLodgeParking(localId,roster,parkingSpots,garageSlot);
      if(slot<0)return false;
      return slot===garageSlot||assignGarage(slot);
    },
    get vehicleEdition() { return vehicle.edition; },
    get vehicleYaw() { return vehicle.yaw; },
    get vehicleSteer() { return vehicle.steer; },
    get stopped() { return vehicle.stopped; },
    canHitch() {
      if (!vehicle.riding || Math.abs(vehicle.speed) > HITCH_SPEED_LIMIT) return false;
      if(equipment.tow==='vehicle')return true;
      return equipment.canAccess(vehicle.hitch);
    },
    touchTarget(forward,lease) {
      const candidates = [];
      function add(point, code, label) {
        const dx = point.x - player.position.x;
        const dz = point.z - player.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance > 0.2 && (dx * forward.x + dz * forward.z) / distance < 0.55) return;
        candidates.push({ code, label, distance });
      }
      if (garageSlot>=0 && hasVehicle(lease) && vehicle.inRange(player.position)) add(vehicle.position, 'KeyM', 'Снегоход');
      const owner = nearestSeat();
      const sled = owner && models.get(owner.id)?.sled;
      if (sled) {
        sled.getSeatPosition(seat);
        add(seat, 'KeyX', 'Сесть в корыто');
      }
      candidates.sort((a, b) => a.distance - b.distance);
      const target=candidates[0];
      if(target?.code==='KeyM'&&vehicle.edition==='trail'){
        target.secondary={code:'KeyL',label:vehicle.headlight?'Выкл. фару':'Вкл. фару'};
      }
      return target || null;
    },
    setRoster(values, id, now, clockOffset) {
      const previousId = localId;
      roster = values; motion.push(values, now, clockOffset); localId = id ?? null;
      const first=Boolean(localId&&localId!==previousId);
      // Resolve initial gear overlap only while the player is still in the
      // arrival area and has not moved, opened or used their starter sled.
      if(localId&&starterSpots.length&&equipment.canRelocateStarter?.()&&!mode()){
        const arrival=world.getSpawnPoint(),slot=equipment.starterSlot;
        if(Math.hypot(player.position.x-arrival.x,player.position.z-arrival.z)<10&&
          (first||starterNeedsAssignment||mustYieldStarterSled(localId,starterSpots[slot],values))){
          const next=chooseStarterSled(localId,values,starterSpots,slot);
          // A fresh session must avoid an existing sled even when that
          // owner has a higher ID. If capacity is exhausted, keep trying
          // only while this starter remains unused and near arrival.
          starterNeedsAssignment=next<0||(next!==slot&&!equipment.relocateStarter(next));
        }
      }
      if(localId&&automaticParking&&!vehicle.riding&&equipment.tow!=='vehicle'&&(atGarage()||garageSlot<0)){
        // Resolve only automatic spawns. Never teleport a vehicle that a
        // player drove back and parked manually. If every place is occupied,
        // hide the unassigned model and retry on the next real roster.
        if(first||garageSlot<0||mustYieldParking(localId,vehicle.position,values,hasVehicle())){
          const slot=chooseLodgeParking(localId,values,parkingSpots,first?-1:garageSlot);
          if(slot<0)garageSlot=-1;
          else if(slot!==garageSlot)assignGarage(slot);
        }
      }
    },
    setPassenger,
    setSkins:vehicle.setSkins,
    setAdmin(value) { vehicle.setAdmin(value); },
    setWheelie(value) { vehicle.setWheelie(value); },
    setBrake(active) { braking = active; },
    get headlight() { return vehicle.headlight; },
    get headlightLevel() {
      const {root,bulb,on}=vehicle.lights;
      return root.visible?(bulb?.meanPower??Number(on)):0;
    },
    canSwitchParkedLight(){return parkedBuran()&&vehicle.inRange(player.position);},
    toggleHeadlight() {
      return vehicle.toggleHeadlight?.();
    },
    reset() {
      setPassenger(null);
      vehicle.reset();
      const slot=localId?chooseLodgeParking(localId,roster,parkingSpots,garageSlot):0;
      automaticParking=true;starterNeedsAssignment=true;
      if(slot<0)garageSlot=-1;else assignGarage(slot);
      warnedLate=false;
      previousYaw = null;
    },
    returnVehicle,
    canReturnRental:()=>storage.rentalStatus().active&&!mode(),
    canChangeVehicle:()=>!mode()&&(atGarage()||garageSlot<0)&&equipment.tow!=='vehicle',
    syncVehicle,
    useVehicle() {
      if(garageSlot<0){toast('Все места заняты · подожди освобождения стоянки');return;}
      if (!vehicle.riding&&!hasVehicle()) {toast('Возьми снегоход в прокат или выбери свой в гараже');return;}
      if (passengerOf) { toast('Сначала выйди из корыта'); return; }
      const result = vehicle.toggle(player.position);
      previousYaw = null;
      if (result === 'mounted') {
        if(!vehicle.warm)toast('Холодный запуск двигателя…');
        automaticParking=false;
        if (equipment.tow === 'hand') equipment.toggle(player.position);
        player.face(vehicle.yaw, .28);
      } else if (result === 'dismounted') {
        toast(storage.rentalStatus().active&&atGarage()&&equipment.tow!=='vehicle'?'Снегоход на стоянке · заверши аренду в киоске':'Снегоход припаркован');
      } else if (result === 'blocked') {
        toast('Подъедь к свободному месту, чтобы слезть');
      } else toast(result === 'moving' ? 'Остановись, прежде чем слезть' : 'Подойди к снегоходу у проката');
    },
    useRope() {
      if (!vehicle.riding && equipment.tow !== 'vehicle') return false;
      if (!vehicle.riding && !vehicle.inRange(player.position)) { toast('Подойди к снегоходу'); return true; }
      if (Math.abs(vehicle.speed) > HITCH_SPEED_LIMIT) { toast('Остановись, чтобы закрепить верёвку'); return true; }
      const result = equipment.toggleVehicle(vehicle.hitch);
      if (result.ok) toast(result.attached ? 'Корыто прицеплено к снегоходу' : 'Корыто отцеплено');
      else toast('Подгони заднюю часть снегохода ближе к корыту');
      return true;
    },
    useSeat(network) {
      if (vehicle.riding) { toast('Сначала слезь со снегохода'); return; }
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
    update(dt, playing, lease=storage.rentalStatus()) {
      if(lease.active&&lease.overdue&&!warnedLate){warnedLate=true;toast('Срок аренды истёк. Верни снегоход, начисляется штраф.');}
      if(!lease.active||!lease.overdue)warnedLate=false;
      drawFriends(dt);
      let yaw;
      let eyeHeight;
      let eyeRoll;
      if (vehicle.riding) {
        const input = player.travelInput(false);
        vehicle.update(playing ? dt : 0, { ...input, brake: input.brake || braking, towing: equipment.tow==='vehicle' });
        vehicle.getDriverPosition(anchor);
        vehicle.getDriverEyePosition(cameraAnchor);
        driverCamera.yaw = vehicle.yaw;
        driverCamera.speed = vehicle.speed;
        return { anchor, cameraAnchor, eyeHeight: 1.25, eyeRoll: vehicle.eyeRoll, driverCamera };
      } else {
        vehicle.update(dt);
      }
      if (passengerOf) {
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
      const snagged = equipment.update(dt, player.position, forward, equipment.tow === 'vehicle' ? vehicle.hitch : null, occupied);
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
        if (data.phase === 'vehicle' && model) {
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
      remotePlayers.update(dt,player.position);
    },
    snapshot() {
      const { x, y, z, yaw, pitch, roll, tow, inventory, speed } = equipment.state;
      const record = garageSlot>=0&&(hasVehicle() || tow === 'vehicle') ? vehicle.getSnapshot() : null;
      return {
        sled: { x, y, z, yaw: wrapYaw(yaw), pitch, roll, tow, inventory:{...inventory,bucket:inventory.box}, speed },
        vehicle: record && { ...record, yaw: wrapYaw(record.yaw) },
      };
    },
    rentalNearby() {
      return garageSlot>=0 && !mode() && !hasVehicle() && vehicle.inRange(player.position);
    },
  };
}



