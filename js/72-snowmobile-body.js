import * as T from 'three';

// Local axes in metres. +Z is the nose, +Y is up. Group the small fittings
// into the chassis batches, so detailing a cowl does not add draw calls.
const graphite=0x262b30, rubber=0x111418, ink=0x090c11, rim=0x535c66;
const steel=0x929ca3, alloy=0xc8cfd2, ivory=0xf4ebd4;
const PI=Math.PI;

// A strip with explicit outward winding, also used for flush body graphics.
function strip(left,right,flip=false){
  const vertices=[],indices=[];
  for(let i=0;i<left.length;i++){
    vertices.push(...left[i],...right[i]);
    if(i===0)continue;
    const a=i*2-2;
    if(flip)indices.push(a,a+2,a+1,a+1,a+2,a+3);
    else indices.push(a,a+1,a+2,a+1,a+3,a+2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

function screen({B,tube,lite},{w,h,y,z,rake,bow,cut,taper,frame=true}){
  const rows=lite?4:7,cols=lite?10:18,points=[],indices=[];
  const point=(u,v)=>[
    u*w*(1-taper*v),
    y+h*v-cut*Math.pow(Math.abs(u),5)*v,
    z-rake*v-bow*u*u-.025*v*v,
  ];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    points.push(...point(2*j/cols-1,i/rows));
    if(i*j===0)continue;
    const a=(i-1)*(cols+1)+j-1,b=a+cols+1;
    indices.push(a,a+1,b,b,a+1,b+1);
  }
  const edge=v=>Array.from({length:11},(_,i)=>point(i/5-1,v));
  tube(edge(0),.016,rubber,B,12);
  tube(edge(1),frame?.009:.004,frame?graphite:steel,B,12);
  for(let s of [-1,1]){
    B.add(new T.SphereGeometry(frame?.012:.006,8,5),graphite,point(s,1));
    tube([point(s,0),point(s,.5),point(s,1)],frame?.011:.005,graphite,B,5);
    if(frame)B.between(point(s,0),point(s,.38),.013,steel,8);
    for(let u of [.56,.92]){
      const [x,yy,zz]=point(s*u,0);
      B.cyl(.009,.009,.012,6,alloy,[x,yy+.004,zz+.015],[PI/2,0,0]);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

// Embossed rubber mud flap, transverse bumper, reflectors, captive tow pin.
function stern({B,Q,R,T:tail,beam,tube,lite},wide=false){
  const w=wide?.446:.246;
  Q.geo(beam(w*1.92,.315,.021,.036).rotateX(.15).translate(0,.373,-1.342),rubber);
  const n=wide?13:7;
  for(let i=0;i<n;i++){
    const x=(i/(n-1)-.5)*w*1.68;
    B.box(.013,.204,.009,graphite,[x,.38,-1.356],[.15,0,0]);
    if(i%2===0&&!lite)B.cyl(.009,.009,.01,6,steel,[x,.509,-1.376],[PI/2,0,0]);
  }
  const rail=wide?.63:.615;
  tube([[-w,rail,-1.21],[-w,rail,-1.41],[-w*.76,rail,-1.48],[0,rail,-1.48],
    [w*.76,rail,-1.48],[w,rail,-1.41],[w,rail,-1.21]],.023,wide?steel:graphite,B,16);
  B.box(.097,.24,.052,graphite,[0,.485,-1.465]);
  for(let y of [.337,.397])B.box(.098,.019,.14,steel,[0,y,-1.482]);
  B.cyl(.016,.016,.135,8,alloy,[0,.372,-1.518]);
  B.cyl(.023,.023,.017,8,graphite,[0,.446,-1.518]);
  const ly=wide?.722:.719;
  B.geo(beam(.344,.102,.063,.021).translate(0,ly,-1.405),ink);
  tail.geo(beam(.307,.069,.02,.015).translate(0,ly,-1.444),0xffffff);
  for(let s of [-1,1]){
    R.geo(beam(.071,.034,.012,.01).translate(s*(w-.043),.557,-1.411),0xffffff);
    B.box(.082,.044,.028,rubber,[s*(w-.043),.557,-1.39]);
    if(!lite)for(let k=0;k<5;k++)B.box(.004,.064,.008,0x811b12,[s*(.06+k*.019),ly,-1.454]);
  }
}

function cruiserSeat({Q,B,beam,loft,tube,lite},touring){
  // Lower saddle under the driver, with a distinct raised passenger cushion.
  const w=touring?.246:.222,back=touring?-1.21:-1.09;
  Q.geo(loft([[back,w*.78,.791,.944],[back+.063,w,.772,1.007],
    [-.831,w,.759,1.015],[-.71,w*.9,.768,.976],[-.58,.196,.772,.959],
    [-.30,.166,.758,.971],[-.126,.142,.762,1.025],[-.04,.095,.792,.94]],.44,20,2),0x191c22);
  for(const s of [-1,1]){
    tube([[s*w*.82,.907,back],[s*w,.914,back+.082],[s*w,.914,-.859],
      [s*.199,.878,-.61],[s*.158,.886,-.314],[s*.124,.932,-.121]],.006,0x74777b,Q,12);
    if(!lite)for(let i=0;i<4;i++){
      const z=-.856-i*.073;
      Q.between([s*(w-.05),1.002,z],[0,1.013,z-.018],.0035,0x393c40,5);
    }
  }
  if(touring){
    for(const s of [-1,1]){
      B.between([s*.159,.80,-1.171],[s*.159,1.206,-1.282],.018,steel,8);
      tube([[s*.247,.803,-.76],[s*.306,.924,-.80],[s*.306,.952,-1.12],[s*.244,.827,-1.25]],.016,graphite,B,10);
      B.between([s*.306,.94,-.86],[s*.306,.952,-1.07],.023,rubber,8);
    }
    Q.geo(beam(.421,.224,.086,.054).rotateX(-.215).translate(0,1.153,-1.258),0x181a1f);
    Q.geo(beam(.368,.164,.035,.03).rotateX(-.215).translate(0,1.15,-1.212),0x272a2d);
    B.geo(beam(.328,.132,.017,.024).rotateX(-.215).translate(0,1.152,-1.305),graphite);
  }
}


// A utility machine with a stamped tub, one leaf-sprung ski, and a wide
// tunnel covering two independent track belts.
export function utilityBody(kit){
  const {B,P,Q,L,beam,loft,tube,primary,lite}=kit;
  const metal=0x737e80,chin=0x333a3d;
  B.geo(loft([[-1.396,.394,.541,.774],[-1.29,.462,.526,.79],[-.4,.45,.495,.802],
    [.43,.419,.455,.699],[.74,.399,.381,.689],[1.17,.37,.387,.65],[1.26,.323,.474,.623]],.24,20,2),chin);
  B.geo(loft([[-1.396,.391,.708,.792],[-1.325,.447,.707,.803],[-.168,.444,.704,.819],[.073,.394,.68,.832]],.3,16,2),graphite);
  // The olive top overlaps a continuous cream-coloured lower skirt.
  P.geo(loft([[-.182,.325,.613,.959],[-.121,.412,.586,1.039],[.093,.447,.593,1.086],
    [.471,.448,.609,1.074],[.847,.438,.6,.986],[1.137,.411,.58,.884],
    [1.26,.358,.563,.795],[1.3,.299,.594,.716]],.38,24,3),primary);
  P.geo(loft([[-.167,.344,.555,.727],[-.101,.428,.544,.742],[.184,.46,.512,.735],
    [.724,.453,.484,.715],[1.146,.421,.481,.696],[1.295,.35,.504,.679],[1.32,.291,.555,.662]],.31,20,2),ivory);
  for(const s of [-1,1]){
    // Straight longitudinal stiffeners along the long twin-track tunnel.
    B.box(.022,.082,1.67,chin,[s*.439,.508,-.46]);
    P.box(.024,.022,1.66,ivory,[s*.451,.522,-.46]);
    if(!lite)for(let k=0;k<8;k++)
      B.cyl(.009,.009,.009,6,metal,[s*.464,.49,-1.216+k*.209],[0,0,PI/2]);
    // Rear deck ribs and steel step with rubber inserts.
    B.box(.03,.062,1.18,rubber,[s*.456,.567,-.744]);
    B.box(.166,.033,1.07,metal,[s*.487,.58,-.593]);
    for(let i=0;i<(lite?6:13);i++){
      const z=-1.06+.93*i/(lite?5:12);
      B.box(.103,.011,.031,rubber,[s*.504,.601,z]);
    }
    tube([[s*.45,.587,-1.265],[s*.557,.597,-1.13],[s*.567,.595,-.134],[s*.489,.652,.042]],.016,steel,B,10);
    tube([[s*.405,.735,-1.373],[s*.41,.855,-1.371],[s*.404,.873,-.514],[s*.385,.785,-.44]],.014,metal,B,10);
    for(let i=0;i<4;i++)B.between([s*.41,.768,-1.29+i*.21],[s*.41,.869,-1.29+i*.21],.01,metal);
    for(const [z,h] of [[-.75,.64],[-1.24,.641]]){
      B.box(.016,.05,.115,rubber,[s*.468,h,z]);
      B.box(.019,.032,.094,0xcd5028,[s*.472,h,z]);
    }
    B.box(.022,.108,.054,graphite,[s*.453,.711,.119]);
    B.box(.025,.057,.035,steel,[s*.457,.725,.119]);
    // Recessed intake panel, louvres and latch.
    B.geo(beam(.32,.146,.022,.018).rotateY(s*PI/2).translate(s*.44,.846,.48),ink);
    for(let k=0;k<7;k++){
      const z=.362+k*.04;
      B.box(.018,.121,.017,rim,[s*.456,.846,z],[-.23,0,0]);
      if(!lite)B.box(.019,.115,.006,metal,[s*.457,.846,z+.005],[-.23,0,0]);
    }
    tube([[s*.415,.74,-.11],[s*.453,.728,.142],[s*.454,.712,.666],
      [s*.428,.699,1.06],[s*.381,.686,1.228],[s*.291,.669,1.313]],.011,rubber,B,14);
    tube([[s*.461,.659,.043],[s*.462,.647,.457],[s*.454,.636,.741],[s*.426,.614,1.137],
      [s*.355,.602,1.276]],.012,0xb14a2c,P,10);
    // Amber side markers and polished bail around the cowling.
    B.box(.026,.051,.119,rubber,[s*.438,.792,.914],[0,s*.093,0]);
    P.box(.029,.039,.104,0xf2992e,[s*.442,.792,.914],[0,s*.093,0]);
    B.between([s*.27,.415,.85],[s*.432,.48,1.203],.023,graphite);
    B.between([s*.33,.448,.46],[s*.49,.486,.64],.023,graphite);
    // Paired ribs on the hood, following its fall towards the headlight.
    tube([[s*.281,1.064,.262],[s*.284,1.042,.524],[s*.274,.973,.771],
      [s*.234,.911,1.028],[s*.172,.842,1.166]],.012,primary,P,12);
    B.cyl(.037,.045,.028,12,graphite,[s*.29,1.056,.405],[-.08,0,0]);
  }
  tube([[-.486,.485,.45],[-.487,.486,.99],[-.444,.489,1.264],[-.273,.493,1.384],[0,.495,1.404],
    [.273,.493,1.384],[.444,.489,1.264],[.487,.486,.99],[.486,.485,.45]],.028,metal,B,24);
  B.box(.529,.134,.035,ink,[0,.595,1.316]);
  for(let k=0;k<4;k++)B.box(.528,.009,.016,steel,[0,.544+k*.032,1.338]);
  for(const x of [-.22,-.092,.092,.22])B.box(.013,.119,.012,rim,[x,.595,1.349]);
  // One large sealed-beam lamp in a pressed can, with a chromed bezel.
  P.geo(loft([[.645,.105,.932,1.022],[.806,.152,.866,1.068],
    [1.106,.154,.781,1.062],[1.226,.141,.775,1.041],[1.281,.136,.769,1.028]],.79,20,2),primary);
  for(const [r,d,z,c] of [[.137,.084,1.278,rubber],[.125,.032,1.333,alloy],[.113,.027,1.344,graphite]]){
    B.cyl(r,r,d,lite?16:28,c,[0,.9,z],[PI/2,0,0]);
  }
  L.add(new T.SphereGeometry(1,lite?14:24,10,0,2*PI,0,PI/2),0xffffff,[0,.9,1.355],[PI/2,0,0],[.105,.023,.105]);
  if(!lite)for(const x of [-.08,-.05,.05,.08]){
    const d=Math.sqrt(.105**2-x*x);
    B.between([x,.9-d,1.358],[x,.9+d,1.358],.002,alloy,4);
  }
  cruiserSeat(kit,true);
  // Long, low seat box below the cushion and behind the hood.
  B.geo(loft([[-1.24,.249,.755,.84],[-1.16,.268,.734,.868],[-.42,.235,.73,.856],[-.14,.206,.725,.833]],.16,16,2),graphite);
  stern(kit,true);
  B.between([-.41,.857,-1.368],[.41,.857,-1.368],.015,steel,8);
  // Vented side of the wrapped lamp fairing, heavy rubber windscreen seal.
  // Raised gasket continues over the full shoulder of the cowl.
  tube([[-.43,1.018,.239],[-.321,1.058,.359],[0,1.079,.496],[.321,1.058,.359],[.43,1.018,.239]],.019,rubber,B,16);
  for(let s of [-1,1]){
    tube([[s*.382,1.027,.249],[s*.47,1.091,.254],[s*.54,1.287,.246]],.009,graphite,B,7);
    B.geo(beam(.159,.102,.048,.037).rotateY(-s*.32).translate(s*.543,1.308,.253),rubber);
    P.geo(beam(.14,.084,.008,.029).rotateY(-s*.32).translate(s*.551,1.308,.226),0x9daeb6);
  }
  const glass=screen(kit,{w:.435,h:.557,y:1.056,z:.503,rake:.171,bow:.264,cut:.124,taper:.121});
  return {glass,yl:.9,zl:1.343};
}

export function utilityRunner(kit,K){
  const {loft,tube,primary}=kit;
  K.geo(loft([[-.365,.085,.025,.084],[-.309,.133,.018,.089],
    [.204,.142,.016,.081],[.535,.14,.032,.098],[.766,.119,.135,.185],
    [.895,.091,.259,.301],[.934,.055,.314,.354]],.36,16,3),graphite);
  for(const x of [-.085,.085]){
    K.box(.015,.024,.749,steel,[x,.017,.08]);
    K.between([x,.092,-.182],[x,.092,.268],.009,rim,6);
  }
  tube([[0,.078,.354],[0,.218,.45],[0,.335,.687],[0,.374,.866],[0,.338,.922]],.021,primary,K,14);
  K.between([0,.084,-.224],[0,.134,-.225],.022,steel);
  K.between([0,.081,.309],[0,.136,.313],.022,steel);
  for(let i=0;i<4;i++){
    const y=.128+i*.013;
    const a=.27-i*.035;
    const edge=Array.from({length:9},(_,j)=>[0,y+.068*(1-((j-4)/4)**2),.04+a*(j-4)/4]);
    for(let j=0;j<8;j++){
      const [x0,y0,z0]=edge[j],[x1,y1,z1]=edge[j+1];
      K.box(.074,.012,Math.hypot(y1-y0,z1-z0)+.002,i%2?rim:steel,
        [0,(y0+y1)*.5,(z0+z1)*.5],[-Math.atan2(y1-y0,z1-z0),0,0]);
    }
  }
  K.box(.163,.075,.132,graphite,[0,.24,.024]);
  K.cyl(.043,.043,.269,14,steel,[0,.37,0]);
  K.cyl(.072,.068,.102,12,graphite,[0,.369,0]);
  for(const x of [-.056,.056]){
    K.cyl(.011,.011,.095,6,alloy,[x,.241,.031]);
    K.cyl(.018,.018,.014,6,steel,[x,.293,.031]);
  }
}

// Bake the LCD once. Switching digits and bar levels only touches one tiny
// UV buffer; there is no canvas readback/upload during acceleration.
function speedDisplay(ctx,geo){
  const {width,height}=ctx.canvas;
  ctx.fillStyle='#0d1b23';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='#ffc35a';ctx.font='bold 31px sans-serif';
  for(let i=0;i<3;i++)ctx.fillText('NDR'[i],27+i*49,34);
  ctx.fillStyle='#d3f1ff';ctx.font='bold 85px sans-serif';
  for(let i=0;i<10;i++)ctx.fillText(String(i),281+i%5*50,61+Math.floor(i/5)*96,49);
  ctx.fillStyle='#8fbecc';ctx.font='bold 21px sans-serif';ctx.fillText('км/ч',331,223);
  for(let level=0;level<=9;level++)for(let i=0;i<9;i++){
    ctx.fillStyle=i<level?'#b4e2fa':'#405663';
    ctx.fillRect(level*22+2,231-i*10,18,6);
  }
  // Split the original 256x128 dial into adjacent, non-overlapping quads.
  const points=[],indices=[];
  function region(x,y,w,h){
    const n=points.length/3;
    const l=(x/256-.5)*.263,r=((x+w)/256-.5)*.263;
    const t=(.5-y/128)*.125,b=(.5-(y+h)/128)*.125;
    points.push(l,t,0,l,b,0,r,b,0,r,t,0);
    indices.push(n,n+1,n+2,n,n+2,n+3);
    return (u,v)=>{
      const uv=geo.attributes.uv;
      const x0=u/width,x1=(u+w)/width,y0=1-v/height,y1=1-(v+h)/height;
      uv.setXY(n,x0,y0);uv.setXY(n+1,x0,y1);
      uv.setXY(n+2,x1,y1);uv.setXY(n+3,x1,y0);
    };
  }
  const gear=region(0,0,49,128),units=region(49,96,150,32);
  // Half-glyph strips centre both odd and even numbers of digits.
  const strips=Array.from({length:6},(_,i)=>region(49+i*25,0,25,96));
  const left=region(199,0,22,128),bars=region(221,0,22,128),right=region(243,0,13,128);
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(points.length/3*2),2).setUsage(T.DynamicDrawUsage));
  geo.setIndex(indices);geo.computeVertexNormals();
  units(256,212);left(158,0);right(158,0);
  let last=-1;
  return speed=>{
    const kmh=Math.round(Math.abs(speed)*3.6),key=kmh+(speed<-.15?1000:0);
    if(last===key)return;
    last=key;
    const digits=String(kmh);
    for(let i=0;i<6;i++){
      const half=i-(3-digits.length);
      if(half<0||half>=digits.length*2){strips[i](158,0);continue;}
      const digit=Number(digits[half>>1]);
      strips[i](256+digit%5*50+(half%2)*25,Math.floor(digit/5)*96);
    }
    gear(speed<-.15?98:kmh?49:0,0);
    bars(Math.min(9,Math.ceil(kmh/16))*22,128);
    geo.attributes.uv.needsUpdate=true;
  };
}

// Actual speed comes from the simulated drivetrain. Static scale markings
// share one small texture, the pointer can move without uploading a canvas.
export function instruments(kit,chassis,single,enabled){
  const {B,beam}=kit;
  const angle=.61;
  const face=new T.Vector3(0,1.258,.219);
  const casing=(geometry,color,depth)=>{
    B.geo(geometry.translate(0,0,depth).rotateX(angle).translate(...face.toArray()),color);
  };
  B.geo(beam(.206,.159,.137,.03).translate(0,1.092,.289),graphite);
  if(single){
    for(const [r,d,z,c] of [[.107,.12,.079,graphite],[.109,.024,.014,steel],[.1,.017,.008,ink]]){
      casing(new T.CylinderGeometry(r,r,d,28).rotateX(PI/2),c,z);
    }
  }else{
    casing(beam(.32,.183,.095,.038),rubber,.056);
    casing(beam(.302,.159,.023,.026),rim,.017);
    casing(beam(.289,.142,.014,.021),ink,.009);
  }
  if(!enabled||typeof document==='undefined')return {update(){}};
  const canvas=document.createElement('canvas');
  canvas.width=single?256:512;canvas.height=256;
  const ctx=canvas.getContext('2d');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const geo=single?new T.CircleGeometry(.095,32):new T.BufferGeometry();
  const panel=new T.Mesh(geo,new T.MeshBasicMaterial({map}));
  panel.rotation.set(angle,PI,0);panel.position.copy(face);panel.translateZ(.004);panel.name='speedometer';
  chassis.add(panel);
  ctx.textAlign='center';ctx.textBaseline='middle';
  let update;
  const needleAngle=speed=>PI*(.72-speed*1.44/60);
  if(single){
    ctx.fillStyle='#12171b';ctx.fillRect(0,0,256,256);
    ctx.translate(128,128);
    ctx.strokeStyle='#d6dbd9';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(0,0,118,0,2*PI);ctx.stroke();
    ctx.font='bold 20px sans-serif';
    for(let i=0;i<=30;i++){
      const a=needleAngle(i*2),x=-Math.sin(a),y=-Math.cos(a);
      ctx.strokeStyle=i>24?'#f27035':'#f9f3e1';
      ctx.lineWidth=i%5===0?5:2;
      const r=i%5===0?90:103;
      ctx.beginPath();ctx.moveTo(x*r,y*r);ctx.lineTo(x*112,y*112);ctx.stroke();
      if(i%5===0){ctx.fillStyle='#f9f3e1';ctx.fillText(String(i*2),x*71,y*71);}
    }
    ctx.fillStyle='#d0d8cb';ctx.font='bold 18px sans-serif';ctx.fillText('км/ч',0,53);
    const pointer=new T.Mesh(new T.PlaneGeometry(.0058,.098).translate(0,.032,.002),new T.MeshBasicMaterial({color:0xfa501d}));
    panel.add(pointer);
    const hub=new T.Mesh(new T.CircleGeometry(.012,12),new T.MeshBasicMaterial({color:0xb5b7b7}));
    hub.position.z=.003;panel.add(hub);
    update=speed=>{pointer.rotation.z=needleAngle(Math.min(60,Math.abs(speed)*3.6));};
  }else{
    map.generateMipmaps=false;map.minFilter=T.LinearFilter;
    update=speedDisplay(ctx,geo);
  }
  update(0);
  return {map,update};
}

// Open running boards and a rising tunnel over the long-track suspension.
function tunnel(kit,style){
  const {B,P,Q,primary,secondary,beam,tube,loft,lite}=kit;
  const tour=style==='tour',sport=style==='sport',pro=style==='pro';
  const metal=sport?0x6a7379:graphite;
  B.geo(loft([[-1.49,.209,.634,.733],[-1.36,.265,.584,.754],[-.862,.268,.51,.77],
    [-.418,.264,.44,.796],[.16,.253,.347,.829],[.54,.228,.39,.749]],.19,16,2),metal);
  for(const s of [-1,1]){
    const x=s*.271;
    // Raised edge on the tunnel running from the saddle to the tail.
    tube([[x,.712,-1.45],[x,.774,-1.28],[x,.791,-.78],[s*.30,.77,-.44]],.013,steel,B,10);
    P.geo(strip([[x,.664,-1.376],[x,.562,-.837],[x,.513,-.311]],
      [[x,.714,-1.376],[x,.657,-.837],[x,.524,-.311]],s<0),primary);
    tube([[x,.713,-1.43],[x,.748,-.92],[x,.75,-.581],[x,.735,-.333]],.012,ink,B,10);
    tube([[s*.259,.497,-.972],[s*.39,.471,-.793],[s*.49,.406,-.478],
      [s*.507,.363,.049],[s*.446,.409,.225]],.021,sport?primary:rim,B,12);
    B.between([s*.273,.5,-.871],[s*.265,.368,.132],.016,rim);
    for(let i=0;i<9;i++){
      const f=i/8,x1=.336+.161*Math.min(1,1.65*f);
      const y=.47-f*.103,z=-.808+f*.9;
      B.box(x1-.217,.023,.038,rim,[s*(x1+.217)/2,y,z],[.1,.12*s,0]);
      if(!lite)for(let j=0;j<3;j++)B.box(.018,.013,.019,steel,[s*(x1-j*.032),y+.017,z]);
    }
    tube([[s*.265,.56,-.875],[s*.374,.486,-.749],[s*.494,.413,-.433]],.014,metal,B,6);
    tube([[s*.251,.415,.018],[s*.366,.506,.112],[s*.492,.419,.148]],.018,rubber,B,7);
    if(!sport)B.between([x,.74,-1.314],[x,.781,-.99],.015,rim);
  }
  if(tour){
    cruiserSeat(kit,true);
    for(const s of [-1,1]){
      Q.geo(beam(.434,.258,.196,.042).rotateY(PI/2).translate(s*.354,.724,-.99),0x303339);
      B.geo(beam(.457,.067,.214,.019).rotateY(PI/2).translate(s*.354,.855,-.99),ink);
      for(const z of [-1.12,-.87]){
        B.box(.211,.275,.035,rubber,[s*.356,.736,z]);
        B.box(.016,.05,.044,steel,[s*.462,.79,z]);
        B.box(.018,.031,.026,ink,[s*.463,.787,z]);
      }
      P.box(.016,.029,.154,primary,[s*.455,.714,-.995]);
    }
  }else{
    // Distinct upholstery, a moulded tank, and a tapered saddle.
    const back=sport?-.795:-.844;
    B.geo(loft([[back,.145,.735,.833],[-.646,.186,.67,.90],[-.391,.232,.64,.942],
      [-.128,.235,.636,1.032],[.103,.209,.716,1.077]],.46,16,2),secondary);
    Q.geo(loft([[back-.02,.124,.929,.984],[back+.045,.182,.84,1.038],
      [-.557,.193,.82,.997],[-.322,.166,.827,.967],[-.15,.103,.86,.936]],.49,20,3),0x1c1f24);
    for(const s of [-1,1]){
      tube([[s*.148,.951,back-.003],[s*.181,.931,back+.087],[s*.192,.898,-.543],
        [s*.165,.873,-.318]],.005,sport?primary:0x969996,Q,9);
      tube([[s*.23,.76,-.205],[s*.232,.856,-.16],[s*.205,.961,.008]],.009,ink,B,7);
      for(let k=0;k<4;k++)B.box(.009,.084,.019,ink,[s*.266,.629,-.477+k*.062],[-.65,0,0]);
      tube([[s*.196,.764,-1.428],[s*.232,.805,-1.377],[s*.236,.817,-.897],[s*.186,.779,-.847]],.014,graphite,B,10);
    }
    for(let i=0;i<5;i++)B.box(.414,.024,.043,rubber,[0,.773,-1.378+i*.107]);
    if(pro){
      // Impact-resistant hard case with a separate gasket, hinge and clasps.
      B.geo(beam(.559,.223,.418,.035).translate(0,.899,-1.104),0x32383f);
      B.geo(beam(.577,.024,.436,.008).translate(0,.973,-1.104),ink);
      B.geo(beam(.571,.061,.437,.02).translate(0,1.014,-1.104),graphite);
      for(const s of [-1,1]){
        for(const z of [-1.25,-.964])B.box(.036,.212,.041,rubber,[s*.268,.914,z]);
        B.box(.024,.063,.105,rubber,[s*.28,.972,-1.109]);
        B.box(.028,.025,.064,steel,[s*.283,.979,-1.109]);
        B.box(.084,.026,.014,0xae2917,[s*.174,.905,-1.318]);
      }
      for(let i=-2;i<=2;i++)B.box(.023,.017,.338,rim,[i*.093,1.048,-1.11]);
    }
  }
  stern(kit);
}

// Each row describes a pair of folded panels from the keel up to the ridge.
// Keep hard creases between adjacent sheets and continuous shading along them.
function fairing(kit,style){
  const {B,P,L,tube,loft,primary,secondary,accent,beam,lite}=kit;
  const touring=style==='tour',sport=style==='sport',pro=style==='pro';
  const size=touring?1.026:sport?.932:1;
  const height=touring?.048:sport?-.062:0;
  const fore=sport?-.067:touring?.023:0;
  const contrast=pro?0xf1f1e6:sport?0xe5e3dc:0x353b41;
  // z, width, lower edge, beltline, shoulder, crown.
  const stations=[
    [-.255,.188,.591,.808,.894,.924],
    [-.078,.321,.469,.812,.966,1.056],
    [.109,.438,.358,.817,1.033,1.127],
    [.279,.472,.308,.829,1.062,1.191],
    [.483,.465,.315,.811,1.025,1.173],
    [.676,.433,.381,.783,.957,1.089],
    [.869,.375,.476,.739,.891,.944],
    [1.061,.315,.459,.694,.802,.845],
    [1.248,.247,.48,.638,.694,.735],
    [1.344,.159,.529,.602,.636,.667],
    [1.385,.027,.564,.59,.609,.622],
  ].map(([z,w,b,m,t,c])=>{
    let f=Math.min(1,Math.max(0,z+.28)),h=height*(1-Math.max(0,z-.43)*.78);
    return [z+fore*f,w*size,b,m+h*.48,t+h*.83,c+h];
  });
  for(const s of [-1,1]){
    const rings=stations.map(([z,w,b,m,t,c])=>[
      [0,b-.022,z],[s*w*.72,b,z],[s*w*.906,b+(m-b)*.236,z],
      [s*w,m-.046,z],[s*w*.99,m,z],[s*w*.759,t,z],[s*w*.502,t+.018,z],
      [s*w*.378,c-.007,z],[0,c,z]
    ]);
    const row=j=>rings.map(r=>r[j]);
    const colors=[ink,graphite,secondary,rubber,primary,sport?primary:secondary,graphite,sport?ink:0x31363d];
    for(let k=0;k<colors.length;k++){
      const c=colors[k];
      (c===primary?P:B).geo(strip(row(k),row(k+1),s<0),c);
    }
    const at=(j,t,v,lift=.003)=>{
      const k=Math.min(Math.floor(t),rings.length-2);
      const p=new T.Vector3().fromArray(rings[k][j]).lerp(new T.Vector3().fromArray(rings[k+1][j]),t-k);
      const q=new T.Vector3().fromArray(rings[k][j+1]).lerp(new T.Vector3().fromArray(rings[k+1][j+1]),t-k);
      return p.lerp(q,v).add(new T.Vector3(s*lift,lift*.65,0)).toArray();
    };
    const band=(j,coords,c,offset=.005,b=P)=>{
      b.geo(strip(coords.map(([t,l])=>at(j,t,l,offset)),coords.map(([t,,h])=>at(j,t,h,offset)),s<0),c);
    };
    band(4,[[1,.04,.063],[2,.037,.115],[3,.04,.155],[4,.04,.209],[5,.16,.27],[6,.38,.431],[7,.483,.49]],contrast);
    band(4,[[2,.16,.18],[3,.196,.222],[4,.25,.277],[5,.311,.326],[6,.447,.453]],ink);
    band(2,[[1,.81,.89],[2,.62,.94],[3,.452,.936],[4,.48,.94],[5,.762,.94],[6,.978,.987]],primary);
    band(2,[[2,.463,.54],[3,.285,.367],[4,.378,.422],[5,.69,.706]],sport?contrast:rim);
    band(4,[[2.23,.76,.88],[3,.578,.966],[4,.617,.97],[5,.657,.94],[6,.705,.814]],ink,.006,B);
    for(let i=0;i<(lite?5:8);i++){
      const a=2.68+(lite?.572:.352)*i;
      band(4,[[a,.689,.745],[a+.167,.653,.935],[a+.294,.897,.925]],rim,.011,B);
    }
    const joints=[1,2,3,4,5,6,7,8,9];
    tube(joints.map(i=>at(3,i,.51,.004)),.006,ink,B,14);
    tube([at(2,2,.064),at(2,2.117,.595),at(2,2.266,.955),at(4,2.29,.44),at(4,2.45,.946)],.008,rubber,B,8);
    // Lower vents and amber identification marker.
    band(2,[[2.63,.084,.178],[3,.051,.259],[3.64,.084,.252],[3.96,.187,.199]],ink,.006,B);
    for(let k=0;k<4;k++)band(2,[[2.876+k*.188,.094,.127],[3.02+k*.188,.103,.207],[3.113+k*.188,.183,.21]],rim,.011,B);
    band(2,[[6.65,.55,.583],[7,.57,.739],[7.627,.653,.738]],0xff991b);
    // Angular LED brow and separate low beam.
    band(4,[[5.85,.41,.656],[6,.102,.93],[7,.054,.945],[8,.04,.859],[8.574,.262,.341]],ink,.014,B);
    band(4,[[6,.633,.726],[7,.59,.797],[8,.385,.76],[8.29,.318,.412]],0xffffff,.02,L);
    band(4,[[6.519,.208,.439],[7,.153,.477],[7.587,.118,.334]],0xffffff,.024,L);
    band(5,[[4,.147,.255],[5,.148,.807],[6,.216,.958],[7,.496,.873]],ink,.008,B);
    band(6,[[1,.1,.116],[2,.04,.266],[3,.02,.387],[4,.07,.456],[5,.16,.414],[6,.158,.211]],primary);
    for(let k=0;k<4;k++){
      const z=.547+k*.079;
      B.box(.082,.018,.031,ink,[s*.084,1.16-k*.048+height,z+fore],[.442,0,0]);
    }
    // Lower control arms pivot on through-bolts in the front subframe.
    for(let z of [.67,1.1]){
      B.between([s*.151,.309,z],[s*.178,.543,z-.043],.047,graphite,8);
      B.box(.099,.083,.094,0x37414c,[s*.156,.308,z]);
      B.cyl(.024,.024,.126,8,steel,[s*.161,.299,z],[PI/2,0,0]);
    }
    B.between([s*.144,.308,.658],[s*.144,.31,1.13],.042,rubber);
    B.between([s*.16,.31,1.1],[s*.168,.501,1.283+fore],.036,graphite,8);
    // Upper guard and front spindle towers.
    B.between([s*.274,.41,.848],[s*.213,.729,.793],.049,graphite,8);
    B.between([s*.237,.371,.717],[s*.279,.564,1.157+fore],.028,rubber);
    if(pro||touring)tube([[s*.22,.45,.696],[s*.307,.536,.833],[s*.348,.636,.926],[s*.337,.621,1.092],[s*.25,.578,1.31]],.019,graphite,B,10);
  }
  B.geo(loft([[-.238,.161,.559,.935],[.047,.246,.372,.959],[.543,.237,.321,.802],
    [.951,.224,.359,.63],[1.235+fore,.176,.44,.556],[1.379+fore,.033,.558,.611]],.49,16,2),rubber);
  tube([[-.242,.445,.995],[-.305,.534,1.235+fore],[-.18,.565,1.416+fore],[0,.582,1.45+fore],
    [.18,.565,1.416+fore],[.305,.534,1.235+fore],[.242,.445,.995]],.026,sport?primary:steel,B,18);
  B.geo(loft([[.515,.088,.302,.44],[.72,.159,.254,.483],[1.097,.163,.264,.551],
    [1.291+fore,.119,.416,.568],[1.354+fore,.079,.495,.58]],.36,12,2),graphite);
  for(const s of [-1,1]){
    B.between([s*.077,.268,1.097],[s*.082,.432,1.319+fore],.009,rim);
    B.between([s*.156,.474,1.104],[s*.293,.533,1.221+fore],.021,graphite);
  }
  B.geo(beam(.336,.072,.071,.025).translate(0,.547,1.311+fore),ink);
  for(let i=-3;i<=3;i++)B.box(.021,.063,.028,graphite,[i*.038,.55,1.345+fore],[.41,0,0]);
  const glass=screen(kit,{w:touring?.397:.321,h:touring?.465:sport?.213:.318,
    y:1.155+height,z:.594+fore,rake:sport?.19:.231,bow:.191,cut:touring?.126:.074,taper:touring?.152:.277,frame:touring});
  return {glass,yl:.85+height,zl:1.067+fore};
}

export function modernBody(kit,style){
  tunnel(kit,style);
  return fairing(kit,style);
}
