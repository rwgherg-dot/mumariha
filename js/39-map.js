import { mapQuote, formatMapTime, MAP_FULL_PRICE, TROPHY_RADIUS, TROPHY_SPOTS, DEEP_SPOT, DEEP_RADIUS } from './40-economy-rules.js?v=econ2';
import * as THREE from 'three';
import { createTrader } from './22-market-scene.js?v=hill1';
import { waterOutline } from './18-shoreline.js';

const spots = TROPHY_SPOTS;
const radius = TROPHY_RADIUS;
const spot = now => spots[mapQuote(now).slot % spots.length];

export function createFishingMap(scene,world,storage,toast) {
  const market = storage.state.market;
  const seller = createTrader(false);
  const shop = scene.getObjectByName('tackle-trader');
  const x = shop.position.x+5, z = shop.position.z;
  seller.position.set(x,world.surfaceHeight(x,z),z);
  seller.rotation.y=.6;
  seller.name='map-trader';
  scene.add(seller);
  const sign=document.createElement('canvas');
  sign.width=512; sign.height=120;
  const ink=sign.getContext('2d');
  ink.fillStyle='#252728'; ink.fillRect(0,0,512,120);
  ink.textAlign='center'; ink.fillStyle='#fff9ed'; ink.font='bold 45px Arial';
  ink.fillText('Карта клёва',256,53);
  ink.font='36px Arial'; ink.fillText('до '+MAP_FULL_PRICE+' ₽  ·  12 ч',256,101);
  const texture=new THREE.CanvasTexture(sign);
  texture.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,toneMapped:false}));
  label.scale.set(1.95,.46,1); label.position.y=2.24; seller.add(label);

  const map=document.createElement('canvas');
  map.width=360; map.height=398;
  map.style.cssText='position:absolute;left:2%;top:24%;width:clamp(96px,min(22vw,29vh),164px);border-radius:14px;box-shadow:0 3px 14px #0004;pointer-events:none';
  map.hidden=true;
  document.getElementById('hud').append(map);
  const ctx=map.getContext('2d');
  const facing=new THREE.Vector3();
  let last=0, previous=-1, pending=null, serverAnchor=null;
  function setServerTime(epoch) {
    if (Number.isFinite(epoch) && epoch > 0) serverAnchor = { epoch, local: performance.now() };
  }
  function clock() { return serverAnchor ? serverAnchor.epoch + Math.max(0, performance.now()-serverAnchor.local) : Date.now(); }
  function active(now=clock()){return market.mapUntil>now;}
  function deepOwned(){return market.owned.includes('deep-map');}
  function insideDeep(position){return deepOwned() && Math.hypot(position.x-DEEP_SPOT[0],position.z-DEEP_SPOT[1])<=DEEP_RADIUS;}
  function quote(){return mapQuote(clock());}
  function awaiting(q){return pending && pending.slot===q.slot && performance.now()<pending.deadline;}
  function actionLabel(){
    if(active())return 'Карта активна';
    const q=quote();
    return (awaiting(q)?'Подтвердить · ':'Карта · ')+q.price+' ₽';
  }
  function actionHint(){
    if(active())return 'До истечения: '+formatMapTime(market.mapUntil-clock());
    const q=quote(), left=q.until-clock();
    return 'До смены '+formatMapTime(left)+(left<3600000?' · скоро смена места':'')+(awaiting(q)?' · нажми ещё раз':' · сначала подтверждение');
  }
  function buy(){
    const now=clock(), q=mapQuote(now);
    if(active(now))return toast('Карта уже действует. Остаток времени указан на ней.');
    if(market.cash<q.price){pending=null;return toast('Для покупки карты нужно '+q.price+' ₽');}
    if(!awaiting(q)){
      pending={slot:q.slot,deadline:performance.now()+12000};
      return toast('Карта: '+q.price+' ₽ · до смены '+formatMapTime(q.until-now)+' · окупаемость зависит от улова; нажми ещё раз',7500);
    }
    pending=null;
    if(!storage.buyMap(now))return toast('Не удалось купить карту');
    toast('Карта куплена за '+q.price+' ₽ · действует до смены места');
  }
  function inside(position,now=clock()){
    if(!active(now))return false;
    const [a,b]=spot(now);
    return Math.hypot(position.x-a,position.z-b)<=radius;
  }
  function update(player){
    const now=clock();
    if(!active(now)&&!deepOwned()){
      if(!map.hidden && previous!==-1)toast('Срок трофейной карты истёк');
      map.hidden=true;
      previous=-1;
      return;
    }
    if(!map.hidden && now-last<100)return;
    last=now; map.hidden=false;
    const slot=mapQuote(now).slot;
    if(active(now) && previous!==-1 && previous!==slot)toast('На карте отмечено новое место');
    previous=slot;
    const trophy=active(now), deep=deepOwned();
    const [a,b]=trophy?spot(now):DEEP_SPOT;
    const targetRadius=trophy?radius:DEEP_RADIUS;
    const {x,z}=player.position;
    const distance=Math.hypot(x-a,z-b);
    const span=deep&&trophy?Math.max(distance+2*radius,2*Math.hypot(DEEP_SPOT[0]-(x+a)/2,DEEP_SPOT[1]-(z+b)/2)+2*DEEP_RADIUS):distance+2*targetRadius;
    const scale=280/Math.max(150,span);
    const px=v=>180+(v-(x+a)/2)*scale;
    const py=v=>177+(v-(z+b)/2)*scale;
    ctx.fillStyle='#d5cec2'; ctx.fillRect(0,0,360,398);
    ctx.beginPath();
    for(const [u,v] of waterOutline)ctx.lineTo(px(u),py(v));
    ctx.closePath();ctx.fillStyle='#f7f8f6';ctx.fill();
    ctx.strokeStyle='#888b88';ctx.lineWidth=3;ctx.stroke();
    ctx.beginPath();ctx.moveTo(px(x),py(z));ctx.lineTo(px(a),py(b));
    ctx.setLineDash([6,8]);ctx.stroke();ctx.setLineDash([]);
    if(trophy){ctx.beginPath();ctx.arc(px(a),py(b),radius*scale,0,Math.PI*2);
    ctx.fillStyle='#e49a344d';ctx.fill();ctx.strokeStyle='#b0640e';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#774000';ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.fillText('Трофеи',px(a),py(b)-radius*scale-5);}
    if(deep){ctx.beginPath();ctx.arc(px(DEEP_SPOT[0]),py(DEEP_SPOT[1]),DEEP_RADIUS*scale,0,Math.PI*2);ctx.fillStyle='#5385a44d';ctx.fill();ctx.strokeStyle='#315f80';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#315f80';ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.fillText('Глубины',px(DEEP_SPOT[0]),py(DEEP_SPOT[1])-DEEP_RADIUS*scale-5);}
    player.getForward(facing);
    ctx.save();ctx.translate(px(x),py(z));ctx.rotate(Math.atan2(facing.x,-facing.z));
    ctx.beginPath();ctx.moveTo(0,-21);ctx.lineTo(15,15);ctx.lineTo(0,9);ctx.lineTo(-15,15);ctx.closePath();
    ctx.strokeStyle='#fff';ctx.stroke();ctx.fillStyle='#222';ctx.fill();ctx.restore();
    const timer=trophy?formatMapTime(market.mapUntil-now):'Глубины';
    ctx.fillStyle=distance<=targetRadius?'#23553e':'#262626';ctx.fillRect(0,344,360,54);
    ctx.fillStyle='#fff';ctx.font='bold 23px Arial';ctx.textAlign='center';
    ctx.fillText((distance<=targetRadius?'На месте':Math.ceil(Math.max(0,distance-targetRadius))+' м до зоны')+'   ·   '+timer,180,382);
  }
  return {seller,active,buy,inside,insideDeep,update,setServerTime,actionLabel,actionHint};
}
