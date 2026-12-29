import { Vector3 } from 'three';
import { ITEMS } from './20-tackle.js?v=swim1';
import { nodWarning } from './85-rig-load.js';

function setup(set){
  return Object.fromEntries(Object.entries(set.parts).map(([key,id])=>[key,ITEMS[id]]));
}
function label(set){
  return ITEMS[set.bait==='jig'?set.parts.lure:set.bait].name;
}
function sameRod(a,b){
  return a && b && a.mm===b.mm && a.bait===b.bait &&
    Object.keys(a.parts).every(key=>a.parts[key]===b.parts[key]);
}
const canChange=phase=>phase==='idle'||phase==='seated'||phase==='waiting'||phase==='bite';

export function createRodControls(storage,getGame,toast,refresh,stop){
  const panel=document.querySelector('#rod-controls');
  const dialog=document.querySelector('#rod-sets');
  const list=dialog.querySelector('[data-list]');
  const note=dialog.querySelector('output');
  const button=key=>panel.querySelector('[data-view="'+key+'"]');
  const minus=button('minus'),plus=button('plus'),factor=button('reset');
  const tip=button('tip'),display=button('display'),swap=button('swap');
  const point=new Vector3();
  let zoom=1,aim='',live=false,gearMenu=false,confirmation=null;
  let seated=false,refocusAt=0;

  function view(key){
    const game=getGame();
    if(panel.hidden||!game)return;
    const {player,camera,underwater}=game;
    refocusAt=0;
    let target;
    if(key==='tip'&&!tip.hidden){
      target=player.getRodTip(point);
      zoom=2.5;
      aim=key;
    }else if(key==='display'&&underwater.screen){
      target=underwater.screen.getWorldPosition(point);
      // Leave space for the monitor bezel at narrow portrait aspect ratios.
      const width=2*camera.position.distanceTo(target)*Math.tan(camera.fov*Math.PI/360)*camera.aspect;
      zoom=Math.max(1,Math.min(3,Math.floor(width/.39*2)/2));
      aim=key;
    }else if(key==='plus'||key==='minus'){
      zoom=Math.min(3,Math.max(1,zoom+(key==='plus' ? .5 : -.5)));
      if(zoom===1)aim='';
    }else{
      zoom=1;aim='';
    }
    player.setViewZoom(zoom,target);
    factor.textContent=String(zoom).replace('.',',')+'×';
    minus.disabled=zoom===1;
    plus.disabled=zoom===3;
  }

  function update(state,busy,carrying){
    const fishing=state.phase==='seated'||state.phase==='waiting'||state.phase==='bite';
    const monitor=state.activeHole?.instrument==='camera'||state.nearHole?.instrument==='camera';
    const show=!busy&&(fishing||(state.phase==='idle'&&monitor));
    if((!show || seated!==state.seated || (aim==='display'&&!monitor)) && (zoom!==1||aim))view('reset');
    seated=state.seated;
    if(panel.hidden===show)panel.hidden=!show;
    if(show){
      const rod=fishing&&carrying;
      if(tip.hidden===rod)tip.hidden=!rod;
      if(display.hidden===monitor)display.hidden=!monitor;
      const allow=canChange(state.phase);
      if(swap.hidden===allow)swap.hidden=!allow;
      if(refocusAt && performance.now()>=refocusAt)view(aim);
    }
    if(dialog.open && live && (busy||!canChange(state.phase)))dialog.close();
  }

  function unavailable(set){
    const {fishing}=getGame();
    if(!set)return 'Пустое место';
    const warning=nodWarning(setup(set),set.bait);
    if(warning)return warning;
    if(set.bait==='jig')return '';
    const left=set.bait==='minnow'?fishing.tipUpStock().free:storage.state.market.supplies[set.bait];
    if(left>0)return '';
    return set.bait==='minnow'?'Нет свободного живца':'Закончилась наживка «'+label(set)+'»';
  }

  function fail(message){
    if(dialog.open)note.textContent=message;
    else toast(message);
  }
  function take(index,quick=live){
    const {fishing,player,equipment}=getGame();
    const state=fishing.frameState;
    if(!canChange(state.phase))return fail('Сейчас удочку сменить нельзя');
    const set=storage.state.market.rodSets[index];
    const fromSled=(quick||gearMenu)&&!equipment.carriedItems.rod;
    const current=sameRod(set,storage.currentRod());
    if(current&&!fromSled){
      if(dialog.open)dialog.close();
      return;
    }
    const error=unavailable(set);
    if(error)return fail(error);
    const recast=state.phase==='waiting'||state.phase==='bite';
    if(recast&&state.snowBlocked)return fail('Сначала очисти лунку от снега');
    if(fromSled&&!equipment.canAccess(player.position))return fail('Возьми удочки из корыта');
    // A cast owns a snapshot of the old rod. Swap only after validating all
    // parts and stock, then use normal retrieval and casting at the same hole.
    if(!current&&!storage.chooseRod(index))return fail('Не удалось взять удочку');
    if(fromSled)equipment.interact('rod',player.position);
    if(recast){
      fishing.cast(player.position);
      fishing.cast(player.position);
    }
    if(aim && !current)refocusAt=performance.now()+600;
    if(dialog.open)dialog.close();
    if(!quick)refresh();
    else toast('Удочка '+(index+1)+' · '+label(set));
  }
  function save(index,clear=false){
    const set=storage.state.market.rodSets[index];
    const current=storage.currentRod();
    if(!clear){
      if(!current)return fail('Сначала собери удочку в ящике');
      const warning=nodWarning(setup(current),current.bait);
      if(warning)return fail(warning);
      const saved=storage.state.market.rodSets.findIndex(other=>sameRod(current,other));
      if(saved>=0)return fail('Эта удочка уже сохранена под номером '+(saved+1));
    }
    if(set && (confirmation?.index!==index||confirmation.clear!==clear)){
      confirmation={index,clear};
      draw();
      note.textContent=clear?'Убрать сборку из списка? Все снасти останутся у тебя.':'Заменить удочку '+(index+1)+' текущей сборкой?';
      return;
    }
    if(!storage.storeRod(index,clear))return fail('Не удалось сохранить сборку');
    confirmation=null;
    draw();
    note.textContent=clear?'Место освобождено':'Удочка '+(index+1)+' готова · '+label(current);
    if(!live)refresh();
  }

  function element(tag,text){
    const el=document.createElement(tag);
    el.textContent=text;
    return el;
  }
  function draw(){
    const current=storage.currentRod();
    const pickup=(live||gearMenu)&&!getGame().equipment.carriedItems.rod;
    dialog.querySelector('[data-current]').textContent=current?
      'Сейчас · '+ITEMS[current.parts.rod].name+' · '+label(current):'Выбери снасти в ящике';
    list.replaceChildren();
    storage.state.market.rodSets.forEach((set,index)=>{
      const row=document.createElement('section');
      const active=!!sameRod(current,set);
      row.classList.toggle('selected',active);
      const main=element('button','');
      main.className='rod-select';
      main.append(element('b',String(index+1)));
      const info=element('span','');
      if(set){
        const {rod,nod,line,reel,leader,hook,sinker}=setup(set);
        info.append(element('strong',label(set)),element('small',rod.name+' · '+nod.name+' · '+set.mm+' мм'));
        const details=element('details','');
        details.append(element('summary','Оснастка'),element('small',
          [reel,line,leader,...(set.bait==='jig'?[]:[hook,sinker])].map(part=>part.name).join(' · ')));
        const reason=unavailable(set);
        if(reason&&!active)info.append(element('em',reason));
        main.disabled=(active&&!pickup)||!!reason;
        main.append(info,element('span',active&&!pickup?'Выбрана':reason?'—':'Взять'));
        main.onclick=()=>take(index);
        const tools=element('div','');
        tools.append(details);
        if(confirmation?.index===index){
          const {clear}=confirmation;
          const confirm=element('button',clear?'Убрать':'Заменить');
          confirm.onclick=()=>save(index,clear);
          const cancel=element('button','Отмена');
          cancel.onclick=()=>{confirmation=null;draw();};
          tools.append(confirm,cancel);
        }else{
          if(!active){
            const replace=element('button','Записать сюда');
            replace.onclick=()=>save(index);
            tools.append(replace);
          }
          const clear=element('button','Убрать');
          clear.onclick=()=>save(index,true);
          tools.append(clear);
        }
        row.append(main,tools);
      }else{
        info.append(element('strong','Сохранить текущую удочку'),element('small','Свободное место'));
        main.append(info,element('span','＋'));
        main.onclick=()=>save(index);
        row.append(main);
      }
      list.append(row);
    });
    note.textContent=['waiting','bite'].includes(getGame().fishing.frameState.phase)?
      'При смене снасть опустится снова. На новый заброс уйдёт одна порция наживки.':
      'Собери снасть в ящике и сохрани её здесь. Для быстрой смены возьми удочки из корыта.';
  }
  function open(quick=true,gear=false){
    if(!canChange(getGame().fishing.frameState.phase))return toast('Сейчас удочку сменить нельзя');
    live=quick;
    gearMenu=gear;
    dialog.classList.toggle('quick',quick);
    confirmation=null;
    draw();
    dialog.showModal();
    if(live)stop();
  }
  dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  panel.addEventListener('click',e=>{
    const control=e.target.closest('button');
    if(!control)return;
    control.blur();
    if(control===swap)open();
    else view(control.dataset.view);
  });
  document.querySelectorAll('[data-rod-sets]').forEach(control=>control.addEventListener('click',()=>open(false,!!control.closest('#gear-screen'))));
  return {update,open,view,take,dialog};
}
