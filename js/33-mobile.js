import * as THREE from 'three';

export const mobile = matchMedia('(pointer: coarse), (hover: none)').matches ||
  (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 820);

const view = new THREE.Frustum();
const clip = new THREE.Matrix4();
const eye = new THREE.Vector3();
const probe = new THREE.Sphere();
let ready = false, haze = Infinity;

export function beginView(camera, fog) {
  camera.updateWorldMatrix(true, false);
  eye.setFromMatrixPosition(camera.matrixWorld);
  clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  view.setFromProjectionMatrix(clip);
  haze = fog?.density > 0 ? 2.15 / fog.density : Infinity;
  ready = true;
}

// Keep a margin for moving limbs, shadows and objects entering the frame.
export function inView(point, radius, range) {
  if (!mobile || !ready) return true;
  const dx = point.x-eye.x, dy = point.y-eye.y, dz = point.z-eye.z;
  const distanceSq = dx*dx + dy*dy + dz*dz;
  if (distanceSq < (radius+6)**2) return true;
  if (distanceSq > (radius + Math.min(range,haze))**2) return false;
  probe.center.set(point.x,point.y,point.z);
  probe.radius = radius + 1.8;
  return view.intersectsSphere(probe);
}

// Index static scenery once. Keep one draw per material and update the
// visible prefix of the instance buffers only when a cell enters or leaves.
export function sceneryBatch(mesh, range, size = 48) {
  if (!mesh.count) return () => {};
  const buckets = new Map();
  const matrix = new THREE.Matrix4(), bounds = new THREE.Box3();
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  mesh.updateWorldMatrix(true,false);
  for (let i=0; i<mesh.count; i++) {
    mesh.getMatrixAt(i,matrix);
    matrix.premultiply(mesh.matrixWorld);
    const m=matrix.elements;
    const key=Math.floor(m[12]/size)+','+Math.floor(m[14]/size);
    let cell=buckets.get(key);
    if (!cell) {
      cell={box:new THREE.Box3(), ids:[], active:false};
      buckets.set(key,cell);
    }
    cell.box.union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix));
    cell.ids.push(i);
  }
  const cells=Array.from(buckets.values());
  for (const cell of cells) {
    cell.sphere=cell.box.getBoundingSphere(new THREE.Sphere());
    cell.sphere.radius+=mesh.castShadow ? 9 : 2;
  }
  const sources=[mesh.instanceMatrix,mesh.instanceColor].filter(Boolean).map(attr=>{
    attr.setUsage(THREE.DynamicDrawUsage);
    return {attr, original:attr.array.slice()};
  });
  mesh.frustumCulled=false;
  mesh.count=0;
  mesh.visible=false;
  return () => {
    let changed=false;
    for (const cell of cells) {
      const active=inView(cell.sphere.center,cell.sphere.radius,range);
      if (active!==cell.active) { cell.active=active; changed=true; }
    }
    if (!changed) return;
    let count=0;
    for (const {attr,original} of sources) {
      const stride=attr.itemSize, out=attr.array;
      count=0;
      for (const cell of cells) {
        if (!cell.active) continue;
        for (const id of cell.ids) {
          const start=id*stride, dest=count++*stride;
          for(let k=0;k<stride;k++) out[dest+k]=original[start+k];
        }
      }
      if (count) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,count*stride);
        attr.needsUpdate=true;
      }
    }
    mesh.count=count;
    mesh.visible=count>0;
  };
}

export function createResolutionControl(renderer, root) {
  let scale=1, elapsed=0, frames=0, fastWindows=0;
  function resize() {
    const w=root.clientWidth, h=root.clientHeight;
    if (!w || !h) return;
    const budget = Math.sqrt(1100000/(w*h));
    const ratio = Math.min(devicePixelRatio || 1,1.35,budget)*scale;
    renderer.setDrawingBufferSize(w,h,ratio);
  }
  function frame(ms, playing) {
    if (!playing || ms<=0 || ms>250) {
      frames=elapsed=fastWindows=0;
      return;
    }
    elapsed+=ms;
    frames++;
    if (elapsed<1800) return;
    const avg=elapsed/frames;
    frames=elapsed=0;
    fastWindows=avg<25 ? fastWindows+1 : 0;
    const next=avg>37 ? Math.max(.70,scale-.10) :
      fastWindows>=3 ? Math.min(1,scale+.05) : scale;
    if (Math.abs(next-scale)>.001) {
      scale=next;
      fastWindows=0;
      resize();
    }
  }
  return {resize,frame};
}

// The height sampler keeps the original vertex grid. Each visible patch only
// needs its own triangle indices, so the vertex buffers are shared.
export function terrainTiles(mesh) {
  const geo=mesh.geometry, pos=geo.attributes.position, indices=geo.index.array;
  const cells=new Map(), vertex=new THREE.Vector3();
  for (let i=0;i<indices.length;i+=3) {
    vertex.fromBufferAttribute(pos,indices[i]);
    const key=Math.floor(vertex.x/144)+','+Math.floor(vertex.z/144);
    let cell=cells.get(key);
    if (!cell) {
      cell={box:new THREE.Box3(),indices:[],patch:null};
      cells.set(key,cell);
    }
    for (let j=i;j<i+3;j++) {
      cell.indices.push(indices[j]);
      cell.box.expandByPoint(vertex.fromBufferAttribute(pos,indices[j]));
    }
  }
  for(const cell of cells.values()) cell.sphere=cell.box.getBoundingSphere(new THREE.Sphere());
  const parent=mesh.parent;
  mesh.removeFromParent();
  return () => {
    for(const cell of cells.values()) {
      // Preserve the horizon in clear weather and at altitude.
      const show=inView(cell.sphere.center,cell.sphere.radius,2000);
      if (show && !cell.patch) {
        const part=new THREE.BufferGeometry();
        for(const [name,attr] of Object.entries(geo.attributes)) part.setAttribute(name,attr);
        part.setIndex(cell.indices);
        part.boundingSphere=cell.sphere;
        cell.indices=null;
        const patch=cell.patch=new THREE.Mesh(part,mesh.material);
        patch.name=mesh.name;
        patch.receiveShadow=mesh.receiveShadow;
        patch.matrixAutoUpdate=false;
        parent.add(patch);
      }
      if(cell.patch) cell.patch.visible=show;
    }
  };
}
