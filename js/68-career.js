export const fleet=[
  {id:'trail',color:0x7d9957,name:'Буран 45',type:'Базовый',kmh:45,price:3750,rent:180,power:5.8},
  {id:'tour',color:0xe9a61d,name:'Тайга 70',type:'Туристический',kmh:70,price:8125,rent:350,power:7.6},
  {id:'pro',color:0x239ac6,name:'Север 100',type:'Профессиональный',kmh:100,price:15000,rent:600,power:9.2},
  {id:'sport',color:0xc92d39,name:'Шторм 130',type:'Спортивный',kmh:130,price:25000,rent:900,power:11}
];
export const vehicleById=id=>fleet.find(m=>m.id===id);
const count=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,1e9):0;
export function readCareer(source){
  const owned=fleet.filter(m=>Array.isArray(source?.owned)&&source.owned.includes(m.id)).map(m=>m.id);
  return {owned,active:owned.includes(source?.active)?source.active:'',
    bests:count(source?.bests),claimed:count(source?.claimed),
    lastGift:typeof source?.lastGift==='string'?source.lastGift.slice(0,100):''};
}
const threshold=level=>50*(level-1)+5*(level-1)*(level-2);
export function career(state){
  const {bests,claimed}=state.market.career;
  const kinds=Object.keys(state.species).length;
  const mastery=Object.values(state.species).reduce((sum,f)=>sum+Math.min(10,Math.floor(f.massKg)),0);
  const xp=state.fishCount*15+kinds*45+bests*30+mastery*10;
  let level=1;
  while(level<50&&xp>=threshold(level+1))level++;
  const reputation=kinds*5+bests*2+mastery+Math.floor(state.fishCount/10);
  const discount=Math.min(10,Math.floor(reputation/10));
  const title=['Новичок','Любитель','Рыболов','Опытный рыбак','Мастер','Эксперт','Профессионал','Легенда Мумарихи']
    [[5,10,15,20,30,40,50].filter(n=>n<=level).length];
  return {level,title,xp,kinds,reputation,discount,earned:xp-threshold(level),
    needed:level===50?0:threshold(level+1)-threshold(level),
    gifts:Math.max(0,Math.floor(state.rewardCredits/1000)-claimed)};
}
export const priceFor=(model,state)=>Math.round(model.price*(100-career(state).discount)/100);
export function createCareerActions(state,items,save,locked,rental){
  const market=state.market;
  function selectVehicle(id,agreedPrice){
    const c=market.career,model=vehicleById(id),lease=rental();
    if(locked()||lease.active||lease.debt||(!model&&id!=='')||c.active===id)return false;
    if(model&&!c.owned.includes(id)){
      const price=priceFor(model,state);
      if(price!==agreedPrice||market.cash<price)return false;
      market.cash-=price;
      c.owned.push(id);
    }
    c.active=id;
    save();
    return true;
  }
  function claimRecordGift(){
    if(locked()||!career(state).gifts)return false;
    const pool=Object.values(items).filter(i=>i.slot==='rod'&&i.price>0&&!i.legacy&&!market.owned.includes(i.id));
    const gift=pool[Math.floor(Math.random()*pool.length)];
    if(gift)market.owned.push(gift.id);
    else market.cash+=2500;
    market.career.claimed++;
    market.career.lastGift=gift?.name||'2 500 ₽';
    save();
    return market.career.lastGift;
  }
  return {selectVehicle,claimRecordGift};
}
