import { addParkingDetails } from './59-parking.js?v=fix2';
import * as THREE from 'three';
import { addHolidayTree } from './45-holiday-market.js?v=lot1';

// Static decorations are batched by shape, including bulbs and the tree ornaments.
export function addFestival(scene, worldPoint, terrainHeight, collisions,roadGap) {
  const park = new THREE.Group();
  park.name = 'Зимняя рыбалка на Мумарихе';
  scene.add(park);
  const wood=0x87523b, pine=0x104e42, snow=0xf2f9ff, red=0xb12231, gold=0xffbb4e, dark=0x20343e;
  const solids=new THREE.MeshStandardMaterial({roughness:.79,flatShading:true});
  const lit=new THREE.MeshBasicMaterial({toneMapped:false});
  const cube=new THREE.BoxGeometry(), ball=new THREE.SphereGeometry(1,10,7);
  const cone=new THREE.ConeGeometry(1,1,14), rod=new THREE.CylinderGeometry(1,1,1,8);
  const bulb=new THREE.SphereGeometry(1,7,5), windowPane=new THREE.BoxGeometry();
  // One timber batch. Keep grain parallel to the long axis of each beam.
  const timber=cube.clone();
  const boards=document.createElement('canvas');boards.width=512;boards.height=256;
  const brush=boards.getContext('2d');
  brush.fillStyle='#fffbf3';brush.fillRect(0,0,512,256);
  for(let i=0;i<320;i++){
    brush.beginPath();
    for(let x=0;x<=512;x+=8){
      const warp=Math.cos(x*Math.PI/128+i*.031)*1.8;
      const knot=Math.exp(-((x-135)**2)/1100-((i-113)**2)/294);
      brush.lineTo(x,i*.8+warp+(i-113)*knot*.9);
    }
    brush.lineWidth=.55+.47*Math.cos(i*37);
    brush.strokeStyle='rgba(56,26,10,'+(.18+.15*Math.sin(i*7))+')';
    brush.stroke();
  }
  const grain=new THREE.CanvasTexture(boards);
  grain.colorSpace=THREE.SRGBColorSpace;grain.anisotropy=4;
  const woodFinish=new THREE.MeshStandardMaterial({map:grain,roughness:.88});
  const timberColors=new Set([wood,0x875338,0x603721,0x866043,0x775138,0x906949]);
  const batches=new Map(), transform=new THREE.Object3D();
  const halos=[],shine=[];
  function add(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    if(shape===cube && timberColors.has(color)){
      shape=timber;
      if(h>w && !rx && !rz){[w,h]=[h,w];rz=Math.PI/2;}
    }
    transform.position.set(x,y,z);
    transform.rotation.set(rx,ry,rz);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    if(!batches.has(shape)) batches.set(shape,[]);
    batches.get(shape).push([transform.matrix.clone(),new THREE.Color(color)]);
  }
  function light(x,y,z,color=0xffdb8b,r=.06) {
    add(bulb,color,x,y,z,r,r,r);
    halos.push(x,y,z);
    new THREE.Color(color).toArray(shine,shine.length);
  }
  function place(u,v,w,d) {
    const [x,z]=worldPoint(u,v);
    if(w) collisions.add(x,z,w,d,0);
    return [x,terrainHeight(x,z)+.055,z];
  }
  function beam(a,b,color,r) {
    const delta=b.clone().sub(a);
    transform.position.lerpVectors(a,b,.5);
    transform.scale.set(r,delta.length(),r);
    transform.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    transform.updateMatrix();
    if(!batches.has(rod)) batches.set(rod,[]);
    batches.get(rod).push([transform.matrix.clone(),new THREE.Color(color)]);
  }
  const [gx,gy,gz,gateYaw,gateHalf]=addParkingDetails({
    park,worldPoint,height:terrainHeight,collisions,roadGap,add,cube,rod,ball,windowPane,light
  });

  // Perimeter lights and a clear exit to the lake.
  function row(coords) {
    let last;
    for(const [u,v] of coords) {
      const [x,y,z]=place(u,v,.13,.13);
      add(rod,wood,x,y+1.7,z,.095,3.8,.095);
      add(cone,pine,x,y+3.75,z,.24,.41,.24);
      light(x,y+3.98,z,0xffdf83,.07);
      const top=new THREE.Vector3(x,y+3.53,z);
      if(last) {
        const length=top.distanceTo(last), steps=Math.ceil(length/.56);
        let previous=last;
        for(let i=1;i<=steps;i++) {
          const t=i/steps;
          const p=last.clone().lerp(top,t);
          p.y-=2.35*t*(1-t);
          beam(previous,p,dark,.012);
          light(p.x,p.y-.045,p.z,i%3===0?0xffc674:0xffe6b3,.047);
          previous=p;
        }
      }
      last=top;
    }
  }
  row([[518,222.7],[521.8,222.7],[525,222.7],[530,222.7],[534,222.7]]);
  row([[517.7,229],[517.7,232],[517.7,235.4],[522,235.4],[526,235.4],[530,235.4],[534,235.4],[538,235.4],[538,232.3],[538,229.3]]);

  // Strings fan out from the festival entrance over the shopping lane.
  // Reuse the existing batched bulbs and additive halos, including on mobile.
  function festoon(start,end,sag,spacing) {
    const n=Math.ceil(start.distanceTo(end)/spacing);
    let last=start;
    for(let i=1;i<=n;i++){
      const t=i/n, point=start.clone().lerp(end,t);
      point.y-=4*sag*t*(1-t);
      beam(last,point,dark,.012);
      light(point.x,point.y-.055,point.z,i%4===0?0xffba57:0xffe6af,.061);
      last=point;
    }
  }
  const ends=[];
  for(const u of [522.7,532.3]){
    const [x,y,z]=place(u,228.8,.14,.14);
    add(rod,wood,x,y+2,z,.105,4.35,.105);
    add(cone,pine,x,y+4.24,z,.25,.38,.25);
    light(x,y+4.48,z,gold,.09);
    ends.push(new THREE.Vector3(x,y+4,z));
  }
  festoon(ends[0],ends[1],.68,.46);
  for(const [u,end] of [[521.8,ends[0]],[525,ends[0]],[530,ends[1]],[534,ends[1]]]){
    const [x,y,z]=place(u,222.7);
    festoon(new THREE.Vector3(x,y+3.53,z),end,.42,.49);
  }
  for(const side of [-1,1]){
    const x=gx+Math.sin(gateYaw)*side*gateHalf,z=gz+Math.cos(gateYaw)*side*gateHalf;
    add(rod,dark,x,gy+4.31,z,.041,.29,.041);
    add(ball,gold,x,gy+4.46,z,.072,.072,.072);
    festoon(new THREE.Vector3(x,gy+4.4,z),ends[1],.35,.45);
  }

  const [tx,ty,tz]=place(527.5,232.4,1.7,1.7);
  addHolidayTree(park,tx,ty,tz);
  for(let i=0;i<10;i++){
    const a=i*2.4,x=tx+1.43*Math.cos(a),z=tz+1.43*Math.sin(a);
    const y=terrainHeight(x,z)+.055,h=.38+(i%3)*.17;
    add(cube,[red,pine,0x365583][i%3],x,y+h/2,z,.61,h,.55);
    add(cube,gold,x,y+h/2,z,.09,h+.01,.56);
    add(cube,gold,x,y+h/2,z,.62,h+.02,.08);
  }
  function snowman(u,v){
    const [x,y,z]=place(u,v,.53,.53);
    for(const [h,r] of [[.45,.57],[1.13,.44],[1.73,.34]]) add(ball,snow,x,y+h,z,r,r,r);
    add(rod,red,x,y+1.44,z,.38,.16,.38);
    add(rod,dark,x,y+2.12,z,.255,.35,.255);
    add(rod,dark,x,y+1.96,z,.39,.07,.39);
    add(cone,0xff8727,x,y+1.71,z-.42,.076,.31,.076,-Math.PI/2);
    for(const side of [-1,1]) {
      add(ball,dark,x+side*.124,y+1.8,z-.31,.036,.036,.036);
      beam(new THREE.Vector3(x,y+1.1,z),new THREE.Vector3(x+.85*side,y+1.57,z),wood,.035);
    }
  }
  snowman(535.9,228.5);snowman(519.5,230.9);
  for(const u of [523.9,531.2]){
    const [x,y,z]=place(u,231,1.19,.4);
    for(const side of [-1,1])add(cube,dark,x+side*.88,y+.2,z,.16,.65,.56);
    for(let i=-1;i<=1;i++)add(cube,wood,x,y+.53,z+i*.2,2.38,.09,.19);
    for(let j=0;j<3;j++)add(cube,wood,x,y+.7+j*.164,z+.32,2.38,.146,.094);
    for(const side of [-1,1]){
      add(cube,dark,x+side*.88,y+.81,z+.389,.083,.61,.087);
      add(cube,dark,x+side*1.11,y+.67,z,.064,.29,.069);
      add(cube,wood,x+side*1.11,y+.83,z,.104,.052,.56);
    }
    add(cube,snow,x,y+1.12,z+.32,2.4,.08,.14);
  }
  for(const [geo,items] of batches){
    const glowing=geo===bulb||geo===windowPane;
    const mesh=new THREE.InstancedMesh(geo,geo===timber ? woodFinish : glowing ? lit : solids,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.receiveShadow=mesh.castShadow=!glowing;
    park.add(mesh);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(halos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(shine,3));
  const map=document.createElement('canvas');map.width=map.height=64;
  const ctx=map.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#fff');g.addColorStop(.24,'#ffffff60');g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  park.add(new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(map),
    size:.52,transparent:true,opacity:.52,vertexColors:true,depthWrite:false,blending:THREE.AdditiveBlending})));
}

