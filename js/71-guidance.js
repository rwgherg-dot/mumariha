// One action priority for keyboard hints and touch controls. A missing code
// means the next step is movement, not a button that will inevitably fail.
const stow={code:'KeyQ',label:'Снасти'};
const putDown={code:'KeyV',label:'На лёд'};
const stand={code:'KeyR',label:'Встать'};
const feed={code:'Feed',label:'Прикормить'};
const clear={code:'KeyE',label:'Расчистить'};
const hookTip={code:'KeyT',label:'Подсечь жерлицу'};
const keyNames={Space:'Пробел',Feed:'C',DrillTurn:'Пробел',CancelDrill:'E'};
export function keyName(code){
  return code?.startsWith('Key')?code.slice(3):keyNames[code]||'';
}

export function touchHoleAction(state,inventory,nearSled=true){
  if(state.nearTipUp?.ready)return hookTip;
  const extra=state.canFeed?feed:null;
  if(state.nearTipUp)return {code:'KeyT',label:'Снять жерлицу',feed:extra};
  if(state.snowBlocked)return clear;
  const hole=state.phase==='seated'?state.activeHole:state.nearHole;
  if(hole?.remoteTipUp)return {help:'Здесь чужая жерлица. Выбери другую лунку.',secondary:state.seated?stand:null};
  const tip=state.tipUpCount<state.tipUpLimit
    ? {code:'KeyT',label:'Жерлица '+state.tipUpCount+'/'+state.tipUpLimit}:null;
  if(inventory&&(!inventory.rod||!inventory.chair)){
    const missing=!inventory.rod&&!inventory.chair?'стул и удочку':!inventory.rod?'удочку':'стул';
    if(!state.seated&&!nearSled)return {help:'Возьми '+missing+' из корыта',findSled:true,secondary:tip,feed:extra};
    return {...(state.seated?stand:stow),help:'Для заброса возьми '+missing+' из корыта',secondary:tip,feed:extra};
  }
  return {code:'KeyF',label:'Забросить',secondary:tip,feed:extra,stand:state.seated};
}

export function catchAction(state,nearSled){
  if(state.seated)return {...putDown,label:'На лёд сбоку',secondary:{...stand,label:'Встать с рыбой'},help:'Рыбу можно забрать со льда позже'};
  if(nearSled)return {code:'KeyE',label:'В корыто',secondary:putDown,help:'Сохрани улов в корыте'};
  return {...putDown,help:'Донеси рыбу до корыта для продажи'};
}

export function walkingAction({inventory,nearSled,site,nearNpc,tow,vehicle}){
  if(vehicle)return vehicle;
  const release=tow==='hand'?{code:'KeyG',label:'Отпустить верёвку'}:null;
  const packed=inventory.drill&&inventory.rod&&inventory.chair;
  if(nearSled&&!packed)return {...stow,secondary:release,help:'В корыте выбери «Взять всё»'};
  if(site==='ice'&&inventory.drill){
    return {code:'KeyE',label:'Бурить',help:'Пробурить лунку',secondary:release||(nearSled?stow:null)};
  }
  if(nearSled&&tow==='none')return {...stow,secondary:{code:'KeyG',label:'Взять верёвку'},help:'Возьми верёвку, чтобы тянуть корыто'};
  if(nearNpc)return {code:'KeyB',label:'Поговорить',help:'Рыбак на берегу'};
  if(!packed)return {help:'Корыто со снастями',findSled:true};
  const help=site==='crowded'?'До соседней лунки нужно 3 м':'Выйди на лёд и выбери место для лунки';
  if(release)return {...release,help};
  return {help};
}

export function steeringAdvice(mode,kmh,touch){
  if(mode==='passenger')return touch?'После остановки нажми «Слезть»':'X  Выйти после остановки';
  if(touch)return kmh?'Для торможения удерживай «Тормоз»':'Джойстик вверх — газ, вниз — задний ход';
  return kmh?'Пробел  Тормоз    ·    L  Фары':'W / S  Вперёд и назад    ·    A / D  Руль    ·    M  Слезть';
}

export function lessonSteps(touch){
  return [
    ['Снасти на берегу',touch
      ?'Слева джойстик для ходьбы. Проведи пальцем справа, чтобы осмотреться. Рядом с корытом нажми «Снасти», затем «Взять всё».'
      :'Ходи клавишами WASD, осматривайся мышью. Рядом с корытом нажми Q и выбери «Взять всё».'],
    ['Первая лунка',touch
      ?'Нажми «Взять верёвку» и иди с корытом на лёд. Удерживай «Бурить» до конца шкалы. У лунки нажми «Забросить».'
      :'Нажми G, чтобы тянуть корыто за собой. На льду нажми E и удерживай Пробел до конца шкалы. У лунки нажми F для заброса.'],
    ['Поклёвка',touch
      ?'Дождись погружения. Кнопка ↻ меняет проводку. Нажми «Играть» один раз или удерживай для повтора. В ручном режиме сам задавай паузы. Кивок резко дёрнулся и появилось «Клюёт!» — сразу нажми «Подсечь».'
      :'Дождись погружения. Клавиша 2 меняет проводку. Нажми C один раз или удерживай для повтора. В ручном режиме сам задавай паузы. Стрелки ↑ и ↓ меняют глубину. Когда кивок резко дёрнется и появится «Клюёт!», нажми Пробел.'],
    ['Вываживание',touch
      ?'Удерживай «Подматывать». При сильном натяжении отпусти кнопку, при слабом снова нажми. Отклоняй джойстик в сторону, противоположную рывку рыбы.'
      :'Удерживай Пробел. При сильном натяжении отпусти его, при слабом снова нажми. Клавишами A и D веди удочку в сторону, противоположную рывку рыбы.'],
    ['Как продать улов',touch
      ?'Нажми «Встать с рыбой», подойди к корыту и выбери «В корыто». Вернись на берег, посмотри на продавца в ларьке «Приём рыбы» и нажми «Продать».'
      :'Нажми R, чтобы встать с рыбой. У корыта нажми E, чтобы сохранить улов. На берегу посмотри на продавца в ларьке «Приём рыбы» и нажми E.'],
    ['Поездка по озеру',touch
      ?'У киоска проката выбери снегоход. Подойди к нему и нажми «Снегоход». Джойстик управляет тягой и рулём. Удерживай «Тормоз» до остановки, чтобы слезть.'
      :'В киоске проката выбери снегоход. Рядом с ним нажми M. W и S управляют тягой, A и D поворачивают, L включает фары. Тормози Пробелом, после остановки нажми M.'],
  ];
}

const arrows=['↑','↗','→','↘','↓','↙','←','↖'];
export function bearingToSled(player,forward,sled){
  const x=sled.x-player.x,z=sled.z-player.z;
  const distance=Math.hypot(x,z);
  if(!Number.isFinite(distance)||distance<.1)return '';
  const angle=Math.atan2(forward.x*z-forward.z*x,forward.x*x+forward.z*z);
  return arrows[(Math.round(angle*4/Math.PI)+8)%8]+' '+Math.max(1,Math.round(distance))+' м';
}
