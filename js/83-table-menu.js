import * as T from 'three';
import { dishes,quoteCafe,orderCafe } from './67-cafe.js?v=book1';

// The same page coordinates are used for typesetting and raycast hits.
const W=1536,H=960,WIDTH=.56,DEPTH=.35;
const ink='#243934',brick='#96422c',pine='#224d43',paper='#f7eacb';
const items=[...dishes,{id:'delivery',name:'Заказ кухни'}];
const rowY=176,rowH=126;
const money=n=>n.toLocaleString('ru-RU')+' руб.';
const percent=n=>Math.round(n*100)+'%';
const ray=new T.Raycaster(),ndc=new T.Vector2();
function pageTexture(reading=false){
  const canvas=document.createElement('canvas');
  canvas.width=W;canvas.height=H;
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return reading?new T.MeshBasicMaterial({map,toneMapped:false,fog:false}):new T.MeshLambertMaterial({map});
}
function paint(material,session,storage,selected=0,status='',portrait=false,hover=-1,paid=false){
  const c=material.map.image.getContext('2d');
  const bill=storage?.state.market.cash??0,request=storage?.cafeRequest();
  const dish=items[selected],delivery=dish.id==='delivery';
  const write=(s,x,y,sz,color=ink,align='left',font='Arial',weight='normal',width=640)=>{
    c.font=weight+' '+sz+'px '+font;c.textAlign=align;c.fillStyle=color;
    c.fillText(s,x,y,width);
  };
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function stroke(points,color=ink,width=4){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.stroke();
  }
  function textLines(str,y){
    c.font='38px Arial';
    let line='';
    for(const word of str.split(' ')){
      if(line&&c.measureText(line+' '+word).width>602){
        write(line,1152,y,38,ink,'center');line='';y+=47;
      }
      line+=(line?' ':'')+word;
    }
    write(line,1152,y,38,ink,'center');
  }
  // Twin sheets with an inner gutter and fine edge rules.
  const wash=c.createLinearGradient(0,0,W,0);
  for(const [u,color] of [[0,'#e1c99c'],[.043,paper],[.39,'#f8ebce'],[.478,'#e3ceaa'],[.5,'#aa8c65'],[.53,'#e7d3af'],[.66,'#fbedd1'],[.967,paper],[1,'#e1cca7']])wash.addColorStop(u,color);
  rect(0,0,W,H,wash);
  c.lineWidth=3;c.strokeStyle='#b89968';
  for(const x of [25,798])c.strokeRect(x,25,713,910);
  rect(766,0,4,H,'#927655');
  for(let i=0;i<3;i++){
    const x=105+i*37,y=122;
    const h=i===1?71:51;
    for(let k=0;k<3;k++){
      c.beginPath();c.moveTo(x,y-h+k*14);c.lineTo(x-15-k*4,y-h+30+k*14);c.lineTo(x+15+k*4,y-h+30+k*14);
      c.fillStyle=pine;c.fill();
    }
  }
  write('Меню',384,123,83,pine,'center','Georgia','bold');
  write('У ОЗЕРА',690,112,29,brick,'right','Arial','bold');
  for(let i=0;i<items.length;i++){
    const d=items[i],y=rowY+i*rowH,on=i===selected&&session;
    const q=session&&d.id!=='delivery'?quoteCafe(d.id,session,bill):null;
    const price=d.id==='delivery'?(request?.paid?'Сдано':'+'+money(request?.bonus??150)):
      q?.free?'В подарок':d.id==='refill'?(q?(q.price?money(q.price):'Полон'):'4 руб. / порц.'):money(d.price);
    rect(57,y-1,651,2,'#b99f74');
    if(on||i===hover)rect(58,y+2,649,rowH-5,on?pine:'#e8d1a7');
    write(d.name,80,y+54,44,on?paper:ink,'left','Georgia','bold',392);
    write(price,684,y+56,37,on?paper:brick,'right','Arial','bold',202);
    write(d.portion||request?.name||'Свежий улов',81,y+98,34,on?'#eee0be':'#6d624a');
  }
  rect(57,806,651,2,'#b99f74');
  write(session?'Баланс   '+money(bill):'Кафе у озера',382,886,40,pine,'center','Georgia','bold',606);
  write(portrait?'‹   К списку блюд':'Рыбацкое кафе',1152,112,44,pine,'center','Georgia','bold');
  rect(850,148,604,2,'#b99f74');
  // Small pen illustration for the current dish.
  c.save();c.translate(1152,250);c.lineCap='round';c.lineJoin='round';
  const oval=(x,y,w,h)=>{c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.strokeStyle=pine;c.lineWidth=6;c.stroke();};
  if(delivery){
    oval(-12,0,94,38);oval(-70,-5,4,4);
    stroke([[75,0],[125,-34],[115,0],[125,34],[75,0]],pine,6);
    stroke([[-45,-34],[-36,0],[-45,34]],pine,5);
  }else if(dish.id==='pie'){
    stroke([[-104,16],[-65,-47],[105,7],[102,46],[-101,54],[-104,16],[105,7]],pine,7);
    for(let i=0;i<3;i++)stroke([[-64+i*31,0],[-51+i*31,-15]],brick,5);
  }else{
    const w=dish.id==='soup'?110:68;
    oval(0,-16,w,16);
    stroke([[-w,-16],[-w*.78,35],[-w*.48,58],[w*.48,58],[w*.78,35],[w,-16]],pine,7);
    if(w===68)stroke([[69,-5],[97,0],[100,22],[80,35],[54,33]],pine,7);
    for(const x of [-28,0,28])stroke([[x,-47],[x-6,-60],[x+2,-76]],brick,5);
    stroke([[-w,74],[w,74]],pine,5);
  }
  c.restore();
  write(dish.name,1152,412,62,ink,'center','Georgia','bold',606);
  const quote=session&&!delivery?quoteCafe(dish.id,session,bill):null;
  const detail=delivery?(request?.paid?'Кухня приняла улов. Следующий заказ — после полуночи по Москве.':
    'Нужна одна рыба до полуночи по Москве. '+(request?.name||'')+' — цена приёмки плюс '+money(request?.bonus??150)+'.'):dish.detail;
  textLines(detail,486);
  let action='',effect='',enabled=false;
  if(session){
    if(delivery){
      effect=request.paid?'Получено '+money(request.paid):request.saleId?request.name+'  ·  '+request.massKg.toLocaleString('ru-RU',{maximumFractionDigits:3})+' кг':'Нужной рыбы в корыте нет';
      action=request.paid?'Выполнено':request.saleId?'Сдать за '+money(request.amount):'Ждём улов';
      enabled=!!request.saleId&&!request.paid;
    }else{
      const refill=dish.id==='refill';
      effect=refill?'Термос    '+session.servings+' → 5 порций':'Тепло   '+percent(session.warmth)+' → '+percent(quote.heat);
      if(dish.seconds)effect+='   ·   Защита '+dish.seconds/60+' мин';
      action=quote.reason||(quote.free?'Выпить бесплатно':(refill?'Наполнить':'Заказать')+'  ·  '+money(quote.price));
      enabled=!quote.reason;
    }
  }
  if(paid){action="Закрыть меню";enabled=true;}
  write(status||effect,1152,690,38,status?brick:pine,'center','Arial','bold',612);
  rect(850,762,604,128,enabled?(hover===5?'#b65032':brick):'#796f5a');
  write(action||'Приятного аппетита',1152,841,46,paper,'center','Arial','bold',556);
  material.map.needsUpdate=true;
  return {request,quote,enabled};
}
export function createTableMenus(root,box,m){
  const books=[],geometry=new T.PlaneGeometry(WIDTH,DEPTH);
  const idle=pageTexture();paint(idle);
  function place(x,y,z,counter=false){
    box(m.dark,x,y+.007,z,WIDTH+.026,.014,DEPTH+.023);
    box(m.cream,x,y+.018,z,WIDTH+.005,.011,DEPTH+.005);
    box(m.prop[3],x+.028,y+.012,z+DEPTH/2+.019,.024,.004,.046);
    const book=new T.Mesh(geometry,idle);
    book.name=counter?'Меню на стойке':'Меню на столе';
    book.rotation.x=-Math.PI/2;book.position.set(x,y+.0245,z);book.userData.counter=counter;
    root.add(book);books.push(book);
  }
  function nearest(p,dir){
    let best=null,score=Infinity;
    for(const book of books){
      const dx=root.position.x+book.position.x-p.x,dz=root.position.z+book.position.z-p.z;
      const d=Math.hypot(dx,dz),dot=(dx*dir.x+dz*dir.z)/Math.max(d,.001);
      if(d>(book.userData.counter?2.45:2.05)||dot<.72)continue;
      const cost=d+2.6*(1-dot);
      if(cost<score){score=cost;best=book;}
    }
    return best;
  }
  return {place,nearest,books};
}
export function createBookReader(storage,refresh,leave){
  const surface=document.getElementById('cafe-screen'),exit=document.getElementById('cafe-exit');
  const statusEl=document.getElementById('cafe-status');
  const view=new T.PerspectiveCamera(42,1,.015,2000);
  const center=new T.Vector3(),end=new T.Vector3(),start=new T.Vector3(),rotation=new T.Quaternion();
  let active,idle,pages,session,selected,shown,opened,portrait,detail,hover,message,paid,confirmAfter;
  function redraw(){
    shown=paint(pages,session,storage,selected,message,portrait,hover,paid);
    statusEl.textContent=items[selected].name+' '+message;
  }
  function open(book,game){
    active=book;idle=book.material;session=game.session;pages??=pageTexture(true);book.material=pages;
    confirmAfter=0;selected=0;message='';paid=false;detail=false;hover=-1;portrait=game.camera.aspect<1.17;
    start.copy(game.camera.position);rotation.copy(game.camera.quaternion);
    book.getWorldPosition(center);opened=performance.now();redraw();
  }
  function camera(now,playerCamera){
    if(!active)return null;
    const aspect=playerCamera.aspect;
    if(portrait!==(aspect<1.17)){portrait=!portrait;redraw();}
    const t=T.MathUtils.smoothstep(now-opened,0,360);
    view.aspect=aspect;view.fov=T.MathUtils.lerp(playerCamera.fov,42,t);view.far=playerCamera.far;
    view.updateProjectionMatrix();
    const span=portrait?WIDTH*.5:WIDTH;
    const distance=Math.max(DEPTH/.88,span/(aspect*(portrait?.87:.91)))/(2*Math.tan(42*Math.PI/360));
    end.copy(center);if(portrait)end.x+=(detail?1:-1)*WIDTH*.25;
    view.position.copy(end);view.position.y+=distance;view.position.z+=distance*.075;
    view.lookAt(end);
    view.position.lerpVectors(start,view.position,t);view.quaternion.slerp(rotation,1-t);
    view.updateMatrixWorld(true);
    return view;
  }
  function hit(e){
    if(!active||performance.now()-opened<360)return -1;
    const r=surface.getBoundingClientRect();
    ndc.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    ray.setFromCamera(ndc,view);
    const uv=ray.intersectObject(active,false)[0]?.uv;
    if(!uv)return -1;
    const x=uv.x*W,y=(1-uv.y)*H;
    if(portrait&&detail&&x>798&&y<160)return 6;
    if((!portrait||!detail)&&x>45&&x<722&&y>=rowY&&y<rowY+5*rowH)return Math.floor((y-rowY)/rowH);
    if((!portrait||detail)&&x>=844&&x<=1460&&y>=743&&y<=903&&shown.enabled)return 5;
    return -1;
  }
  function choose(action){
    if(action<0)return;
    hover=-1;
    if(action===6){detail=false;redraw();return;}
    if(action<5){
      // A double tap on the last row can land on Confirm after the page changes.
      if(portrait)confirmAfter=performance.now()+300;
      selected=action;detail=true;message='';paid=false;redraw();return;
    }
    if(performance.now()<confirmAfter)return;
    if(paid){leave();return;}
    const dish=items[selected];
    if(dish.id==='delivery'){
      const amount=storage.deliverFish(shown.request);
      message=amount?'Рыба сдана   +'+money(amount):'Заказ изменился';
      paid=!!amount;
    }else{
      const current=quoteCafe(dish.id,session,storage.state.market.cash);
      paid=current.price===shown.quote.price&&orderCafe(dish.id,session,storage.state.market.cash,storage.payCafe);
      message=paid?(dish.id==='refill'?'Термос наполнен':'Тепло   '+percent(session.warmth)):'Условия изменились';
    }
    refresh();redraw();
  }
  surface.addEventListener('pointermove',e=>{
    if(!active||e.pointerType==='touch')return;
    const action=hit(e);if(hover===action)return;
    hover=action;surface.style.cursor=hover>=0?'pointer':'';redraw();
  });
  surface.addEventListener('click',e=>{if(active&&e.target===surface)choose(hit(e));});
  exit.onclick=leave;
  function close(){
    if(active)active.material=idle;
    active=null;surface.style.cursor='';statusEl.textContent='';
  }
  return {open,camera,close};
}
