import * as THREE from 'three';

// One baked sheet keeps Cyrillic kerning and symbols identical on every device.
// The first two cells form a single 8:1 fascia. Other panels are 4:1.
const labels = ['Мумариха', '', 'Приём рыбы', 'Снасти', 'Карты клёва', 'P   Снегоходы', '↑   На лёд', '←   Рынок'];
let enamel;
export function panel(index, width) {
  if (!enamel) {
    const url = new URL('../assets/graphics/market/wayfinding.webp', import.meta.url);
    const map = new THREE.TextureLoader().load(url.href);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    enamel = new THREE.MeshBasicMaterial({map, toneMapped:false});
  }
  const geo = new THREE.PlaneGeometry(width,width/(index===0 ? 8 : 4));
  const uv = geo.attributes.uv;
  for (let i=0;i<uv.count;i++) {
    // Inset the UVs to keep adjacent panels out of the filtered edges.
    const u = (index%2)*1024 + 5 + uv.getX(i)*(index===0 ? 2038 : 1014);
    const v = Math.floor(index/2)*256 + 5 + (1-uv.getY(i))*246;
    uv.setXY(i,u/2048,1-v/1024);
  }
  const face = new THREE.Mesh(geo,enamel);
  face.name = labels[index];
  return face;
}

// Reuse the festival's existing instance batches for all structural parts.
export function addParkingDetails({park,worldPoint,height,collisions,add,cube,rod,ball,windowPane,light}) {
  const cedar=0x875338, grain=0x603721, steel=0x253541, frost=0xeaf2f8;
  const reflector=0xff952f, brass=0xc09557, cream=0xffdf9a;
  const surface=(x,z)=>height(x,z)+.055;
  const marks=[];
  function shade(x,z,w,d,yaw=0) { marks.push({x,z,w,d,yaw}); }
  function frame(x,z,yaw=0,y=surface(x,z)) {
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const at=(u,h,v)=>[x+u*c+v*s,y+h,z-u*s+v*c];
    const box=(color,u,h,v,w,t,d,geo=cube)=>add(geo,color,...at(u,h,v),w,t,d,0,yaw);
    const sign=(id,h,w,offset=0)=>{
      const face=panel(id,w);
      face.position.set(...at(0,h,offset+.062));face.rotation.y=yaw;park.add(face);
      box(steel,0,h,offset,w+.055,w/4+.052,.116);
      box(cedar,0,h+w/8+.047,offset,w+.135,.064,.21);
      box(frost,0,h+w/8+.096,offset,w+.15,.041,.225);
    };
    return {box,sign,at};
  }
  // Square-cut timber columns, inset metal shoes, through-bolts and snow caps.
  function post(x,z,h,yaw=0,w=.19) {
    const {box}=frame(x,z,yaw);
    box(cedar,0,h/2-.14,0,w,h+.28,w);
    box(steel,0,.135,0,w+.047,.45,w+.047);
    box(brass,0,.345,0,w+.058,.035,w+.058);
    box(steel,0,h-.05,0,w+.09,.1,w+.09);
    box(frost,0,h+.029,0,w+.11,.062,w+.11);
    for(const dy of [.11,.26])box(0x869395,0,dy,w/2+.03,.045,.045,.022);
    shade(x,z,w*5,w*4);
  }
  function lantern(x,z,h) {
    const {box}=frame(x,z);
    box(steel,0,h,0,.33,.09,.33);
    box(cream,0,h+.19,0,.205,.32,.205,windowPane);
    for(const i of [-1,1])for(const j of [-1,1])
      box(steel,i*.11,h+.19,j*.11,.027,.33,.027);
    box(steel,0,h+.37,0,.37,.075,.37);
    box(frost,0,h+.43,0,.39,.066,.39);
    light(x,surface(x,z)+h+.19,z,cream,.055);
  }
  // The posts use the same local axes as the three sled bays.
  const [sx,sz]=worldPoint(537.45,224.2);
  const a=-Math.atan2(3/1.38,6/1.40),c=Math.cos(a),s=Math.sin(a);
  const bay=(right,forward)=>[sx+right*c-forward*s,sz-right*s-forward*c];
  for (const side of [-1,1]) {
    const [x,z]=bay(side*4.25,7.36);
    const yaw=a-side*.27;
    const {sign,at,box}=frame(x,z,yaw);
    const h=side<0 ? 2.35 : 1.99;
    for(const i of [-1,1]){
      const [px,,pz]=at(i*.73,0,-.165);
      post(px,pz,h,yaw,.145);
      box(reflector,i*.73,.75,-.165,.15,.13,.15);
    }
    collisions.add(x,z,.92,.23,yaw);
    if(side<0){sign(6,1.97,1.91);sign(7,1.31,1.91);}
    else sign(5,1.61,1.91);
    shade(x,z,2.85,1.18,yaw);
    // Outer plough banks follow the verge and stay outside all three sled lanes.
    for(let i=0;i<18;i++){
      const ahead=7.65+i*.72, offset=side*(4.52-.046*i)-.047*i;
      const [px,pz]=bay(offset+.21*Math.sin(i*2.7),ahead);
      const h=.29+.13*Math.cos(i*.83+side)+.095*Math.sin(i*3.29);
      add(ball,i%3===0?0xd4e1ed:0xe4edf4,px,surface(px,pz)-.095,pz,.74,h+.18,1.14,0,a);
      add(ball,frost,px+.23*side,surface(px,pz)+h*.27,pz+.06,.57,h*.77,.8,0,a);
    }
    for(let i=0;i<7;i++){
      const [px,,pz]=at(i*.37-1.11,0,-.38-.12*Math.sin(i));
      add(ball,frost,px,surface(px,pz)-.055,pz,.52,.24+.11*Math.cos(i*2),.53);
    }
  }
  // Compressed snow and paired ski channels, following the terrain.
  for(const slot of [-1,0,1]){
    const [x,z]=bay(slot*2.15,2.38);
    marks.push({x,z,w:1.75,d:4.7,yaw:a,track:true});
  }
  for(const side of [-1,1]){
    for(const distance of [11,16,21]){
      const [x,z]=bay(side*(3.68-.038*(distance-11))-.08*(distance-11),distance);
      const y=surface(x,z);
      collisions.add(x,z,.055,.055,0);
      add(rod,steel,x,y+.48,z,.044,1.28,.044);
      add(rod,reflector,x,y+1,z,.05,.22,.05);
      add(rod,cream,x,y+1.09,z,.051,.056,.051);
      add(ball,frost,x,y-.06,z,.38,.27,.39);
    }
  }

  // Portal parallel to the edge of the square. Leave the existing opening clear.
  const [gx,gz]=worldPoint(538.1,226.25),gy=surface(gx,gz);
  for(const side of [-1,1]){
    const z=gz+side*3.2;
    collisions.add(gx,z,.21,.21,0);
    post(gx,z,4.24,0,.34);
    const {box}=frame(gx,z);
    for(const h of [1.01,2.47,3.02])box(steel,0,h,0,.36,.105,.36);
    const top=gy+3.68;
    // Small drifts around the steel shoes, kept off the walking line.
    for(const dir of [-1,1]){
      add(ball,frost,gx+dir*.14,surface(gx,z)-.06,z+side*.22,.38,.19,.33);
    }
    add(cube,cedar,gx,top-.87,z-side*.49,.235,1.58,.22,-side*.78);
    for(const face of [-1,1]){
      for(const h of [2.47,3.02,3.68])
        add(ball,brass,gx+.184*face,gy+h,z,.032,.046,.046);
      box(steel,face*.265,2.46,0,.2,.11,.29);
      box(cream,face*.28,2.69,0,.15,.33,.2,windowPane);
      box(steel,face*.27,2.9,0,.25,.1,.31);
      light(gx+.35*face,surface(gx,z)+2.69,z,cream,.042);
    }
    const sign=panel(0,6.01);sign.position.set(gx+.192*side,top,gz);
    sign.rotation.y=side*Math.PI/2;park.add(sign);
  }
  add(cube,grain,gx,gy+3.68,gz,.37,.95,6.33);
  for(const h of [3.25,4.12])add(cube,cedar,gx,gy+h,gz,.47,.105,6.98);
  add(cube,frost,gx,gy+4.22,gz,.49,.11,7.04);
  for(let i=-6;i<=6;i++)light(gx,gy+3.13,gz+i*.45,cream,.049);

  // Timber snow fences only along the closed sides, leaving both roads open.
  function fence(u,v,count,yaw,spacing) {
    const [x,z]=worldPoint(u,v);
    const {at}=frame(x,z,yaw);
    for(let i=0;i<=count;i++) {
      const [px,,pz]=at(i*spacing,0,0);
      post(px,pz,.93,yaw,.15);
      if(i===0||i===count)lantern(px,pz,.94);
      if(!i)continue;
      const [lx,,lz]=at((i-1)*spacing,0,0);
      const A=surface(lx,lz),B=surface(px,pz);
      for(const h of [.31,.71,.784]){
        const mid=(h===.784);
        add(cube,mid?frost:cedar,(px+lx)/2,(A+B)/2+h,(pz+lz)/2,
          Math.hypot(spacing,B-A),mid?.045:.115,mid?.125:.095,0,yaw,Math.atan2(B-A,spacing));
      }
      collisions.add((lx+px)/2,(lz+pz)/2,spacing/2+.075,.1,yaw);
      for(let j=0;j<4;j++){
        const [bx,,bz]=at((i-j/4)*spacing,0,-.35+Math.sin(j+i)*.15);
        add(ball,frost,bx,surface(bx,bz)-.09,bz,.88,.36+.17*Math.sin(i*9+j),.82);
      }
    }
  }
  fence(519,235.15,6,0,2.65);
  fence(529.8,235.15,6,0,2.63);
  fence(517.95,234.55,4,Math.PI/2,2.5);
  fence(519.8,223.18,7,0,2.8);
  // Keep the backs of the shops grounded. A short approach deck follows each sill.
  for(const u of [524.8,527.5,530.2]){
    const [x,z]=worldPoint(u,226);
    const {box}=frame(x,z,0,height(x,z)+.105);
    box(steel,0,2.32,1.418,2.83,.746,.127);
    for(const h of [1.956,2.685])box(cedar,0,h,1.43,2.94,.07,.192);
    box(frost,0,2.75,1.43,2.98,.075,.216);
    for(const i of [-1,1]) {
      box(grain,i*1.12,2.22,1.29,.1,.86,.27);
      box(steel,i*1.12,2.12,1.13,.14,.12,.38);
      for(let j=0;j<4;j++){
        const px=x+i*(1.59+.14*Math.sin(j)),pz=z+.65-j*.57;
        add(ball,frost,px,surface(px,pz)-.1,pz,.51,.28+.075*Math.cos(j+u),.51);
      }
    }
    shade(x,z,5.75,4.15);
    shade(x,z+1.67,3.9,1.82);
    for(let j=0;j<7;j++){
      const pz=z+1.11+.17*j;
      const left=surface(x-1.315,pz),right=surface(x+1.315,pz);
      const py=(left+right)*.5+.027;
      add(cube,[0x866043,0x775138,0x906949][j%3],x,py,pz,2.63,.084,.161,0,0,Math.atan2(right-left,2.63));
      for(const side of [-1,1])add(rod,steel,x+side*1.14,py+.043+side*(right-left)*.433,pz,.015,.006,.015);
    }
  }
  // Underside shading keeps the benches and tree grounded with shadows disabled.
  for(const u of [523.9,531.2])shade(...worldPoint(u,231),3.7,1.74);
  shade(...worldPoint(527.5,232.4),6.2,5.6);
  shade(...worldPoint(535.9,228.5),1.85,1.85);
  shade(...worldPoint(519.5,230.9),1.85,1.85);
  addSnowMarks(park,marks,surface);
  return [gx,gy,gz];
}

// All contact shading and track impressions share one alpha texture and draw call.
function addSnowMarks(park,marks,surface){
  const sheet=document.createElement('canvas');sheet.width=512;sheet.height=512;
  const ctx=sheet.getContext('2d');
  ctx.save();ctx.translate(128,256);ctx.scale(1,2);
  const radial=ctx.createRadialGradient(0,0,0,0,0,126);
  radial.addColorStop(0,'#14213199');radial.addColorStop(.63,'#22364e69');radial.addColorStop(1,'#21355000');
  ctx.fillStyle=radial;ctx.fillRect(-128,-128,256,256);ctx.restore();
  for(let y=10;y<505;y+=10){
    const t=Math.sin(y*.017)*2;
    for(const side of [-1,1]){
      const x=384+side*73+t;
      ctx.fillStyle='#46566652';ctx.fillRect(x-7,y,12,10);
      ctx.fillStyle='#ffffff86';ctx.fillRect(x-9,y,3,10);
      ctx.fillStyle='#33415845';ctx.fillRect(x,y,2,10);
    }
    ctx.fillStyle='#48576638';ctx.fillRect(356+t,y,56,4);
    ctx.fillStyle='#39485838';ctx.fillRect(369+t,y+4,30,3);
  }
  ctx.globalCompositeOperation='destination-in';
  const fade=ctx.createLinearGradient(0,0,0,512);
  for(const [t,col] of [[0,'transparent'],[.18,'black'],[.83,'black'],[1,'transparent']])fade.addColorStop(t,col);
  ctx.fillStyle=fade;ctx.fillRect(0,0,512,512);
  const pos=[],uv=[],indices=[];
  for(const {x,z,w,d,yaw,track} of marks){
    const cols=Math.ceil(w*2),rows=Math.ceil(d*2),c=Math.cos(yaw),s=Math.sin(yaw);
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,dx=(u-.5)*w,dz=(v-.5)*d;
      const px=x+c*dx+s*dz,pz=z-s*dx+c*dz,k=pos.length/3;
      pos.push(px,surface(px,pz)+.012,pz);uv.push((track ? .505 : .005)+.49*u,v);
      if(j<rows&&i<cols)indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);
    }
  }
  const g=new THREE.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const map=new THREE.CanvasTexture(sheet);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  mesh.name='Следы на стоянке';park.add(mesh);
}
