import { createShoreLodge } from './63-shore-lodge.js?v=mobilePerf2';
import { worldPoint,lodgePoint,lodgePlan,lodgePackingWeight,lodgeEdgeBankWeight } from './63-lodge-layout.js?v=cafeWalk1';
import * as THREE from 'three';

// Only the short launch from the base to the ice is kept clear of drifts.
const launch = [[538,222],[541,216],[548,214.5],[552,215],[556,216],[562,219],[566,221],[570,222]];
const cellSize = 32;

function createCollisionGrid() {
  const cells = new Map();
  const solids = [];
  const cell = (x) => Math.floor(x / cellSize);
  const key = (x, z) => x + ',' + z;

  function add(x, z, halfWidth, halfDepth, yaw) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const rx = Math.abs(c) * halfWidth + Math.abs(s) * halfDepth;
    const rz = Math.abs(s) * halfWidth + Math.abs(c) * halfDepth;
    const solid = { x, z, halfWidth, halfDepth, c, s, rx, rz };
    solids.push(solid);
    for (let iz = cell(z - rz); iz <= cell(z + rz); iz++) {
      for (let ix = cell(x - rx); ix <= cell(x + rx); ix++) {
        const address = key(ix, iz);
        if (!cells.has(address)) cells.set(address, []);
        cells.get(address).push(solid);
      }
    }
  }

  function blocks(x, z, halfWidth, halfDepth = 0, yaw = 0) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const circle = halfDepth === 0;
    const reachX = circle ? halfWidth : Math.abs(c) * halfWidth + Math.abs(s) * halfDepth;
    const reachZ = circle ? halfWidth : Math.abs(s) * halfWidth + Math.abs(c) * halfDepth;
    for (let iz = cell(z - reachZ); iz <= cell(z + reachZ); iz++) {
      for (let ix = cell(x - reachX); ix <= cell(x + reachX); ix++) {
        const candidates = cells.get(key(ix, iz));
        if (!candidates) continue;
        for (const solid of candidates) {
          const dx = x - solid.x;
          const dz = z - solid.z;
          const localX = Math.abs(solid.c * dx - solid.s * dz);
          const localZ = Math.abs(solid.s * dx + solid.c * dz);
          const w = solid.halfWidth;
          const d = solid.halfDepth;
          if (circle) {
            const gapX = Math.max(0, localX - w);
            const gapZ = Math.max(0, localZ - d);
            if (gapX * gapX + gapZ * gapZ < halfWidth * halfWidth) return true;
            continue;
          }
          // Test the axes of both boxes so angled approaches can clear corners.
          const parallel = Math.abs(c * solid.c + s * solid.s);
          const across = Math.abs(s * solid.c - c * solid.s);
          if (localX >= w + halfWidth * parallel + halfDepth * across ||
              localZ >= d + halfWidth * across + halfDepth * parallel ||
              Math.abs(c * dx - s * dz) >= halfWidth + w * parallel + d * across ||
              Math.abs(s * dx + c * dz) >= halfDepth + w * across + d * parallel) continue;
          return true;
        }
      }
    }
    return false;
  }

  function crosses(x, z, endX, endZ) {
    const pad = .07;
    for (const solid of solids) {
      if (Math.max(x, endX) < solid.x - solid.rx - pad || Math.min(x, endX) > solid.x + solid.rx + pad ||
          Math.max(z, endZ) < solid.z - solid.rz - pad || Math.min(z, endZ) > solid.z + solid.rz + pad) continue;
      const dx = x - solid.x;
      const dz = z - solid.z;
      const across = endX - x;
      const along = endZ - z;
      const axes = [
        [solid.c * dx - solid.s * dz, solid.c * across - solid.s * along, solid.halfWidth + pad],
        [solid.s * dx + solid.c * dz, solid.s * across + solid.c * along, solid.halfDepth + pad],
      ];
      let near = 0;
      let far = 1;
      for (const [start, delta, extent] of axes) {
        if (Math.abs(delta) < 1e-6) {
          if (Math.abs(start) > extent) { near = Infinity; break; }
        } else {
          const entry = (-extent - start) / delta;
          const exit = (extent - start) / delta;
          near = Math.max(near, Math.min(entry, exit));
          far = Math.min(far, Math.max(entry, exit));
        }
      }
      if (near <= far) return true;
    }
    return false;
  }

  return { add, blocks, crosses };
}

export function createTerrainClearance() {
  const size=24,roadSize=12,roadsGrid=new Map(),fencesGrid=new Map(),segments=[];
  const key=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);
  function register(grid,minX,minZ,maxX,maxZ,fn,cellSize=size) {
    for(let i=Math.floor(minX/cellSize);i<=Math.floor(maxX/cellSize);i++){
      for(let j=Math.floor(minZ/cellSize);j<=Math.floor(maxZ/cellSize);j++){
        const k=i+','+j;
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(fn);
      }
    }
  }
  {
    const curve=new THREE.CatmullRomCurve3(launch.map(([u,v])=>{
      const [x,z]=worldPoint(u,v);
      return new THREE.Vector3(x,0,z);
    }));
    const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/1.0));
    const radius=4.9,reach=radius+10.5;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const inv=1/Math.max(.0001,dx*dx+dz*dz);
      const seg={x:a.x,z:a.z,dx,dz,inv,radius,length:Math.hypot(dx,dz)};
      segments.push(seg);
      register(roadsGrid,Math.min(a.x,b.x)-reach,Math.min(a.z,b.z)-reach,
        Math.max(a.x,b.x)+reach,Math.max(a.z,b.z)+reach,seg,roadSize);
    }
  }
  const [minX,minZ]=worldPoint(517,222),[maxX,maxZ]=worldPoint(539,236);
  const parkingGap=(x,z)=>Math.max(minX-x,x-maxX,minZ-z,z-maxZ);
  function roadProjection(x,z,projection=null) {
    let gap=Infinity;
    for(const seg of roadsGrid.get(Math.floor(x/roadSize)+','+Math.floor(z/roadSize))||[]){
      const ox=x-seg.x,oz=z-seg.z;
      const t=Math.max(0,Math.min(1,(ox*seg.dx+oz*seg.dz)*seg.inv));
      const a=ox-t*seg.dx,b=oz-t*seg.dz,d2=a*a+b*b,threshold=gap+seg.radius;
      if(threshold>0&&d2<threshold*threshold){
        const next=Math.sqrt(d2)-seg.radius;
        if(projection){
          projection.across=(ox*seg.dz-oz*seg.dx)/seg.length;
          projection.grade=seg.grade0===undefined?undefined:THREE.MathUtils.lerp(seg.grade0,seg.grade1,t);
        }
        gap=next;
      }
    }
    return gap;
  }
  const roadGap=(x,z)=>roadProjection(x,z);
  // Snow accumulates beside actual installed fences, not on random patches
  // of the plaza. The broad wind drift is continuous with the ground.
  function addFence(ax,az,bx,bz){
    const dx=bx-ax,dz=bz-az,inv=1/Math.max(.001,dx*dx+dz*dz),reach=3.0;
    register(fencesGrid,Math.min(ax,bx)-reach,Math.min(az,bz)-reach,
      Math.max(ax,bx)+reach,Math.max(az,bz)+reach,{ax,az,dx,dz,inv});
  }
  for(const span of lodgePlan.fences)for(let i=1;i<span.length;i++)
    addFence(...lodgePoint(...span[i-1]),...lodgePoint(...span[i]));
  function fenceGap(x,z){
    let gap=Infinity;
    for(const f of fencesGrid.get(key(x,z))||[]){
      const dx=x-f.ax,dz=z-f.az,t=Math.max(0,Math.min(1,(dx*f.dx+dz*f.dz)*f.inv));
      gap=Math.min(gap,Math.hypot(dx-t*f.dx,dz-t*f.dz));
    }
    return gap;
  }
  const clearance={};
  clearance.isCleared=(x,z)=>roadGap(x,z)<=0||parkingGap(x,z)<=0;
  clearance.roadGap=roadGap;
  clearance.roadProjection=(x,z)=>{const p={};p.gap=roadProjection(x,z,p);p.plazaGap=parkingGap(x,z);return p;};
  clearance.setRoadGrade=height=>{
    for(const seg of segments){seg.grade0=height(seg.x,seg.z);seg.grade1=height(seg.x+seg.dx,seg.z+seg.dz);}
  };
  clearance.snowProfile=(x,z,projection=null)=>{
    const g=projection?projection.gap:roadGap(x,z),plazaGap=parkingGap(x,z);
    const apron=Math.max(lodgePackingWeight(x,z),1-THREE.MathUtils.smoothstep(plazaGap,0,1.25));
    // Slightly irregular edge, with broad natural shoulders. The cleared
    // carriageway stays full-width and there are no islands in the plaza.
    const edge=.16*Math.sin(x*.81+z*.37)+.085*Math.sin(x*1.73-z*.92)+.062*Math.sin(x*2.83+z*1.27);
    const edgeGap=g+edge;
    const packed=Math.max(1-THREE.MathUtils.smoothstep(edgeGap,-.48,.50),apron);
    // A plough leaves a rounded but steeper face toward the road
    // and a long gentle back into untouched snow, not a wide pancake.
    const mound=.12*Math.sin(x*.48+z*.37)+.07*Math.sin(x*1.53-z*.73);
    const shoulder=THREE.MathUtils.smoothstep(edgeGap,-.16,.92+mound)*
      (1-THREE.MathUtils.smoothstep(edgeGap,1.05+mound,2.62+mound));
    const roadBank=shoulder*(1-apron);
    const perimeter=lodgeEdgeBankWeight(x,z)*(1-packed)*THREE.MathUtils.smoothstep(plazaGap,.35,1.45);
    const fence= (1-THREE.MathUtils.smoothstep(fenceGap(x,z),.12,2.5))*
      (1-packed)*THREE.MathUtils.smoothstep(g,.9,2.8);
    // Short uneven crumbs of scraped snow on the road side of
    // the ploughed pile. Never a continuous curb, never in the apron.
    const crumbs=THREE.MathUtils.smoothstep(edgeGap,-.89,-.35)*
      (1-THREE.MathUtils.smoothstep(edgeGap,-.24,.23))*(1-apron)*
      THREE.MathUtils.smoothstep(plazaGap,.65,2.25);
    return {packed,bank:Math.max(roadBank,perimeter),fence,crumbs};
  };
  clearance.bankWeight=(x,z)=>clearance.snowProfile(x,z).bank;
  clearance.needsFine=(x,z,r)=>{
    const g=roadGap(x,z),p=parkingGap(x,z);
    if(g<3.0+r&&p>-.8-r)return 12;
    if(fenceGap(x,z)<2.9+r&&p>-.8-r)return 12;
    return g<4.0+r||p<4.0+r?6:0;
  };
  return clearance;
}

export function createFishingBase(scene,surfaceHeight,terrainHeight,clearance) {
  const collisions = createCollisionGrid();
  const [padX,padZ]=worldPoint(544,225);
  const lodge=createShoreLodge(scene,surfaceHeight,terrainHeight,collisions,clearance.roadGap);

  const vehicleDecks=createCollisionGrid();
  for(const bounds of lodge.deckVehicleBounds)vehicleDecks.add(...bounds);
  return {
    // Raised wooden ramps are walkable but cannot be traversed by vehicles
    // and sled footprints: they retain a separate snow contact height.
    blocks(x,z,w,d=0,yaw=0){return (!d&&lodge.cafeAccess.blocks(x,z,w))||collisions.blocks(x,z,w,d,yaw)||(d>0&&vehicleDecks.blocks(x,z,w,d,yaw));},
    applyGraphics:lodge.applyGraphics,updateLighting:lodge.updateLighting,prepareLighting:lodge.prepareLighting,deckHeight:lodge.deckHeight,cafeAccess:lodge.cafeAccess,cafeShelter:lodge.cafeShelter,lodgeTrees:lodge.landscape,
    blocksRope: collisions.crosses,
    clearsTree(x, z, radius) {
      if (Math.hypot(x-padX,z-padZ)<radius+6) return true;
      if (collisions.blocks(x, z, radius + 1.2)) return true;
      const [minX, minZ] = worldPoint(517, 222);
      const [maxX, maxZ] = worldPoint(539, 236);
      if (x + radius > minX && x - radius < maxX && z + radius > minZ && z - radius < maxZ) return true;
      return clearance.roadGap(x,z)<radius+.9;
    },
  };
}


