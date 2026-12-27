import {Frustum,Matrix4} from 'three';

// The height grid and dynamic triangle indices remain authoritative even
// outside the visible map, so remote tracks survive eviction and re-entry.
export function createTerrainStream(tiles){
  const frustum=new Frustum(),matrix=new Matrix4();
  let previousX=Infinity,previousZ=Infinity,previousRadius=-1;
  function residency(x,z,radius){
    if(Math.abs(x-previousX)<12&&Math.abs(z-previousZ)<12&&radius===previousRadius)return;
    previousX=x;previousZ=z;previousRadius=radius;
    for(const tile of tiles){
      const g=tile.mesh.geometry,box=g.boundingBox;
      const dx=Math.max(0,box.min.x-x,x-box.max.x),dz=Math.max(0,box.min.z-z,z-box.max.z);
      const d2=dx*dx+dz*dz;
      if(!g.attributes.position&&d2<=(radius+48)**2){
        tile.fill();
      }else if(g.attributes.position&&d2>(radius+128)**2){
        g.dispose();
        for(const name of Object.keys(g.attributes))g.deleteAttribute(name);
      }
    }
  }
  return function updateTerrain(view,secondary=false){
    const {x,z}=view.position;
    const radius=secondary?Infinity:cameraRadius(view);
    residency(x,z,radius);
    if(!secondary){
      view.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
    }
    for(const {mesh} of tiles){
      mesh.visible=secondary||Boolean(mesh.geometry.attributes.position&&frustum.intersectsBox(mesh.geometry.boundingBox));
      const g=mesh.geometry,lod=g.userData?.snowLOD;
      if(lod){
        const box=g.boundingBox,dx=Math.max(0,box.min.x-x,x-box.max.x),dz=Math.max(0,box.min.z-z,z-box.max.z);
        // Hysteresis eliminates visual oscillation around the switch.
        // No physics/active depression ever uses this distant index set.
        const far=!lod.active&&dx*dx+dz*dz>(lod.far?132:166)**2;
        if(far!==lod.far){
          lod.far=far;g.setDrawRange(far?lod.fullCount:0,far?lod.farCount:lod.fullCount);
        }
      }
    }
  };
}

// A single far-plane radius is too small for wide landscape displays.
export function cameraRadius(camera){
  return camera.far*Math.hypot(1,Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect)/camera.zoom);
}
