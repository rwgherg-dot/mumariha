import { fishWeights } from './20-tackle.js?v=betaBalance1';
export const PREDATORS=['perch','pike','zander','berch','burbot','chub'];
export function targetScore(item,fish){
 if(!fish||fish==='all')return 0;
 const weights=fishWeights(item,true), day=fishWeights(item,false);
 const max=id=>Math.max(weights[id]||0,day[id]||0);
 if(fish==='predators'||fish==='peaceful'){
  const group=Object.keys(weights).filter(id=>PREDATORS.includes(id)===(fish==='predators'));
  return Math.max(group.reduce((sum,id)=>sum+weights[id],0),group.reduce((sum,id)=>sum+day[id],0));
 }
 return max(fish);
}
export function fitsMarket(item, {fish='all',weight='all',color='all',weather='all',budget='',owned=false,category='all',spec='all'}={},isOwned=false){
 if(category!=='all'&&(item.nodClass||item.category)!==category)return false;
 if(fish!=='all'&&targetScore(item,fish)<(['predators','peaceful'].includes(fish)?.25:.10))return false;
 if(weight!=='all'){
  const [min,max]=weight.split(':').map(Number);
  if(item.range){if(item.range[1]<min||item.range[0]>=max)return false;}
  else if(!Number.isFinite(item.weight)||item.weight<min||item.weight>=max)return false;
 }
 if(weather!=='all'&&(item.condition||'standard')!==weather)return false;
 if(color!=='all'&&(item.id.split('-color-')[1]||'standard')!==color)return false;
 if(spec!=='all'){const [field,min,max]=spec.split(':');const value=item[field];if(!Number.isFinite(value)||value<Number(min)||value>=Number(max))return false;}
 if(budget!==''&&item.price>Number(budget))return false;
 if(owned&&!isOwned)return false;
 return true;
}
