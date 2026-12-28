export const dishes = [
  {id:'tea',name:'Таёжный чай',portion:'300 мл',price:5,heat:.20,detail:'Крепкий чёрный чай с брусникой, чабрецом и ложкой мёда.'},
  {id:'pie',name:'Рыбный пирог',portion:'180 г',price:15,heat:.40,seconds:60,detail:'Румяная корочка, судак, картофель и томлёный лук. Подаём горячим.'},
  {id:'soup',name:'Уха по-северному',portion:'450 мл',price:35,heat:1,seconds:180,detail:'Наваристый бульон с окунем и судаком, молодым картофелем и свежим укропом.'},
  {id:'refill',name:'Чай в термос',portion:'С собой',detail:'Дольём горячий чай до пяти порций. Каждая недостающая порция стоит 4 ₽.'}
];

export function quoteCafe(id,session,cash){
  const dish=dishes.find(d=>d.id===id);
  if(!dish)return null;
  const refill=id==='refill', free=id==='tea'&&!session.hadTea;
  const price=refill?(5-session.servings)*4:free?0:dish.price;
  const heat=Math.min(1,session.warmth+(dish.heat||0));
  const seconds=Math.max(session.insulated||0,dish.seconds||0);
  let reason='';
  if(refill && session.servings>=5)reason='Термос полон';
  else if(!refill && heat<=session.warmth && seconds<=(session.insulated||0))reason='Вы уже согрелись';
  else if(price>cash)reason='Не хватает '+(price-cash)+' ₽';
  return {price,heat,seconds,free,reason};
}

export function orderCafe(id,session,cash,pay){
  const q=quoteCafe(id,session,cash);
  if(!q||q.reason||!pay(q.price))return false;
  session.warmth=q.heat;
  session.insulated=q.seconds;
  if(id==='tea')session.hadTea=true;
  if(id==='refill')session.servings=5;
  return true;
}

export function coolDown(session,dt,storm,sheltered=false){
  const protectedTime=Math.min(session.insulated||0,dt);
  session.insulated=(session.insulated||0)-protectedTime;
  // The roof stops heat loss, but is not a free warmth refill; food and
  // tea keep their existing effects, and timed insulation still elapses.
  if(!sheltered)session.warmth=Math.max(.04,session.warmth-(dt-protectedTime)*(.00115+storm*.0021));
}

export function createCafe(storage,refreshBalance,leave){
  const el=id=>document.getElementById('cafe-'+id);
  let selected,session,done,quote;
  const delivery={id:'delivery'};
  const buttons=dishes.map(d=>{
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML='<span>'+d.name+'<small>'+d.portion+'</small></span><b></b>';
    button.onclick=()=>{selected=d;done=false;render();};
    el('list').append(button);
    return button;
  });
  const request=document.createElement('button');
  request.type='button';
  request.id='cafe-request';
  request.innerHTML='<span>Заказ кухни<small></small></span><b></b>';
  request.onclick=()=>{selected=delivery;done=false;render();};
  el('list').append(request);
  function showDelivery(){
    const q=quote;
    el('art').setAttribute('href','#dish-delivery');
    el('name').textContent=q.paid?'Заказ выполнен':q.name+' · 1 шт.';
    el('detail').textContent=q.paid?'Кухня приняла улов. Следующий заказ откроется в полночь по Москве.':
      'Принеси в корыте одну рыбу до полуночи по Москве. Заплатим цену приёмки и ещё '+q.bonus+' ₽.';
    el('effect').textContent=q.paid?'Получено '+q.paid+' ₽':q.saleId?
      'Из корыта · '+q.massKg.toLocaleString('ru-RU',{maximumFractionDigits:3})+' кг · '+(q.amount-q.bonus)+' ₽ + '+q.bonus+' ₽':'В корыте пока нет нужной рыбы';
    el('order').disabled=!q.paid&&!q.saleId;
    el('order').textContent=q.paid?'Вернуться на базу':q.saleId?'Сдать рыбу за '+q.amount+' ₽':'Ждём улов';
  }
  const percent=n=>Math.round(n*100)+'%';
  function render(){
    const cash=storage.state.market.cash;
    quote=storage.cafeRequest();
    request.setAttribute('aria-pressed',String(selected===delivery));
    request.querySelector('small').textContent=quote.paid?'Выполнен':quote.name+' · 1 шт.';
    request.lastChild.textContent=quote.paid?'✓':'+'+quote.bonus+' ₽';

    buttons.forEach((b,i)=>{
      const item=quoteCafe(dishes[i].id,session,cash);
      b.setAttribute('aria-pressed',String(selected===dishes[i]));
      b.lastChild.textContent=item.free?'В подарок':item.price?item.price+' ₽':'Полон';
    });
    el('heat').textContent=percent(session.warmth);
    el('servings').textContent=session.servings+' / 5';
    if(selected===delivery){showDelivery();return;}
    const q=quoteCafe(selected.id,session,cash);
    const refill=selected.id==='refill';
    el('name').textContent=selected.name;
    el('detail').textContent=selected.detail;
    el('art').setAttribute('href','#dish-'+selected.id);
    const effect=refill?'Термос  '+session.servings+' → 5 порций':
      'Тепло  '+percent(session.warmth)+' → '+percent(q.heat)+(selected.seconds?'  ·  Без потери тепла '+(selected.seconds/60)+' мин':'');
    el('effect').textContent=done?(refill?'Термос наполнен. Хватит на пять порций.':
      'Тепло '+percent(session.warmth)+(q.seconds?'  ·  Защита от холода ещё '+Math.ceil(q.seconds)+' с':'')):effect;
    el('order').disabled=!done&&!!q.reason;
    el('order').textContent=done?'Вернуться на базу':q.reason||(q.free?'Выпить за счёт заведения':(refill?'Наполнить':'Заказать')+'  ·  '+q.price+' ₽');
  }
  el('exit').onclick=leave;
  el('order').onclick=()=>{
    if(done){leave();return;}
    if(!session||el('screen').hidden)return;
    if(selected===delivery){
      if(quote.paid){leave();return;}
      const paid=storage.deliverFish(quote);
      refreshBalance();
      render();
      if(!paid)el('effect').textContent='Заказ или улов изменился. Проверьте условия.';
      return;
    }
    done=orderCafe(selected.id,session,storage.state.market.cash,storage.payCafe);
    refreshBalance();
    render();
    if(!done)el('effect').textContent='Заказ не оплачен. Проверьте баланс.';
  };
  return current=>{
    session=current;
    selected=dishes[0];
    done=false;
    render();
    buttons[0].focus({preventScroll:true});
  };
}
