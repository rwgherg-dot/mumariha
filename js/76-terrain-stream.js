import {Frustum,Matrix4} from 'three';

// The height grid and dynamic triangle indices remain authoritative even
// outside the visible map, so remote tracks survive eviction and re-entry.
export function createTerrainStream(tiles){
  const frustum=new Frustum(),padded=new Frustum(),matrix=new Matrix4();
  let previousX=Infinity,previousZ=Infinity,previousRadius=-1,previousSecondary=null,building=null;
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
    const all=secondary===true,shadow2=Math.max(0,Number(secondary?.shadowRadius)||0)**2;
    const mirror=secondary?.mirror??(Boolean(secondary)&&!shadow2);
    const padding=Math.max(0,Number(secondary?.padding)||0);
    const radius=all?Infinity:cameraRadius(view)+padding;
    // A zoom narrows the frustum temporarily. Do not evict already prepared
    // sectors just to allocate them all again as soon as the player zooms out.
    const keepRadius=all?Infinity:view.zoom>1?cameraRadius(view,1)+padding:radius;
    const first=previousX===Infinity;
    const moved=Math.abs(x-previousX)>=12||Math.abs(z-previousZ)>=12||
      keepRadius!==previousRadius||mirror!==previousSecondary;
    if(moved){previousX=x;previousZ=z;previousRadius=keepRadius;previousSecondary=mirror;}
    const streamed=settings.stream!==undefined && !all;
    if(!mirror||budget){
      view.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      if(streamed){
        padded.copy(frustum);
        for(const plane of padded.planes)plane.constant+=48;
      }
    }
    const warmRadius=Math.min(radius+48,92),warm2=warmRadius*warmRadius,load2=(radius+48)**2,evict2=(keepRadius+128)**2;
    // Each fill builds six arrays, including the fine road vertices. Prepare
    // one sector ahead of a move or turn without making it visible early.
    const ahead2=(radius+80)**2,turn2=Math.min(load2,(warmRadius+48)**2);
    let candidate=null,nearest=Infinity,filled=0;
    const deadline=performance.now()+(settings.targetFPS>=90?1.1:settings.targetFPS>=60?1.7:2.5);
    for(const tile of tiles){
      const {mesh}=tile,g=mesh.geometry,box=g.boundingBox,lod=g.userData?.snowLOD;
      const dx=Math.max(0,box.min.x-x,x-box.max.x),dz=Math.max(0,box.min.z-z,z-box.max.z);
      const d2=dx*dx+dz*dz;
      const facing=mirror&&!budget||frustum.intersectsBox(box);
      // Only the planar mirror needs the whole surrounding landscape.
      // Local shadow casters still need to be drawn behind the camera.
      const inView=mirror||shadow2>0&&d2<=shadow2||facing;
      // Never delay nearby ground. Queue only distant sectors and discard
      // stale requests on a turn. Collision and snow height use the resident grid.
      if(!g.attributes.position){
        // Stage a full ring at startup. A turn in place must never assemble
        // several nearby road sectors at once outside the frame budget.
        if(building===tile && d2>ahead2){tile.discard?.();building=null;}
        if(d2<=load2 && (inView||d2<=warm2||streamed&&d2<=turn2)||building===tile){
          if(!budget || first&&d2<=warm2 || inView&&d2<=24*24){
            tile.fill();filled++;
            if(building===tile)building=null;
          }else{
            tile.priority=d2*(facing?1:1.55);
            tile.drawWhenReady=inView&&d2<=load2;
            pending.push(tile);
          }
        }else if(streamed && d2<nearest && d2<=ahead2 &&
          (mirror||padded.intersectsBox(box))){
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
    // A dense sector can contain tens of thousands of vertices. Check the
    // clock between chunks, publish complete buffers only and keep at most
    // one partially prepared sector even when the camera turns continuously.
    function prepare(tile){
      while(tile.fill(settings.targetFPS>=90?2048:4096)===false){
        if(performance.now()>=deadline){building=tile;return false;}
      }
      building=null;
      return true;
    }
    // A slow device may have spent the budget on visibility alone.
    // Still progress one chunk so distant sectors cannot starve.
    let warmedHidden=false;
    if(pending.length && filled<budget && (!filled||performance.now()<deadline)){
      // Finish an already-started sector first. Otherwise spend the budget
      // on visible ground before warming at most one out-of-view sector.
      pending.sort((a,b)=>{
        if(a===b)return 0;
        if(a===building)return -1;
        if(b===building)return 1;
        return Number(b.drawWhenReady)-Number(a.drawWhenReady)||a.priority-b.priority;
      });
      for(let i=0;i<pending.length && filled<budget;i++){
        const tile=pending[i];
        if(!tile.drawWhenReady&&warmedHidden)continue;
        if(!prepare(tile))return;
        if(!tile.drawWhenReady)warmedHidden=true;
        filled++;
        tile.mesh.visible=tile.drawWhenReady;
        if(performance.now()>=deadline)break;
      }
    }
    if(candidate && !warmedHidden && (!budget||filled<budget) && performance.now()<deadline)prepare(candidate);
  };
}

// A single far-plane radius is too small for wide landscape displays.
export function cameraRadius(camera,zoom=camera.zoom){
  return camera.far*Math.hypot(1,Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect)/zoom);
}
