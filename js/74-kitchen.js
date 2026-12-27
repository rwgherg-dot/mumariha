import {FISH_STOCK,fishPrice} from './20-tackle.js?v=betaBalance1';

const DAY=86400000;
const rotation=['perch','roach','bream','ruff','silver-bream','ide'];
export const serviceDay=epoch=>Math.floor((epoch+3*3600000)/DAY);
export function readDelivery(value){
  if(!Number.isSafeInteger(value?.day)||value.day<1||!Number.isSafeInteger(value.paid)||value.paid<1)return null;
  return {day:value.day,paid:value.paid};
}

// Use the same server-adjusted clock as rentals. Quote exactly one specimen,
// preferring the smallest so the angler can keep a trophy.
export function kitchenOrder(market,epoch){
  const day=serviceDay(epoch),id=rotation[day%rotation.length];
  const delivery=readDelivery(market.delivery);
  const paid=delivery&&delivery.day>=day?delivery.paid:0;
  const bonus=150;
  let fish=null;
  if(!paid)for(const f of market.unsold){
    if(f.id===id&&(!fish||f.massKg<fish.massKg))fish=f;
  }
  const amount=fish?fishPrice(fish)+bonus:0;
  return {id,name:FISH_STOCK[id].name,day,paid,bonus,amount,massKg:fish?.massKg,saleId:fish?.saleId};
}
export function matchesQuote(a,b){
  return Boolean(a?.saleId&&a.saleId===b.saleId&&a.day===b.day&&a.amount===b.amount&&a.id===b.id&&a.massKg===b.massKg);
}
