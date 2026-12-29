import {Frustum,Matrix4} from 'three';

// The height grid and dynamic triangle indices remain authoritative even
// outside the visible map, so remote tracks survive eviction and re-entry.
export function createTerrainStream(tiles){
  const frustum=new Frustum(),padded=new Frustum(),matrix=new Matrix4();
  let previousX=Infinity,previousZ=Infinity,previousRadius=-1,previousSecondary=null;
  const pending=[];
  return function updateTerrain(view,secondary=false,settings={}){
    const budget=secondary===true?0:settings.stream||0;
    const relief=settings.relief??125;
    pending.length=0;
    const {x,z}=view.position;
    // Explicit true is retained for full-map tools. In gameplay a
    // secondary pass uses a finite padded radius: the reflective camera
    // shares the same horizontal position, and near shadow cameras do not
    // need every refined village sector resident on a phone.
    const all=secondary===true,hasSecondary=Boolean(secondary);
    const radius=all?Infinity:cameraRadius(view)+(hasSecondary?Math.max(0,Number(secondary.padding)||0):0);
    const moved=Math.abs(x-previousX)>=12||Math.abs(z-previousZ)>=12||
      radius!==previousRadius||hasSecondary!==previousSecondary;
    if(moved){previousX=x;previousZ=z;previousRadius=radius;previousSecondary=hasSecondary;}
    const streamed=settings.stream!==undefined && !all;
    if(!hasSecondary){
      view.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      if(streamed){
        padded.copy(frustum);
        for(const plane of padded.planes)plane.constant+=48;
      }
    }
    const warmRadius=Math.min(radius+48,92),warm2=warmRadius*warmRadius,load2=(radius+48)**2,evict2=(radius+128)**2;
    // Each fill builds six arrays, including the fine road vertices. Prepare
    // one sector ahead of a move or turn without making it visible early.
    const ahead2=(radius+80)**2,turn2=Math.min(load2,(warmRadius+48)**2);
    let candidate=null,nearest=Infinity,filled=0;
    const deadline=performance.now()+2.5;
    for(const tile of tiles){
      const {mesh}=tile,g=mesh.geometry,box=g.boundingBox,lod=g.userData?.snowLOD;
      const dx=Math.max(0,box.min.x-x,x-box.max.x),dz=Math.max(0,box.min.z-z,z-box.max.z);
      const d2=dx*dx+dz*dz;
      const inView=hasSecondary||frustum.intersectsBox(box);
      // Never delay nearby ground. Queue only distant sectors and discard
      // stale requests on a turn. Collision and snow height use the resident grid.
      if(!g.attributes.position){
        if(d2<=load2 && (inView||(!streamed&&d2<=warm2))){
          if(!budget||d2<=warm2){tile.fill();filled++;}
          else {tile.priority=d2;pending.push(tile);}
        }else if(streamed && d2<nearest && d2<=ahead2 &&
          (d2<=turn2||hasSecondary||padded.intersectsBox(box))){
          candidate=tile;
          nearest=d2;
        }
      }
      else if(moved&&g.attributes.position&&d2>evict2){
        g.dispose();
        for(const name of Object.keys(g.attributes))g.deleteAttribute(name);
      }
      mesh.visible=Boolean(g.attributes.position&&inView&&d2<=load2);
      if(lod){
        // Hysteresis eliminates visual oscillation around the switch.
        // No physics/active depression ever uses this distant index set.
        // The detailed .15-.32 m road relief is sub-pixel far sooner
        // than the broad terrain. Keep full detail within the useful
        // view range, and never simplify an active deformation patch.
        const far=!lod.active&&d2>(lod.far?relief*.76:relief)**2;
        if(far!==lod.far){lod.far=far;g.setDrawRange(far?lod.fullCount:0,far?lod.farCount:lod.fullCount);}
      }
    }
    if(pending.length && filled<budget && performance.now()<deadline){
      pending.sort((a,b)=>a.priority-b.priority);
      for(let i=0;i<pending.length && filled<budget;i++){
        const tile=pending[i];
        tile.fill();
        filled++;
        tile.mesh.visible=true;
        if(performance.now()>=deadline)break;
      }
    }
    if(candidate && (!budget||filled<budget) && performance.now()<deadline)candidate.fill();
  };
}

// A single far-plane radius is too small for wide landscape displays.
export function cameraRadius(camera){
  return camera.far*Math.hypot(1,Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect)/camera.zoom);
}
