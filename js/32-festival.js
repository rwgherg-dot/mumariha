import * as THREE from 'three';

// Static decorations are batched by shape, including bulbs and the tree ornaments.
export function addFestival(scene, worldPoint, terrainHeight, collisions) {
  const park = new THREE.Group();
  park.name = 'Зимняя рыбалка на Мумарихе';
  scene.add(park);
  const wood=0x87523b, pine=0x104e42, snow=0xf2f9ff, red=0xb12231, gold=0xffbb4e, dark=0x20343e;
  const solids=new THREE.MeshStandardMaterial({roughness:.79,flatShading:true});
  const lit=new THREE.MeshBasicMaterial({toneMapped:false});
  const cube=new THREE.BoxGeometry(), ball=new THREE.SphereGeometry(1,10,7);
  const cone=new THREE.ConeGeometry(1,1,14), rod=new THREE.CylinderGeometry(1,1,1,8);
  const bulb=new THREE.SphereGeometry(1,7,5), windowPane=new THREE.BoxGeometry();
  const batches=new Map(), transform=new THREE.Object3D();
  const halos=[],shine=[];
  function add(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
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
  function sign(title,x,y,z,w,h,angle=0) {
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=192;
    const c=canvas.getContext('2d');
    c.fillStyle='#133e39';c.fillRect(0,0,1024,192);
    c.strokeStyle='#eac280';c.lineWidth=7;c.strokeRect(9,9,1006,174);
    c.fillStyle='#fff4d8';c.font='bold 92px Georgia, serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(title,512,100,946);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,toneMapped:false}));
    face.position.set(x,y,z);face.rotation.y=angle;
    park.add(face);
  }
  // Lit entrance on the spawn side, with a clear lane between striped posts.
  const [gx,gy,gz]=place(538.1,226.25);
  for(const side of [-1,1]){
    const z=gz+side*3.2;
    collisions.add(gx,z,.21,.21,0);
    add(rod,red,gx,gy+1.65,z,.155,4.7,.155);
    for(let i=0;i<7;i++) add(rod,snow,gx,gy+.22+i*.55,z,.16,.23,.16);
    light(gx,gy+4.18,z,0xffd48c,.22);
  }
  add(cube,wood,gx,gy+3.68,gz,.34,.84,6.8);
  add(cube,snow,gx,gy+4.14,gz,.42,.12,6.88);
  for(const side of [-1,1]) sign('ЗИМНЯЯ РЫБАЛКА',gx+.18*side,gy+3.68,gz,6.15,.82,side*Math.PI/2);
  for(let i=-9;i<=9;i++)light(gx,gy+3.17,gz+i*.33,i%2?gold:snow,.075);

  // The helipad and trading bays stay clear. Cables follow the outside edges.
  function row(coords) {
    let last;
    for(const [u,v] of coords) {
      const [x,y,z]=place(u,v,.13,.13);
      add(rod,wood,x,y+1.7,z,.095,3.8,.095);
      add(cone,pine,x,y+3.75,z,.24,.41,.24);
      light(x,y+3.98,z,0xffdf83,.10);
      const top=new THREE.Vector3(x,y+3.53,z);
      if(last) {
        const length=top.distanceTo(last), steps=Math.ceil(length/.56);
        let previous=last;
        for(let i=1;i<=steps;i++) {
          const t=i/steps;
          const p=last.clone().lerp(top,t);
          p.y-=2.35*t*(1-t);
          beam(previous,p,dark,.012);
          light(p.x,p.y-.045,p.z,[0xffd481,0xff6a4d,0xffedcc,0x68dfdc][i%4],.069);
          previous=p;
        }
      }
      last=top;
    }
  }
  row([[518,222.7],[521.8,222.7],[525,222.7],[530,222.7],[534,222.7],[538,222.7]]);
  row([[517.7,229],[517.7,232],[517.7,235.4],[522,235.4],[526,235.4],[530,235.4],[534,235.4],[538,235.4],[538,232.3],[538,229.3]]);

  const [tx,ty,tz]=place(527.5,232.4,1.7,1.7);
  add(rod,wood,tx,ty+.56,tz,.32,1.75,.32);
  for(let j=0;j<6;j++){
    const r=2.28-j*.30, y=ty+1+j*.94;
    add(cone,j%2?pine:0x145845,tx,y+1.11,tz,r,2.52,r);
    add(cone,snow,tx,y+1.39,tz,r*.84,2.11,r*.84);
    const count=Math.floor(15*r);
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count+j, d=r*(.94+.026*Math.cos(5*a));
      const x=tx+d*Math.cos(a),z=tz+d*Math.sin(a);
      light(x,y+.045-.065*Math.cos(5*a),z,i%3===0?0xff7855:0xffdd85,.065);
      if(i%3===0) add(ball,i%2?red:gold,x,y-.14,z,.127,.148,.127);
    }
  }
  for(let i=0;i<5;i++){
    const a=2*Math.PI*i/5;
    beam(new THREE.Vector3(tx,ty+8,tz),new THREE.Vector3(tx+.61*Math.sin(a),ty+8+.61*Math.cos(a),tz),gold,.063);
    light(tx+.51*Math.sin(a),ty+8+.51*Math.cos(a),tz,0xffdf76,.115);
  }
  light(tx,ty+8,tz,0xffdc78,.28);
  const treeGlow=new THREE.PointLight(0xffbf6a,11,8,2);
  treeGlow.position.set(tx,ty+2.35,tz-1.6);park.add(treeGlow);
  for(let i=0;i<10;i++){
    const a=i*2.4,x=tx+1.43*Math.cos(a),z=tz+1.43*Math.sin(a);
    const y=terrainHeight(x,z)+.055,h=.38+(i%3)*.17;
    add(cube,[red,pine,0x365583][i%3],x,y+h/2,z,.61,h,.55);
    add(cube,gold,x,y+h/2,z,.09,h+.01,.56);
    add(cube,gold,x,y+h/2,z,.62,h+.02,.08);
  }
  function cabin(u,title,color) {
    const [x,y,z]=place(u,233.5,2.15,1.32);
    add(cube,wood,x,y+.92,z,4,2.72,2.4);
    add(windowPane,0xffbc62,x,y+1.58,z-1.21,3.45,1.08,.04);
    for(let i=-2;i<=2;i++)add(cube,dark,x+i*.82,y+1.58,z-1.25,.062,1.13,.08);
    add(cube,color,x,y+.95,z-1.36,4.1,.17,.55);
    for(const side of [-1,1]){
      add(cube,color,x,y+2.62,z+.72*side,4.46,.21,1.76,.49*side);
      add(cube,snow,x,y+2.75,z+.72*side,4.51,.13,1.79,.49*side);
    }
    sign(title,x,y+2.37,z-1.61,3.8,.63,Math.PI);
    for(let i=-7;i<=7;i++)light(x+.28*i,y+2,z-1.62,0xffe6a2);
  }
  cabin(521,'ЗИМНИЙ КЛУБ',red);
  cabin(534,'РЫБАЦКИЙ ДОМ',pine);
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
    add(cube,wood,x,y+.84,z+.32,2.38,.5,.1);
    add(cube,snow,x,y+1.12,z+.32,2.4,.08,.14);
  }
  for(const [geo,items] of batches){
    const glowing=geo===bulb||geo===windowPane;
    const mesh=new THREE.InstancedMesh(geo,glowing?lit:solids,items.length);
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
    size:.72,transparent:true,opacity:.66,vertexColors:true,depthWrite:false,blending:THREE.AdditiveBlending})));
  return park;
}
