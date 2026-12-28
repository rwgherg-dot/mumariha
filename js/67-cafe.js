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

