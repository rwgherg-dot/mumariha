import { mapQuote, formatMapTime, TROPHY_RADIUS, TROPHY_SPOTS, DEEP_SPOT, DEEP_RADIUS, DEEP_TROPHY_SPOTS, DEEP_TROPHY_RADIUS, NORMAL_GRADES, HOTSPOT_GRADES } from './40-economy-rules.js?v=betaBalance1';
import * as THREE from 'three';
import { waterOutline } from './18-shoreline.js';

const spots = TROPHY_SPOTS;
const radius = TROPHY_RADIUS;
const spot = now => spots[mapQuote(now).slot % spots.length];

export function createFishingMap(scene,world,storage,toast) {
  const market = storage.state.market;
  const seller = scene.getObjectByName('map-trader');
  if(!seller)throw new Error('Map trader is missing from the holiday market');

  const map=document.createElement('canvas');
  map.width=360; map.height=398;
  map.style.cssText='position:absolute;left:2%;top:24%;width:clamp(96px,min(22vw,29vh),164px);border-radius:14px;box-shadow:0 3px 14px #0004;pointer-events:none';
  map.hidden=true;
  document.getElementById('hud').append(map);
  const ctx=map.getContext('2d');
  const facing=new THREE.Vector3();
  let last=-Infinity,previous=-1,serverAnchor=null,target='trophy',previousActive=[];
  const names={trophy:'Трофеи',deep:'Глубины','deep-trophy':'Трофеи глубин'};
  function setServerTime(epoch){if(Number.isFinite(epoch)&&epoch>0)serverAnchor={epoch,local:performance.now()};}
  function clock(){return serverAnchor?serverAnchor.epoch+Math.max(0,performance.now()-serverAnchor.local):Date.now();}
  function deepOwned(){return market.owned.includes('deep-map');}
  function owned(now=clock()){return ['trophy','deep','deep-trophy'].filter(k=>k==='deep'?deepOwned():market[k==='trophy'?'mapUntil':'deepTrophyUntil']>now);}
  function active(now=clock()){return owned(now).length>0;}
  function zone(k,now=clock()){
    if(k==='deep')return {point:DEEP_SPOT,radius:DEEP_RADIUS,color:'#315f80',fill:'#5385a44d'};
    if(k==='deep-trophy')return {point:DEEP_TROPHY_SPOTS[mapQuote(now).slot%DEEP_TROPHY_SPOTS.length],radius:DEEP_TROPHY_RADIUS,color:'#7750a4',fill:'#9976d34d'};
    return {point:spot(now),radius,color:'#b0640e',fill:'#e49a344d'};
  }
  function contains(k,p,now){const {point:[x,z],radius}=zone(k,now);return Math.hypot(p.x-x,p.z-z)<=radius;}
  function inside(p,now=clock()){return contains('trophy',p,now);}
  function insideDeep(p){return contains('deep',p);}
  function insideDeepTrophy(p,now=clock()){return contains('deep-trophy',p,now);}
  function switchTarget(){
    const available=owned();if(available.length<2)return false;
    target=available[(available.indexOf(target)+1)%available.length];last=-Infinity;return true;
  }
  map.setAttribute('role','button');
  map.addEventListener('click',switchTarget);
  map.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();switchTarget();}});
  function actionLabel(){return 'Карты клёва';}
  function actionHint(){return 'Глубины · обычные трофеи · трофеи глубин';}
  function renderShop(){
    const odds=grades=>((grades[2]+grades[3])/10).toLocaleString('ru-RU')+'%';
    document.getElementById('maps-grades').textContent='Базовый шанс трофея, включая редкий, в зоне растёт с '+
      odds(NORMAL_GRADES)+' до '+odds(HOTSPOT_GRADES)+'.';
    const now=clock(),q=mapQuote(now);
    document.getElementById('maps-money').textContent=market.cash.toLocaleString('ru-RU')+' ₽';
    for(const k of Object.keys(names)){
      const button=document.querySelector('[data-map-buy="'+k+'"]');
      const available=owned(now).includes(k),price=k==='deep'?200:q.price;
      button.disabled=available||market.cash<price;
      button.textContent=available?k==='deep'?'Куплена навсегда':'Действует '+formatMapTime(market[k==='trophy'?'mapUntil':'deepTrophyUntil']-now):'Купить · '+price+' ₽';
    }
    document.getElementById('maps-period').textContent='До смены трофейных мест: '+formatMapTime(q.until-now)+'. Цена пропорциональна оставшемуся времени.';
  }
  function buy(k){
    if(!Object.hasOwn(names,k))return false;
    const now=clock();
    const ok=k==='deep'?storage.buy('deep-map'):storage.buyMap(now,k);
    if(ok){target=k;last=-Infinity;toast('Карта куплена: '+names[k]);}
    renderShop();return ok;
  }
  function update(player){
    const now=clock(),available=owned(now),slot=mapQuote(now).slot;
    for(const k of previousActive)if(!available.includes(k)&&k!=='deep')toast('Истёк срок карты: '+names[k]);
    previousActive=available;
    if(!available.length){map.hidden=true;previous=-1;return;}
    if(!available.includes(target))target=available[0];
    const canSwitch=available.length>1;
    map.style.pointerEvents=canSwitch?'auto':'none';map.tabIndex=canSwitch?0:-1;
    map.setAttribute('aria-label','Карта: '+names[target]+(canSwitch?'. Нажми для смены цели':''));
    if(!map.hidden&&now-last<100)return;
    last=now;map.hidden=false;
    if(previous!==-1&&previous!==slot&&available.some(k=>k!=='deep'))toast('Трофейные места обновились');
    previous=slot;
    const {point:[a,b],radius:targetRadius}=zone(target,now);
    const {x,z}=player.position,distance=Math.hypot(x-a,z-b);
    const span=Math.max(distance+2*targetRadius,...available.map(k=>{const {point:[u,v],radius:r}=zone(k,now);return 2*Math.hypot(u-(x+a)/2,v-(z+b)/2)+2*r;}));
    const scale=280/Math.max(150,span);
    const px=v=>180+(v-(x+a)/2)*scale,py=v=>177+(v-(z+b)/2)*scale;
    ctx.fillStyle='#d5cec2';ctx.fillRect(0,0,360,398);
    ctx.beginPath();for(const [u,v] of waterOutline)ctx.lineTo(px(u),py(v));
    ctx.closePath();ctx.fillStyle='#f7f8f6';ctx.fill();ctx.strokeStyle='#888b88';ctx.lineWidth=3;ctx.stroke();
    ctx.beginPath();ctx.moveTo(px(x),py(z));ctx.lineTo(px(a),py(b));ctx.setLineDash([6,8]);ctx.stroke();ctx.setLineDash([]);
    for(const k of available){
      const {point:[u,v],radius:r,color,fill}=zone(k,now);
      ctx.beginPath();ctx.arc(px(u),py(v),r*scale,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
      ctx.strokeStyle=color;ctx.lineWidth=k===target?5:3;ctx.stroke();ctx.fillStyle=color;
      ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.fillText(names[k],px(u),py(v)-r*scale-5);
    }
    player.getForward(facing);
    ctx.save();ctx.translate(px(x),py(z));ctx.rotate(Math.atan2(facing.x,-facing.z));
    ctx.beginPath();ctx.moveTo(0,-21);ctx.lineTo(15,15);ctx.lineTo(0,9);ctx.lineTo(-15,15);ctx.closePath();
    ctx.strokeStyle='#fff';ctx.stroke();ctx.fillStyle='#222';ctx.fill();ctx.restore();
    const timer=target==='deep'?'Глубины':formatMapTime(market[target==='trophy'?'mapUntil':'deepTrophyUntil']-now);
    ctx.fillStyle=distance<=targetRadius?'#23553e':'#262626';ctx.fillRect(0,344,360,54);
    ctx.fillStyle='#fff';ctx.font='bold 23px Arial';ctx.textAlign='center';
    ctx.fillText((distance<=targetRadius?'На месте':Math.ceil(Math.max(0,distance-targetRadius))+' м до зоны')+' · '+timer,180,375,350);
    if(canSwitch){ctx.font='13px Arial';ctx.fillText('N / нажми: '+names[available[(available.indexOf(target)+1)%available.length]],180,393);}
  }
  return {seller,active,buy,renderShop,inside,insideDeep,insideDeepTrophy,update,setServerTime,actionLabel,actionHint,switchTarget};
}

