import * as THREE from 'three';

const ICE_FLOP_SECONDS = 60;
export const TOSS_SECONDS = .38;

export function createIceMotion(animateTail,prints,sound){
  const handPoint = new THREE.Vector3();
  const handRotation = new THREE.Quaternion();
  const localUp = new THREE.Vector3();
  const iceRotation = new THREE.Euler(0, 0, 0, 'YXZ');
  const iceQuaternion = new THREE.Quaternion();
  function iceHeight(bounds, rotation) {
    // The support point of the mesh bounds in the direction of the ground.
    localUp.set(0, 1, 0).applyQuaternion(handRotation.copy(rotation).invert());
    return -(localUp.x * (localUp.x > 0 ? bounds.min.x : bounds.max.x)
      + localUp.y * (localUp.y > 0 ? bounds.min.y : bounds.max.y)
      + localUp.z * (localUp.z > 0 ? bounds.min.z : bounds.max.z)) + .004;
  }

  return function updateIceFish(iceFish,dt,surfaceHeight) {
    for (const item of iceFish) {
      // The roll and slide have both reached their final pose. Still track
      // changes in snow height, including a rut left by a passing sled.
      if(item.flopTime>=ICE_FLOP_SECONDS && item.restOffset!=null){
        const pos=item.model.position;
        pos.y=(surfaceHeight?.(pos.x,pos.z)??0)+item.restOffset;
        continue;
      }
      const previous = item.flopTime;
      item.flopTime += dt;
      const age = Math.max(0, item.flopTime);
      const cycle = Math.min(ICE_FLOP_SECONDS / 1.3, age / 1.3);
      const jump = Math.floor(cycle);
      const step = THREE.MathUtils.clamp((cycle - jump) / .52, 0, 1);
      const hop = Math.sin(Math.PI * step) ** 2;
      const eased = THREE.MathUtils.smoothstep(step, 0, 1);
      const energy = Math.max(0, 1 - age / ICE_FLOP_SECONDS) ** 2;
      const rollSide = jump === 1 ? -item.rollSide : item.rollSide;
      const roll = jump < 2 ? rollSide * Math.PI * (.5 - eased)
        : rollSide * (Math.PI / 2 + .72 * hop * energy);
      const yaw = item.yaw + .32 * Math.min(2, cycle) + Math.sin(cycle * 2.7) * .14 * hop * energy;
      iceRotation.set(roll, yaw, Math.sin(step * Math.PI * 2) * hop * energy * .37);
      iceQuaternion.setFromEuler(iceRotation);
      const shift = .28 * (1 - Math.exp(-jump / 3)) + .28 * (Math.exp(-jump / 3) - Math.exp(-(jump + 1) / 3)) * eased;
      const x = item.baseX + Math.cos(item.yaw) * shift;
      const z = item.baseZ - Math.sin(item.yaw) * shift;
      const ground = surfaceHeight?.(x, z) ?? 0;
      const offset=iceHeight(item.bounds,iceQuaternion);
      if(age>=ICE_FLOP_SECONDS)item.restOffset=offset;
      const y = ground + offset + .135 * hop * energy;
      if (item.flopTime < 0) {
        const progress = 1 + item.flopTime / TOSS_SECONDS;
        item.model.position.lerpVectors(item.tossStart, handPoint.set(x, y, z), progress);
        item.model.position.y += 4.905*TOSS_SECONDS*TOSS_SECONDS*progress*(1-progress);
        item.model.quaternion.slerpQuaternions(item.tossRotation, iceQuaternion, progress);
      } else {
        item.model.position.set(x, y, z);
        item.model.quaternion.copy(iceQuaternion);
        const strike=(jump+.52)*1.3;
        if(previous<0||previous<strike&&age>=strike&&energy>.04)
          prints.contact(item.species,x,ground,z,yaw,previous<0?1:Math.sqrt(energy));
        if (previous < 0) sound.play('splash', .35);
      }
      animateTail(item.tail,Math.sin(step * Math.PI * 4)*hop*energy*.8);
    }
  };
}

// Reuse the broad-phase lists, but never retain discarded catches.
export function createIcePicker(){
  const ray=new THREE.Raycaster(),center=new THREE.Vector2();
  const models=[],candidates=[],hits=[];
  ray.far=3.25;
  function pick(items,camera,position){
    pick.distance=Infinity;
    for(const item of items){
      const p=item.model.position,dx=p.x-position.x,dz=p.z-position.z;
      if(dx*dx+dz*dz>=2.35*2.35)continue;
      models.push(item.model);
      candidates.push(item);
    }
    if(!models.length)return null;
    ray.setFromCamera(center,camera);
    ray.intersectObjects(models,true,hits);
    let target=null;
    for(const hit of hits){
      let obj=hit.object;
      while(obj&&obj.visible){
        const index=models.indexOf(obj);
        if(index>=0){
          target=candidates[index];
          pick.distance=hit.distance;
          break;
        }
        obj=obj.parent;
      }
      if(target)break;
    }
    models.length=candidates.length=hits.length=0;
    return target;
  }
  return pick;
}
