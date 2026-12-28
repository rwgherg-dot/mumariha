import {personalRecords,recordLines,rigDescription} from './73-records.js?v=lake28b';

export function journalRows(state, history, species, order, bait='') {
  if(!history) return personalRecords(state.species,order);
  const rows=state.catches.filter(f=>(!species || f.id===species) && (!bait || f.notes?.bait===bait));
  // Storage is newest first, including older entries without timestamps.
  if(order==='weight') rows.sort((a,b)=>b.massKg-a.massKg);
  return rows;
}

export function historyDetails(fish) {
  const time=Number.isFinite(fish.at) && fish.at>0 ? new Date(fish.at) : null;
  return [
    time && Number.isFinite(time.getTime()) ? time.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '',
    Number.isFinite(fish.lengthCm) && fish.lengthCm>0 ? Math.round(fish.lengthCm)+' см' : '',
    fish.rarity,
  ].filter(Boolean).join(' · ');
}

export function createJournal(document,weight) {
  const find=id=>document.getElementById('journal-'+id);
  const list=find('fish'),kind=find('kind'),bait=find('bait'),sort=find('sort'),more=find('more');
  const tabs=[find('best'),find('history')];
  const pageSize=20;
  let state,history=false,rows=[],visible=0;
  const orders=['weight','latest'];
  const node=(tag,value)=>{
    const item=document.createElement(tag);
    item.textContent=value;
    return item;
  };
  function appendPage(){
    const next=rows.slice(visible,visible+pageSize);
    for(const fish of next){
      const row=document.createElement('li');
      row.append(node('strong',fish.name),node('b',weight(fish.massKg)));
      const details=history?[historyDetails(fish),rigDescription(fish.notes)]:[fish.rarity,...recordLines(fish)];
      for(const detail of details.filter(Boolean)) row.append(node('small',detail));
      list.append(row);
    }
    visible+=next.length;
    more.hidden=visible>=rows.length;
    more.textContent='Показать ещё '+Math.min(pageSize,rows.length-visible);
    find('range').textContent=history
      ? (rows.length?'Показано '+visible+' из '+rows.length+' · '+weight(rows.reduce((sum,f)=>sum+f.massKg,0)):'Нет уловов по этим фильтрам')+
        (state.fishCount>state.catches.length?' · По последним '+state.catches.length+' записям':'')
      : 'Личные рекорды · '+rows.length;
  }
  function refresh(){
    rows=journalRows(state,history,kind.value,sort.value,bait.value);
    visible=0;
    list.replaceChildren();
    appendPage();
    find('screen').querySelector('.page-body').scrollTop=0;
  }
  function select(index){
    history=index===1;
    tabs.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
    kind.hidden=!history;
    bait.hidden=!history || bait.options.length===1;
    sort.querySelector('[value=count]').disabled=history;
    sort.querySelector('[value=count]').hidden=history;
    sort.value=orders[index];
    refresh();
  }
  tabs.forEach((btn,i)=>btn.addEventListener('click',()=>select(i)));
  sort.addEventListener('change',()=>{orders[Number(history)]=sort.value;refresh();});
  kind.addEventListener('change',refresh);
  bait.addEventListener('change',refresh);
  more.addEventListener('click',appendPage);
  return data=>{
    state=data;
    const empty=!state.catches.length && !Object.keys(state.species).length;
    find('screen').classList.toggle('has-catches',!empty);
    find('tools').hidden=find('range').hidden=empty;
    find('summary').textContent=empty?'Первый улов откроет вид и добавит запись.':
      'Всего '+state.fishCount+' шт. · '+weight(state.totalWeight);
    tabs[0].disabled=!Object.keys(state.species).length;
    tabs[1].disabled=!state.catches.length;
    const option=(name,id)=>{const opt=node('option',name);opt.value=id;return opt;};
    const names=new Map(state.catches.map(f=>[f.id,f.name]));
    kind.replaceChildren(option('Все виды',''),...[...names].sort((a,b)=>a[1].localeCompare(b[1],'ru')).map(([id,name])=>option(name,id)));
    const baits=new Set(state.catches.map(f=>f.notes?.bait).filter(b=>typeof b==='string' && b && b.length<=80));
    bait.replaceChildren(option('Все приманки',''),...[...baits].sort((a,b)=>a.localeCompare(b,'ru')).map(b=>option(b,b)));
    select(tabs[0].disabled && !empty ? 1 : 0);
  };
}
