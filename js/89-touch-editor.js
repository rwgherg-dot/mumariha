const key='mumariha.touch.positions.v1';
const modes={
  fish:['use','strike','depth','depth-down','technique','more','secondary','feed'],
  walk:['use','more','secondary','feed','stand','box','pickup'],
  ride:['use','more','secondary','hitch','headlight']
};
const text={pickup:'Поднять рыбу',use:'Действие',more:'Ещё',secondary:'Жерлица',feed:'Прикормить',stand:'Встать',
  box:'Ящик',strike:'Взмах',depth:'Выше','depth-down':'Ниже',technique:'↻ Проводка',hitch:'Корыто',headlight:'Фары',joystick:'Ход'};
const target=id=>document.getElementById(id==='joystick'?id:'touch-'+id);
const orientation=()=>innerWidth>innerHeight?'wide':'tall';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
let saved={},mode='walk',hud,editor,grid,help,selector,draft,drag;
try{
  const data=JSON.parse(localStorage.getItem(key));
  if(data&&typeof data==='object'&&!Array.isArray(data))saved=data;
}catch{}
function dims(){
  const css=getComputedStyle(editor);
  const inset=side=>parseFloat(css.getPropertyValue('padding-'+side))||0;
  const left=inset('left')+9,right=innerWidth-inset('right')-9;
  const top=inset('top')+(innerWidth<510?92:58),bottom=innerHeight-inset('bottom')-12;
  const height=Math.max(38,Math.min(49,Math.floor((bottom-top-20)/4)));
  return {left,right,top,bottom,height,width:clamp(Math.floor((right-left)*.29),82,114),
    stick:clamp(Math.round(innerWidth*.23),72,109)};
}
function layout(group,custom,d){
  const entries=['joystick',...modes[group]];
  return entries.map((id,i)=>{
    const stick=id==='joystick',w=stick?d.stick:d.width,h=stick?d.stick:d.height;
    const defX=stick?d.left:d.right-w-((i-1)%2===0?w+6:0);
    const defY=stick?d.bottom-h:d.bottom-h-Math.floor((i-1)/2)*(h+5);
    const xy=custom?.[id];
    const x=Number.isFinite(xy?.[0])?xy[0]*innerWidth-w/2:defX;
    const y=Number.isFinite(xy?.[1])?xy[1]*innerHeight-h/2:defY;
    return {id,w,h,x:clamp(x,d.left,d.right-w),y:clamp(y,d.top,d.bottom-h)};
  });
}
function apply(){
  if(!hud)return;
  const custom=saved[orientation()+mode];
  hud.classList.toggle('pad-custom',Boolean(custom));
  for(const id of Object.keys(text))target(id).classList.remove('pad-position');
  if(!custom)return;
  for(const p of layout(mode,custom,dims())){
    const el=target(p.id);
    el.classList.add('pad-position');
    for(const k of ['x','y','w','h'])el.style.setProperty('--pad-'+k,p[k]+'px');
  }
}
export function touchMode(phase,travel){
  const next=travel?'ride':['waiting','bite','reeling'].includes(phase)?'fish':'walk';
  if(mode!==next){mode=next;apply();}
}
function current(){return orientation()+selector.value;}
function savePosition(p){
  const config=(draft[current()] ??= {});
  config[p.id]=[(p.x+p.w/2)/innerWidth,(p.y+p.h/2)/innerHeight];
}
function move(el,p){
  Object.assign(el.style,{left:p.x+'px',top:p.y+'px',width:p.w+'px',height:p.h+'px'});
}
function draw(){
  grid.replaceChildren();drag=null;
  const d=dims(),group=selector.value;
  help.textContent=(orientation()==='wide'?'Горизонтально':'Вертикально')+' · Перетаскивай кнопки и джойстик';
  for(const p of layout(group,draft[current()],d)){
    const el=document.createElement('button');
    el.type='button';el.className='pad-preview';
    el.textContent=p.id==='use'&&group==='fish'?'Играть':p.id==='secondary'&&group==='fish'?'Снять снасть':
      p.id==='secondary'&&group==='ride'?'Слезть':text[p.id];
    el.dataset.slot=p.id;move(el,p);grid.append(el);
    el.onpointerdown=e=>{
      if(drag||e.button!==0)return;
      e.preventDefault();el.setPointerCapture(e.pointerId);
      drag={pointer:e.pointerId,x:e.clientX-p.x,y:e.clientY-p.y,oldX:p.x,oldY:p.y};
      el.classList.add('moving');
    };
    el.onpointermove=e=>{
      if(drag?.pointer!==e.pointerId)return;
      p.x=clamp(e.clientX-drag.x,d.left,d.right-p.w);
      p.y=clamp(e.clientY-drag.y,d.top,d.bottom-p.h);
      move(el,p);
    };
    el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
      if(drag?.pointer!==e.pointerId)return;
      el.classList.remove('moving');
      const overlaps=Array.from(grid.children).some(other=>{
        if(other===el)return false;
        const b=other.getBoundingClientRect();
        return p.x+2<b.right && p.x+p.w-2>b.left && p.y+2<b.bottom && p.y+p.h-2>b.top;
      });
      if(overlaps||e.type==='pointercancel'){
        p.x=drag.oldX;p.y=drag.oldY;move(el,p);
        if(overlaps)help.textContent='Кнопки пересекаются. Выбери свободное место.';
      }else{
        savePosition(p);help.textContent='«Готово» сохранит расположение на этом устройстве';
      }
      drag=null;
    };
  }
}
export function installTouchEditor(){
  hud=document.getElementById('hud');
  editor=document.getElementById('layout-editor');
  grid=editor.querySelector('.pad-grid');help=editor.querySelector('.pad-help');
  selector=editor.querySelector('select');
  selector.onchange=draw;
  document.getElementById('edit-layout').onclick=()=>{
    draft=JSON.parse(JSON.stringify(saved));
    editor.showModal();draw();
  };
  const button=id=>editor.querySelector('[data-pad="'+id+'"]');
  button('mirror').onclick=()=>{
    const d=dims();
    for(const p of layout(selector.value,draft[current()],d)){
      p.x=d.right+d.left-p.w-p.x;savePosition(p);
    }
    draw();
  };
  button('reset').onclick=()=>{delete draft[current()];draw();help.textContent='После сохранения вернётся стандартная раскладка для этого режима';};
  button('cancel').onclick=()=>editor.close();
  button('save').onclick=()=>{
    saved=draft;
    try{localStorage.setItem(key,JSON.stringify(saved));}catch{}
    editor.close();apply();
  };
  window.addEventListener('resize',()=>{apply();if(editor.open)draw();});
  apply();
}
