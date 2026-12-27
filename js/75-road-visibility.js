import {Box3,Frustum,Matrix4,Vector3,DynamicDrawUsage} from 'three';

// Roads are static, world-aligned indexed strips. Keep a single submission
// and let the road and its snow imprints share the same visible triangles.
export function createRoadVisibility(geometry){
  const index=geometry.index,positions=geometry.attributes.position;
  const source=index.array.slice();
  index.setUsage(DynamicDrawUsage);
  const chunks=[],point=new Vector3(),matrix=new Matrix4(),frustum=new Frustum();
  // On mobile, 4 quads in each row and 16 rows (about 32 m) per chunk.
  const stride=4*6*16;
  for(let start=0;start<source.length;start+=stride){
    const end=Math.min(start+stride,source.length),bounds=new Box3();
    for(let j=start;j<end;j++)bounds.expandByPoint(point.fromBufferAttribute(positions,source[j]));
    // Include displacement from the packed snow shader.
    chunks.push({bounds:bounds.expandByScalar(1),indices:source.subarray(start,end),visible:true});
  }
  geometry.setDrawRange(0,source.length);
  return function updateRoads(camera){
    if(camera){
      camera.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    let changed=false;
    for(const chunk of chunks){
      const visible=!camera||frustum.intersectsBox(chunk.bounds);
      if(visible!==chunk.visible){chunk.visible=visible;changed=true;}
    }
    if(!changed)return;
    let count=0;
    for(const chunk of chunks)if(chunk.visible){
      index.array.set(chunk.indices,count);
      count+=chunk.indices.length;
    }
    geometry.setDrawRange(0,count);
    if(count){
      index.clearUpdateRanges();
      index.addUpdateRange(0,count);
      index.needsUpdate=true;
    }
  };
}
