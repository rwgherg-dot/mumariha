import { TACKLE } from './20-tackle.js?v=betaBalance1';
import { nodSetup } from './37-nod.js?v=nodphysics1';

export function nodWarning(rig,bait) {
  if(!rig?.nod || !bait)return '';
  const {nod,lure,sinker}=rig;
  const mass=Math.round(nodSetup(nod,lure,bait,sinker).mass*100)/100;
  const [min,max]=nod.range;
  if(mass>=min && mass<=max)return '';
  const type=bait==='jig' ? (lure.category==='jig'?'mormyshka':lure.category) : null;
  const options=TACKLE.filter(n=>n.slot==='nod' && !n.legacy && n.range[0]<=mass && n.range[1]>=mass);
  const match=options.find(n=>n.nodClass===type)??options[0];
  const grams=n=>n.toLocaleString('ru-RU')+' г';
  return (mass>max?'Перегрузка кивка':'Кивок слишком жёсткий')+' · '+grams(mass)+
    ' при диапазоне '+min.toLocaleString('ru-RU')+'–'+grams(max)+'. '+
    (match?'Подойдёт '+match.name.toLowerCase()+'.':'Измени огрузку.');
}
