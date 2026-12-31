import {waterOutline} from './18-shoreline.js';
const key='mumarikha.survey.v1';
let data={points:{},notes:[]};
try{data=JSON.parse(localStorage.getItem(key))||data;}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}};
export function recordSounding({x,z},bottom){
  const cell=Math.round(x)+','+Math.round(z);
  data.points[cell]={x,z,depth:bottom.toFixed(1)};
  save();
}

function pictures(write){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('mumarikha.album',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('photos',{autoIncrement:true});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('photos',write?'readwrite':'readonly');
      const store=tx.objectStore('photos'),op=write?store.add(write):store.getAll();
      tx.oncomplete=()=>{db.close();resolve(op.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
let request=null;
export function shutter(game,toast){
  const fish=game.fishing.frameState.heldFish;
  if(!fish)return toast('Сначала возьми рыбу в руки');
  request={fish,toast};
}
export function capture(game){
  if(!request)return;
  const {fish,toast}=request;request=null;
  if(game.fishing.frameState.heldFish!==fish)return;
  const src=game.renderer.domElement,c=document.createElement('canvas');
  const scale=Math.min(1,1280/Math.max(src.width,src.height));
  c.width=src.width*scale;c.height=src.height*scale;
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  const {x,z}=fish.place||game.player.position;
  const meta=[fish.name,fish.massKg.toFixed(3)+' кг',Math.round(fish.lengthCm)+' см',fish.mark,
    fish.sky||game.world.state.label,Math.round(x)+' / '+Math.round(z)+' м'].filter(Boolean).join(' · ');
  c.toBlob(blob=>{
    if(!blob)return toast('Не удалось получить снимок');
    pictures({blob,meta}).then(()=>toast('Фото сохранено в дневнике'),()=>toast('Нет места или доступ к альбому закрыт'));
  },'image/jpeg',.88);
}
export function notebook(game,album=false){
  const dialog=document.createElement('dialog');
  dialog.style.cssText='width:min(94vw,880px);height:90dvh;padding:14px;color:#eff6fb;background:#111b23;border:1px solid #536674;border-radius:14px;overflow:auto;touch-action:pan-y;font:16px system-ui';
  document.body.append(dialog);
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('pointerdown',e=>e.stopPropagation());
  const urls=[];
  dialog.onclose=()=>{urls.forEach(u=>URL.revokeObjectURL(u));dialog.remove();};
  function el(parent,type,text){
    const node=document.createElement(type);node.textContent=text||'';parent.append(node);return node;
  }
  function button(parent,text,fn){
    const b=el(parent,'button',text);b.className='button button-ghost';b.onclick=fn;
    b.style.cssText='padding:8px 12px;min-height:40px;margin:3px;font-size:15px';return b;
  }
  const header=el(dialog,'header');
  header.style.cssText='position:sticky;top:-14px;background:#111b23;z-index:2;padding:4px 0';
  button(header,'Промеры',()=>view(false));button(header,'Фото',()=>view(true));button(header,'Закрыть',()=>dialog.close()).style.float='right';
  const page=el(dialog,'div');
  dialog.showModal();
  async function view(photo){
    page.replaceChildren();dialog.scrollTop=0;
    const pane=el(page,'div');
    if(photo){
      try{
        const rows=await pictures();
        if(!pane.isConnected)return;
        if(!rows.length)el(pane,'p','Возьми рыбу в руки и нажми «Фото» или F8.');
        for(const row of rows.reverse()){
          const img=el(pane,'img');img.style.width='100%';img.loading='lazy';
          urls.push(img.src=URL.createObjectURL(row.blob));
          el(pane,'p',row.meta).style.margin='8px 0 24px';
        }
      }catch{el(pane,'p','Альбом недоступен');}
      return;
    }
    const {x,z}=game.player.position,points=Object.values(data.points);
    const msg=el(pane,'p',points.length+' промеров · красная точка — ты. Опусти эхолот в лунку, чтобы записать глубину.');
    const c=el(pane,'canvas');c.width=1200;c.height=630;c.style.cssText='width:100%;margin:8px 0;border-radius:10px';
    const ctx=c.getContext('2d');
    const xs=waterOutline.map(p=>p[0]),zs=waterOutline.map(p=>p[1]);
    let centre={x,z},zoom=3;
    function draw(){
      const scale=zoom||Math.min(1120/(Math.max(...xs)-Math.min(...xs)),560/(Math.max(...zs)-Math.min(...zs)));
      const X=v=>600+(v-(zoom?centre.x:(Math.min(...xs)+Math.max(...xs))/2))*scale;
      const Z=v=>315+(v-(zoom?centre.z:(Math.min(...zs)+Math.max(...zs))/2))*scale;
      ctx.fillStyle='#758876';ctx.fillRect(0,0,1200,630);ctx.beginPath();
      for(const [a,b] of waterOutline)ctx.lineTo(X(a),Z(b));
      ctx.closePath();ctx.fillStyle='#233846';ctx.fill();
      function dot(p,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(X(p.x),Z(p.z),r,0,7);ctx.fill();}
      ctx.font='bold 25px system-ui';ctx.textAlign='center';
      for(const p of points){
        dot(p,zoom?8:5,'hsl('+(170+4*p.depth)+' 80% '+(85-2.6*p.depth)+'%)');
        if(zoom>=3){ctx.fillStyle='white';ctx.fillText(p.depth,X(p.x),Z(p.z)-18);}
      }
      data.notes.forEach((p,i)=>{dot(p,10,'#ffc460');ctx.fillStyle='#ffc460';ctx.fillText(i+1,X(p.x)+24,Z(p.z)+25);});
      dot({x,z},12,'white');dot({x,z},8,'#ec5339');
      ctx.fillStyle='white';ctx.fillText('С ↑',1150,40);
    }
    draw();
    button(pane,'Озеро',()=>{zoom=0;draw();});
    button(pane,'У меня',()=>{centre={x,z};zoom=3;draw();});
    button(pane,'Ближе',()=>{zoom=Math.min(48,(zoom||1)*3);draw();});
    c.onclick=e=>{const r=c.getBoundingClientRect(),a=(e.clientX-r.left)*1200/r.width,b=(e.clientY-r.top)*630/r.height;
      const k=zoom||Math.min(1120/(Math.max(...xs)-Math.min(...xs)),560/(Math.max(...zs)-Math.min(...zs)));
      centre={x:(zoom?centre.x:(Math.min(...xs)+Math.max(...xs))/2)+(a-600)/k,z:(zoom?centre.z:(Math.min(...zs)+Math.max(...zs))/2)+(b-315)/k};
      zoom=Math.min(48,(zoom||1)*2);draw();};
    const row=el(pane,'div'),input=el(row,'input');input.placeholder='Заметка о текущем месте';input.maxLength=80;
    input.style.cssText='width:min(60%,420px);height:42px;padding:8px;background:#233846;color:white';
    button(row,'Отметить',()=>{if(!input.value.trim())return;data.notes.push({x,z,text:input.value.trim()});if(save())view(false);else msg.textContent='Не удалось сохранить';});
    data.notes.forEach((p,i)=>{const line=el(pane,'div');button(line,(i+1)+' · '+p.text+' · '+Math.round(Math.hypot(x-p.x,z-p.z))+' м',()=>{centre=p;zoom=12;draw();dialog.scrollTop=0;});button(line,'Удалить',()=>{data.notes.splice(i,1);save();view(false);});});
  }
  view(album);
}
