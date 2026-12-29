import {personalRecords,recordLines} from './73-records.js?v=lake28b';
import {showroom} from './49-holiday.js?v=solo1';
import {career, fleet, priceFor, vehicleById} from './68-career.js?v=betaBalance1';

const el=id=>document.getElementById(id);
const rub=n=>n.toLocaleString('ru-RU')+' ₽';
const kg=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:3})+' кг';
export function createCareerUI(storage,account,getGame,refreshMoney){
  const state=storage.state;
  let personal=!account;
  if (!account) {
    el('global-records').hidden=true;
    for (const node of document.querySelectorAll('#records-screen .career-summary details ~ *')) node.hidden=true;
  }
  function refreshRecords(){
    const a=career(state);
    el('career-rank').textContent='Уровень '+a.level+' · '+a.title;
    el('career-meter').max=a.needed||1;
    el('career-meter').value=a.needed?a.earned:1;
    el('career-xp').textContent=a.xp+' опыта  ·  '+(a.needed?'До следующего уровня '+(a.needed-a.earned):'Высший уровень');
    el('career-rep').textContent='Репутация '+a.reputation+'  ·  Скидка на снегоходы '+a.discount+'%';
    el('career-summary').textContent='Уловов '+state.fishCount+'   /   '+kg(state.totalWeight)+'   /   Видов '+a.kinds;
    el('record-claim').hidden=!a.gifts||!account?.hasAccount();
    el('record-claim').textContent='Забрать подарок · '+a.gifts;
    el('record-prize').textContent=state.market.career.lastGift?'Последний подарок — '+state.market.career.lastGift:'';
    el('record-personal').hidden=!personal;
    el('record-world').hidden=personal;
    el('my-records').setAttribute('aria-pressed',String(personal));
    el('global-records').setAttribute('aria-pressed',String(!personal));
    if(!personal)return;
    const list=el('personal-list');
    list.replaceChildren();
    const fish=personalRecords(state.species,el('personal-order').value);
    el('record-sort').hidden=fish.length<2;
    if(!fish.length)list.textContent='Здесь появится лучший улов каждого вида. Сохрани первую рыбу в корыто.';
    for(const f of fish){
      const row=document.createElement('li');
      const name=document.createElement('strong'),weight=document.createElement('b');
      name.textContent=f.name;
      weight.textContent=kg(f.massKg);
      row.append(name,weight);
      for(const line of recordLines(f)){
        const info=document.createElement('small');
        info.textContent=line;
        row.append(info);
      }
      list.append(row);
    }
  }
  el('personal-order').onchange=refreshRecords;
  el('my-records').onclick=()=>{personal=true;refreshRecords();};
  if(account)el('global-records').onclick=()=>{personal=false;refreshRecords();account.showRecords();};
  el('record-claim').onclick=()=>{
    if(!account?.hasAccount()||!storage.claimRecordGift())return;
    refreshRecords();refreshMoney();
  };
  let preview;
  const viewer=el('garage-viewer'),stage=el('garage-stage'),canvas=el('garage-preview');
  el('garage-expand').onclick=()=>{
    if(!preview||viewer.open)return;
    el('viewer-model').textContent=el('garage-model').textContent;
    el('viewer-space').append(canvas);
    viewer.showModal();
    preview.reset();
  };
  el('viewer-close').onclick=()=>viewer.close();
  viewer.onclose=()=>{stage.prepend(canvas);preview.reset();};
  el('viewer-more').onclick=()=>preview.zoom(1.2);
  el('viewer-less').onclick=()=>preview.zoom(1/1.2);
  el('viewer-reset').onclick=()=>preview.reset();
  let tab='rent',selection=fleet[0],confirmation=null;
  function renderGarage(){
    const c=state.market.career, a=career(state),q=storage.rentalStatus();
    const active=vehicleById(c.active),waiting=(getGame()?.transport?.parkingSlot??0)<0;
    const rent=tab==='rent',owned=tab==='owned';
    for(const button of document.querySelectorAll('[data-garage]'))button.setAttribute('aria-pressed',String(button.dataset.garage===tab));
    el('rent-pane').hidden=!rent;
    el('garage-pane').hidden=rent;
    el('return-vehicle').hidden=!active&&!q.active;
    el('garage-caption').textContent=active?(waiting?'Ожидает места · ':'На стоянке · ')+active.name:q.active?'В аренде · '+(vehicleById(q.model)?.name||'Снегоход'):'Снегоходы';
    el('garage-rate').textContent='Ваш гараж  '+c.owned.length+' / '+fleet.length+'   ·   Скидка '+a.discount+'%';
    if(rent)return;
    const list=el('garage-list');
    list.replaceChildren();
    const options=fleet.filter(m=>!owned||c.owned.includes(m.id));
    if(!options.includes(selection))selection=options[0];
    el('garage-details').hidden=!selection;
    if(!selection){list.textContent='Гараж пока пуст. Выбери модель в разделе «Покупка».';return;}
    for(const m of options){
      const button=document.createElement('button');
      button.type='button';
      button.innerHTML='<span>'+m.name+'<small>'+m.type+' · '+m.kmh+' км/ч</small></span><b></b>';
      button.lastChild.textContent=m.id===c.active?'Выбран':c.owned.includes(m.id)?'В гараже':rub(priceFor(m,state));
      button.setAttribute('aria-pressed',String(m===selection));
      button.onclick=()=>{selection=m;confirmation=null;renderGarage();};
      list.append(button);
    }
    const model=selection,price=priceFor(model,state),have=c.owned.includes(model.id),park=model.id===c.active;
    if(!canvas.hidden){
      try{
        preview ||= showroom(canvas);
        preview({slot:0,id:0,color:model.color,edition:model});
      }catch(error){stage.hidden=canvas.hidden=true;console.warn('Осмотр снегохода недоступен',error);}
    }
    el('garage-model').textContent=model.name;
    el('garage-spec').textContent=model.type+'   /   '+model.kmh+' км/ч   /   '+model.power.toLocaleString('ru-RU')+' м/с²';
    const reason=q.active?'Сначала верни арендованный снегоход.':q.debt?'Сначала погаси долг за прокат.':
      !getGame().transport.canChangeVehicle()?'Сначала нажми «Вернуть снегоход».':
      !have&&state.market.cash<price?'Не хватает '+rub(price-state.market.cash):'';
    const button=el('garage-buy');
    button.disabled=Boolean(reason);
    button.hidden=park;
    button.textContent=have?'Выбрать снегоход':(confirmation===price?'Подтвердить · ':'Купить · ')+rub(price);
    el('garage-info').textContent=reason||(park?'После возврата снегоход останется в твоём гараже.':
      have?(waiting?'Выбранный снегоход будет ждать свободного места.':'Выбранный снегоход заменит текущий на стоянке.'):'Разовая покупка навсегда. Снегоход будет доступен на стоянке без аренды.');
  }
  for(const b of document.querySelectorAll('[data-garage]'))b.onclick=()=>{
    tab=b.dataset.garage;confirmation=null;renderGarage();
  };
  el('garage-buy').onclick=()=>{
    if(!selection||el('rental-screen').hidden||!getGame().transport.canChangeVehicle())return;
    const c=state.market.career,price=priceFor(selection,state);
    if(!c.owned.includes(selection.id)&&confirmation!==price){
      confirmation=price;renderGarage();return;
    }
    const ok=storage.selectVehicle(selection.id===c.active?'':selection.id,price);
    confirmation=null;
    if(ok){
      getGame().transport.syncVehicle();
      refreshMoney();
      tab='owned';
      el('rental-money').textContent=rub(state.market.cash);
    }
    renderGarage();
  };
  function openGarage(){
    const active=vehicleById(state.market.career.active);
    tab=active?'owned':'rent';selection=active||fleet[0];confirmation=null;
    renderGarage();
  }
  return {openGarage,refreshRecords,openRecords(){
    personal=!account||(!account.hasAccount()&&state.fishCount>0);
    refreshRecords();
    if(!personal)account.showRecords();
  }};
}
