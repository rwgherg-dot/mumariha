import { mobile } from './66-mobile.js';
import { mergeGeometries } from '../assets/vendor/three-addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
import { GLTFLoader } from '../assets/vendor/three-addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const assets = new Map();
const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const up = v(0,1,0), forward = v(0,0,1);
const rz = a => new T.Matrix4().makeRotationZ(a);
const translate = p => new T.Matrix4().makeTranslation(p.x,p.y,p.z);
function asset(name) {
  if (!assets.has(name)) {
    const file = mobile && name === 'fisherman_pro' ? 'fisherman_pro_mobile' : name;
    const url = new URL('../assets/models/'+file+'.glb', import.meta.url);
    assets.set(name,loader.loadAsync(url.href).then(g => g.scene).catch(err => {
      console.warn('Using procedural fallback for '+name,err);
      assets.delete(name);
      return null;
    }));
  }
  return assets.get(name);
}

// The imported drill uses the same metre-scale vertical axis as the fallback.
// Widen only the cutting section, retaining the crank/grip positions.
function widenCutter(template){
  if(template.userData.wideCutter)return;
  template.userData.wideCutter=true;template.updateMatrixWorld(true);
  const parts=[],p=new T.Vector3();let radius=0;
  template.traverse(o=>{
    if(!o.isMesh||!o.geometry.attributes.position)return;
    const attr=o.geometry.attributes.position,matrix=o.matrixWorld.clone();
    parts.push({o,matrix});
    for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(matrix);
      if(p.y>=-.025&&p.y<.69)radius=Math.max(radius,Math.hypot(p.x,p.z));
    }
  });
  const ratio=T.MathUtils.clamp(.120/Math.max(radius,.001),1,2.1);
  if(ratio<1.005)return;
  for(const {o,matrix} of parts){
    const inverse=matrix.clone().invert(),geometry=o.geometry.clone(),attr=geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      p.fromBufferAttribute(attr,i).applyMatrix4(matrix);
      let weight=1-T.MathUtils.smoothstep(p.y,.67,.77);
      p.x*=1+(ratio-1)*weight;p.z*=1+(ratio-1)*weight;
      p.applyMatrix4(inverse);attr.setXYZ(i,p.x,p.y,p.z);
    }
    attr.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();o.geometry=geometry;
  }
}

export function fitAuger(rotor, blade, castShadow) {
  const fallback = rotor.children.slice();
  return asset('ice_auger').then(template => {
    if (!template) return;
    widenCutter(template);
    const auger = template.clone();
    auger.traverse(o => {
      if (!o.isMesh) return;
      if (o.material.name==='Enamel') o.material=blade;
      o.castShadow=castShadow;
    });
    for (const o of fallback) o.visible=false;
    rotor.add(auger);
  });
}

// The glTF has one armature shared by all three levels. Only bones and
// transforms are private to a player. Geometry, maps and shaders stay shared.
const cameraSleeves=new WeakMap();
function sleeveGeometry(mesh,suffix) {
  const source=mesh.geometry;
  if (!cameraSleeves.has(source)) {
    const geom=source.clone();
    const indices=geom.attributes.skinIndex;
    const bones=mesh.skeleton.bones;
    const arm=bones.findIndex(b=>b.name==='UpperArm'+suffix);
    // Mobile GLBs interleave joint indices with the other vertex attributes.
    for(let i=0;i<indices.count;i++) {
      for(let j=0;j<indices.itemSize;j++) {
        if(bones[indices.getComponent(i,j)].name==='Chest') indices.setComponent(i,j,arm);
      }
    }
    cameraSleeves.set(source,geom);
  }
  return cameraSleeves.get(source);
}
// Reduce draw calls for crowds. Far levels batch fabric, hardware and
// chrome separately; vertex colours carry the individual material tints.
const distant=new WeakMap();
function batches(src) {
  if (distant.has(src)) return distant.get(src);
  const groups=new Map();
  for (const part of src.children) {
    if (!/^LOD[12]_/.test(part.name)) continue;
    part.traverse(mesh=>{
      if(!mesh.isSkinnedMesh) return;
      const mat=mesh.material;
      const key=part.name.slice(0,5)+(mat.name==='Chrome'?'Chrome':mat.map?'Fabric':'Trim');
      if(!groups.has(key)) groups.set(key,{sample:mesh,geos:[]});
      const geo=mesh.geometry.clone();
      const colors=geo.attributes.color;
      for(let i=0;i<colors.count;i++) {
        colors.setXYZ(i,colors.getX(i)*mat.color.r,colors.getY(i)*mat.color.g,colors.getZ(i)*mat.color.b);
      }
      groups.get(key).geos.push(geo);
    });
  }
  const result=[];
  for(const [name,{sample,geos}] of groups) {
    const mesh=sample.clone();
    mesh.name=name;
    mesh.geometry=mergeGeometries(geos);
    mesh.material=sample.material.clone();
    mesh.material.color.setScalar(1);
    if(name.endsWith('Trim')) {
      mesh.material.roughness=.66;
      mesh.material.metalness=.06;
    }
    result.push(mesh);
  }
  distant.set(src,result);
  return result;
}
function instantiate(src, armsOnly) {
  const model = new T.Group();
  model.name=armsOnly?'ProArms':'FishermanPro';
  const hips=src.getObjectByName('Hips').clone();
  model.add(hips);
  model.updateMatrixWorld(true);
  const bones={}, order=[];
  hips.traverse(b => {
    if (!b.isBone) return;
    b.matrixAutoUpdate=false;
    const bind=b.matrixWorld.clone();
    const entry={b,bind,local:b.matrix.clone(),delta:new T.Matrix4(),absolute:new T.Matrix4()};
    bones[b.name]=entry;
    order.push(entry);
  });
  const lod=new T.LOD();
  const levels=[0,1,2].map((i)=>{
    const g=new T.Group();
    g.name='FishermanLOD'+i;
    // Mobile uses the medium mesh up close and goes straight to the far mesh.
    if (!mobile || i !== 1) lod.addLevel(g, mobile && i === 2 ? 13 : [0,7,19][i], .10);
    return g;
  });
  model.add(lod);
  let skeleton, mirror;
  const sleeves={L:[],R:[]};
  const parts=src.children.filter(p=>p.name.startsWith('LOD0_'));
  if (!armsOnly) parts.push(...batches(src));
  for (const part of parts) {
    const match=/^LOD(\d)_(.+)$/.exec(part.name);
    if (!match) continue;
    const [,level,name]=match;
    const arm=/^(Sleeve|Glove)([LR])$/.exec(name);
    if (armsOnly && (!arm || level!=='0')) continue;
    const copy=part.clone();
    copy.traverse(mesh=>{
      if (!mesh.isSkinnedMesh) return;
      if (armsOnly && arm[1]==='Sleeve') mesh.geometry=sleeveGeometry(mesh,arm[2]);
      const origin=mesh.skeleton;
      skeleton ||= new T.Skeleton(origin.bones.map(b=>bones[b.name].b),origin.boneInverses);
      mesh.bind(skeleton,mesh.bindMatrix);
      mesh.castShadow=!armsOnly;
      mesh.receiveShadow=true;
      mesh.boundingSphere = new T.Sphere(v(0,.96,0),armsOnly?3:1.55);
      if (level==='0' && mesh.material.name==='Chrome') {
        mirror=mesh.material=mesh.material.clone();
        mesh.material.name='Chrome';
      }
    });
    levels[level].add(copy);
    if (arm) sleeves[arm[2]].push(copy);
  }
  // Delta transforms map rest-model coordinates to current model coordinates.
  // Local bone matrices preserve the actual hierarchy for accessories.
  function set(key,delta) {
    bones[key].delta.copy(delta);
    bones[key].driven=true;
  }
  function apply() {
    for (const entry of order) {
      const {b,delta,absolute,bind,local}=entry;
      const parent=bones[b.parent.name];
      if (!entry.driven) {
        b.matrix.copy(local);
        if (parent) delta.copy(parent.delta); else delta.identity();
      } else {
        b.matrix.copy(delta).multiply(bind);
        if (parent) b.matrix.premultiply(parent.absolute);
      }
      absolute.copy(bind).premultiply(delta).invert();
      entry.driven=false;
      b.matrixWorldNeedsUpdate=true;
    }
  }
  function pivot(key,turn) {
    const p=v().setFromMatrixPosition(bones[key].bind);
    return translate(p).multiply(turn).multiply(translate(p.negate()));
  }
  function segment(key,next,start,end) {
    const a=v().setFromMatrixPosition(bones[key].bind);
    const b=v().setFromMatrixPosition(bones[next].bind).sub(a);
    const d=end.clone().sub(start);
    const q=new T.Quaternion().setFromUnitVectors(b.clone().normalize(),d.clone().normalize());
    // Stretch along the bone only. Wrists stay locked even in network poses.
    const orient=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,b.clone().normalize()));
    const scale=new T.Matrix4().makeScale(1,d.length()/b.length(),1);
    set(key,translate(start).multiply(new T.Matrix4().makeRotationFromQuaternion(q))
      .multiply(orient).multiply(scale).multiply(orient.invert()).multiply(translate(a.negate())));
  }
  function arm(s,shoulder,goal,axis,grip=0,pole) {
    const suffix=s>0?'L':'R';
    const k='Hand'+suffix;
    const reach=shoulder.clone().sub(goal).normalize();
    const z=axis?.clone().normalize() || forward.clone().addScaledVector(reach,-reach.z).normalize();
    // Hand local +Z follows the handle, +Y points back towards the wrist.
    const x=reach.clone().cross(z);
    if (x.lengthSq()<.001) x.set(1,0,0);
    x.normalize();
    const y=z.clone().cross(x).normalize();
    const wrist=goal.clone().addScaledVector(y,.077-.022*grip).addScaledVector(x,s*.044*grip);
    const basis=new T.Matrix4().makeBasis(x,y,z).multiply(rz(-s*Math.PI/6));
    set(k,translate(wrist).multiply(basis).multiply(translate(v().setFromMatrixPosition(bones[k].bind).negate())));
    const span=wrist.clone().sub(shoulder);
    const len=span.length();
    span.normalize();
    const bend=pole || v(s*.44,-.68,-.68);
    bend.addScaledVector(span,-bend.dot(span)).normalize();
    const elbow=shoulder.clone().lerp(wrist,.54).addScaledVector(bend,Math.sqrt(Math.max(.0005,.295**2-(len/2)**2)));
    segment('UpperArm'+suffix,'Forearm'+suffix,shoulder,elbow);
    segment('Forearm'+suffix,k,elbow,wrist);
    let fingers=bones[k].delta.clone(),thumb=fingers.clone();
    for (let j=0;j<3;j++) {
      const angle=-s*(grip*[.38,.79,.87][j]+.13+.095*(1-grip));
      fingers.multiply(pivot('Middle'+j+suffix,rz(angle)));
      for(const finger of ['Index','Middle','Ring','Little']) set(finger+j+suffix,fingers);
      const key='Thumb'+j+suffix;
      thumb.multiply(pivot(key,new T.Matrix4().makeRotationX(grip*.52)));
      set(key,thumb);
    }
  }
  function full(a) {
    const {torso,head,legs,arms,rod,auger,stool}=a;
    const seated=stool.visible || a.onTransport;
    const ride=a.snowmobileRider;
    const drill=auger.visible;
    const hold=a.heldFish?.visible;
    const hip=torso.position.clone();
    hip.y+=seated?.053:.03;
    if (drill) hip.z+=.08;
    const lean=torso.rotation.clone();
    if (ride) lean.x+=.26;
    if (drill) lean.x=.42;
    const body=translate(hip).multiply(new T.Matrix4().makeRotationFromEuler(lean)).multiply(translate(v(0,-.92,0)));
    set('Hips',translate(hip).multiply(translate(v(0,-.92,0))));
    set('Spine',body);
    const look=head.rotation.clone();
    look.x+=drill?-.24:ride?-.31:seated?.1:0;
    set('Head',body.clone().multiply(pivot('Head',new T.Matrix4().makeRotationFromEuler(look))));
    for (const leg of legs) {
      const s=leg.side, l=s>0?'L':'R';
      const start=hip.clone().add(v(.103*s,0,0));
      const knee=leg.knee.clone(), ankle=leg.ankle.clone();
      if (!seated) { knee.x-=s*.032; ankle.x-=s*.006; }
      else if (!ride) { knee.z=hip.z+.395; knee.y=.493; }
      ankle.y-=.006;
      segment('Thigh'+l,'Shin'+l,start,knee);
      segment('Shin'+l,'Foot'+l,knee,ankle);
      set('Foot'+l,translate(ankle).multiply(new T.Matrix4().makeRotationFromEuler(leg.boot.rotation))
        .multiply(translate(v(-.144*s,-.104,0))));
    }
    for (const limb of arms) {
      const s=limb.side;
      const shoulder=v(s*.206,1.462,0).applyMatrix4(body);
      const goal=limb.hand.clone();
      let axis, grip=0;
      if (drill) { axis=up; grip=1; }
      else if (ride && a.riderGrips) {
        axis=v().fromArray(a.riderGrips[1]).sub(v().fromArray(a.riderGrips[0])).normalize();
        const along=axis.clone().cross(up);
        axis.multiplyScalar(-s*.05).addScaledVector(up,.0046).addScaledVector(along,.0933);
        grip=1;
      } else if (rod.visible && s>0) {
        goal.copy(rod.position);
        axis=forward.clone().applyQuaternion(rod.quaternion);
        grip=1;
      } else if (hold) { grip=.45; axis=v(-s,.2,.1); }
      else if (a.towing && s>0 && !seated) {
        goal.set(.17,.77,0); axis=v(0,0,1); grip=.9;
      }
      else if (!seated && !a.dancing && !a.bag) {
        goal.x=s*.31; goal.y-=.028;
      }
      arm(s,shoulder,goal,axis,grip);
    }
    apply();
  }
  return {model,arm,apply,full,mirror,sleeves,dispose(){mirror?.dispose();skeleton?.dispose();model.removeFromParent();}};
}

export function fitFisherman(avatar) {
  const {root,torso,legs,arms}=avatar;
  const fallback=[torso,...legs.flatMap(l=>[l.upper,l.lower,l.boot,l.pad]),...arms.flatMap(a=>[a.upper,a.lower,a.mitten])];
  let rig,disposed=false,active=true;
  function update() {
    if (!rig) return;
    rig.model.visible=active;
    for (const o of fallback) o.visible=!active;
    if (active) rig.full(avatar);
  }
  const ready=asset('fisherman_pro').then(src=>{
    if (disposed || !src) return;
    rig=instantiate(src,false);
    root.add(rig.model);
    update();
  });
  return {ready,update,select(value){if(active!==value){active=value;update();}},dispose(){disposed=true;rig?.dispose();}};
}

// Local camera arms and the driver's chassis use the same gloves and solver.
export function fitArms(parent) {
  let rig,disposed=false;
  function show(targets,legacy,enabled=true){
    if (!rig && enabled && targets.length) {
      rig={pending:true};
      asset('fisherman_pro').then(src=>{
        if (!src || disposed) {rig=null;return;}
        rig=instantiate(src,true);
        rig.model.visible=false;
        parent.add(rig.model);
      });
    }
    if (!rig?.model) return;
    rig.model.visible=enabled && targets.length>0;
    if (!rig.model.visible) return;
    for (const o of legacy) o.visible=false;
    for (const s of [-1,1]) {
      const target=targets.find(t=>t.s===s);
      for(const o of rig.sleeves[s>0?'L':'R']) o.visible=!!target;
      if (target) rig.arm(s,target.start,target.point,target.axis,target.grip,target.pole);
    }
    rig.apply();
  }
  show.dispose=()=>{disposed=true;rig?.dispose?.();};
  return show;
}

// One small reflection probe for nearby avatars. Capture only when the
// reflections preset is enabled, never render the wearer into its own lens.
const probes=new WeakMap();
export function reflectGoggles({renderer,scene,camera},now) {
  let state=probes.get(scene);
  if (!state) {
    state={next:0};
    probes.set(scene,state);
  }
  if(now<state.next) return;
  state.next=now+650;
  let wearer,nearest=6;
  for(const root of scene.children) {
    if(root.name!=='Fisherman'||!root.visible) continue;
    const distance=root.position.distanceTo(camera.position);
    if(distance>=nearest) continue;
    const model=root.children.find(c=>c.name==='FishermanPro' && c.visible);
    if(model) {wearer=root;nearest=distance;}
  }
  if (!scene.environment || !wearer) {
    if (state.chrome?.envMap) {
      state.chrome.envMap=null;
      state.chrome.needsUpdate=true;
    }
    return;
  }
  if (!state.probe) {
    const target=new T.WebGLCubeRenderTarget(128,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
    state.probe=new T.CubeCamera(.08,2000,target);
    scene.addEventListener('dispose',()=>target.dispose());
  }
  const model=wearer.getObjectByName('FishermanPro');
  const {probe}=state;
  const glass=model.getObjectByName('LOD0_Goggles');
  let chrome;
  glass?.traverse(o=>{if(o.material?.name==='Chrome') chrome=o.material;});
  if (state.chrome && state.chrome!==chrome) {
    state.chrome.envMap=null;
    state.chrome.needsUpdate=true;
  }
  state.chrome=chrome;
  if (!state.chrome) return;
  const head=model.getObjectByName('Head');
  head.localToWorld(probe.position.set(0,.11,.14));
  const shadows=renderer.shadowMap.autoUpdate,visible=camera.visible;
  wearer.visible=false;
  camera.visible=false;
  renderer.shadowMap.autoUpdate=false;
  try {
    probe.update(renderer,scene);
    if (!state.chrome.envMap) {
      state.chrome.envMap=probe.renderTarget.texture;
      state.chrome.envMapIntensity=.64;
      state.chrome.needsUpdate=true;
    }
  } finally {
    renderer.shadowMap.autoUpdate=shadows;
    camera.visible=visible;
    wearer.visible=true;
  }
}
