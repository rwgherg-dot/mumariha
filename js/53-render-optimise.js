import * as THREE from 'three';

// Spatially bound opaque instance batches, retaining every original matrix,
// colour and the original prefix order used by the tree-density slider.
export function partitionInstances(scene, source, cellSize=160) {
  const cells=new Map(), matrices=source.instanceMatrix.array;
  for(let i=0;i<source.count;i++){
    const k=`${Math.floor(matrices[i*16+12]/cellSize)},${Math.floor(matrices[i*16+14]/cellSize)}`;
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(i);
  }
  for(const order of cells.values()){
    const mesh=new THREE.InstancedMesh(source.geometry,source.material,order.length);
    mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow;
    mesh.name=source.name;mesh.renderOrder=source.renderOrder;
    mesh.userData={...source.userData,instanceOrder:order};
    if(source.instanceColor)mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(order.length*3),3);
    for(let i=0;i<order.length;i++){
      const n=order[i];
      mesh.instanceMatrix.array.set(matrices.subarray(n*16,n*16+16),i*16);
      if(mesh.instanceColor)mesh.instanceColor.array.set(source.instanceColor.array.subarray(n*3,n*3+3),i*3);
    }
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate=false; // Identity, instance transforms are in world space.
    scene.add(mesh);
  }
}
export function treeDrawCount(mesh,density){
  const limit=Math.round(mesh.userData.treeCount*density/100);
  const order=mesh.userData.instanceOrder;
  if(!order)return limit;
  let lo=0,hi=order.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(order[mid]<limit)lo=mid+1;else hi=mid;
  }
  return lo;
}
export function refreshInstanceBounds(mesh){
  const count=mesh.count;
  mesh.count=mesh.instanceMatrix.count;
  mesh.computeBoundingSphere();
  mesh.count=count;
}
