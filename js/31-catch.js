import * as THREE from 'three';
import { createRemoteFishModel } from './06-fishing.js?v=swim1';
import { fishPrice, FISH_STOCK } from './20-tackle.js?v=swim1';

const number = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3});
export function createCatchView() {
  const panel = document.getElementById('specimen-screen');
  const stage = panel.querySelector('.fish-stage');
  const sparks = panel.querySelector('.catch-sparks');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const studio = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.01,20);
  camera.position.z = 5;
  const key = new THREE.DirectionalLight(0xffeed9,2.4);
  key.position.set(1,3,4);
  const rim = new THREE.DirectionalLight(0xa6e3ff,3);
  rim.position.set(-1,3,-2);
  const pivot = new THREE.Group();
  studio.add(pivot,key,rim,new THREE.HemisphereLight(0xfffbef,0x829cac,1.9));
  let start=0, angle=0, width=1, height=1, lastX;
  stage.addEventListener('pointerdown', e=>{
    lastX=e.clientX;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e=>{
    if(lastX===undefined || !stage.hasPointerCapture(e.pointerId)) return;
    angle+=(e.clientX-lastX)*.013;
    lastX=e.clientX;
  });
  stage.addEventListener('lostpointercapture',()=>{lastX=undefined;});
  stage.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') angle+=e.key==='ArrowLeft'?-.20:.20;
  });

  function burst(rare) {
    if(reduced.matches) return;
    const count=rare?92:52;
    const palette=rare?['#a0ffeb','#fff','#acacff','#ffe293']:['#ffc247','#fff1c7','#fff'];
    for(let i=0;i<count;i++) {
      const mote=document.createElement('i');
      const a=i*2.39996, r=25+Math.random()*47;
      const x=Math.cos(a)*r, y=Math.sin(a)*r;
      mote.style.color=palette[i%palette.length];
      sparks.append(mote);
      const flight=mote.animate([
        {transform:'scale(0)',opacity:0},
        {transform:'translate('+x*.32+'vmin,'+y*.32+'vmin) rotate(60deg)',opacity:1,offset:.21},
        {transform:'translate('+x+'vmin,'+(y+17)+'vmin) rotate(340deg) scale(.25)',opacity:0}
      ],{duration:1200+Math.random()*1450,delay:Math.random()*240+(rare && i%2?620:0),easing:'cubic-bezier(.15,.55,.3,1)',fill:'both'});
      flight.onfinish=()=>mote.remove();
    }
  }

  function show(fish, time, best) {
    const {method,tackle,bait}=fish.recordDetails;
    const label=(key,value)=>{panel.querySelector('[data-'+key+']').textContent=value;};
    panel.dataset.grade=fish.grade;
    label('rank',fish.rarity);
    label('species',fish.name);
    label('observation',fish.observation||'');
    label('mass',fish.massKg<1?Math.round(fish.massKg*1000)+' г':number.format(fish.massKg)+' кг');
    label('length',fish.lengthCm+' см');
    label('value',number.format(fishPrice(fish))+' ₽');
    const clock=[Math.floor(time/60),Math.floor(time%60)].map(n=>String(n).padStart(2,'0')).join(':');
    label('place','Мумариха  ·  '+clock);
    const info=panel.querySelector('dl');
    info.replaceChildren();
    for(const [name,value] of [...(fish.mark?[['Примета',fish.mark]]:[]),['Способ',method],['Снасть',tackle],['Приманка',bait],
      ['Глубина поклёвки',number.format(Math.round(fish.hookDepth*10)/10)+' м'],['Вываживание',fish.fightSeconds+' с']]) {
      const pair=document.createElement('div'), term=document.createElement('dt'), data=document.createElement('dd');
      term.textContent=name;data.textContent=value;pair.append(term,data);info.append(pair);
    }
    const modelCredits={
      pike:['Mint · CC0','https://mint.gg/free-3d-models/northern-pike'],
      bream:['Nullified · CC BY 4.0','https://sketchfab.com/3d-models/bream-abramis-brama-4d4cded6977c470ebdfd18f226700009'],
      crucian:['ffish.asia / floraZia.com · CC0','https://sketchfab.com/3d-models/cc0-crucian-carp-1059a32b057c43c28c00433df832c1f2'],
    };
    if(modelCredits[fish.id]){
      const [credit,url]=modelCredits[fish.id],pair=document.createElement('div'),term=document.createElement('dt'),data=document.createElement('dd'),link=document.createElement('a');
      term.textContent='3D-модель';link.textContent=credit;link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      link.style.color='inherit';data.append(link);pair.append(term,data);info.append(pair);
    }
    const thresholds=FISH_STOCK[fish.id].limits;
    const target=fish.grade===3 ? ['Предел веса',thresholds[4]] :
      [['Трофей от',thresholds[2]],['Трофей от',thresholds[2]],['Редкий трофей от',thresholds[3]]][fish.grade];
    const reference=panel.querySelector('.fish-reference');
    reference.textContent=target[0]+' '+number.format(target[1])+' кг';
    if(best) reference.textContent+='  ·  '+(fish.massKg>best.massKg ? 'Новый рекорд после сдачи в корыто' : 'Рекорд в дневнике '+number.format(best.massKg)+' кг');
    if(!best)reference.textContent+='  ·  Для зачёта положи рыбу в корыто';
    const model=createRemoteFishModel(fish);
    const box=new THREE.Box3().setFromObject(model,true);
    const size=box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    width=size.x; height=Math.max(size.y,size.z);
    pivot.clear();pivot.add(model);
    studio.background=new THREE.Color([0x152833,0x133039,0x302318,0x181a38][fish.grade]);
    rim.color.setHex([0x9bd9ff,0xa0ffe8,0xffc15c,0x84fffc][fish.grade]);
    angle=0;start=performance.now();
    sparks.replaceChildren();
    if(fish.grade>=2) burst(fish.grade===3);
    panel.scrollTop=0;
  }
  function draw(renderer,now) {
    const rect=stage.getBoundingClientRect();
    const screen=renderer.domElement.getBoundingClientRect();
    const unit=Math.max(width/Math.max(1,rect.width)*1.17,height/Math.max(1,rect.height)*1.26);
    camera.right=unit*screen.width/2;camera.left=-camera.right;
    camera.top=unit*screen.height/2;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    pivot.position.set((rect.left+rect.width/2-screen.left-screen.width/2)*unit,
      (screen.top+screen.height/2-rect.top-rect.height/2)*unit,0);
    const t=reduced.matches?0:(now-start)/1000;
    pivot.rotation.set(.05,angle+.15*Math.sin(t*1.35),.026*Math.sin(t*1.9));
    pivot.scale.setScalar(reduced.matches?1:1-.26*Math.exp(-6*t));
    renderer.render(studio,camera);
  }
  return {show,draw};
}
