import { FISH_STOCK, TACKLE, ITEMS, CATCH_LABELS } from './20-tackle.js?v=betaBalance1';
import { standardRules, catchShares } from './35-fishing-rules.js?v=betaBalance1';

const copy = rule => ({...rule, grades:[...rule.grades], weights:{...rule.weights}});
const format = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
const percent = value => format.format(value)+' %';
const factor = value => '×'+format.format(value/100);
const presets = {
  'Обычный': {},
  'Жор': {speed:250,real:100,tip:120,reaction:125},
  'Трофеи': {grades:[430,350,180,40]},
  'Хищники': {weights:{pike:300,zander:300,berch:200,burbot:250}},
};

// Store exact integers. Spend the common share first, then shrink other classes
// proportionally, so any selected class can reach 100% without a negative share.
function editGrade(grades,index,value) {
  const others=[1,2,3].filter(i=>i!==index);
  const [a,b]=others;
  const total=grades[a]+grades[b];
  const budget=1000-value;
  grades[index]=value;
  if(total>budget) {
    grades[a]=Math.round(grades[a]*budget/total);
    grades[b]=budget-grades[a];
  }
  grades[0]=budget-grades[a]-grades[b];
}

export function createOddsEditor(ask,run,status) {
  const find=id=>document.getElementById('odds-'+id);
  const scope=find('target'), period=find('period'), save=find('save'), reset=find('reset');
  const lure=find('lure'), time=find('time'), cancel=find('cancel');
  let draft=copy(standardRules), state=null, selected='all', revision=-1;
  let dirty=false, busy=false, targetsKey='', sending=null;
  const fields=[];
  const profile=id=>state?.fishing?.profiles.find(p=>p.target===id);
  const active=()=>profile(selected)||profile('all');
  const label=()=>scope.selectedOptions[0]?.textContent || 'Весь сервер';

  function slider(container,name,min,max,step,get,set,display,numeric=false) {
    const row=document.createElement('div'), head=document.createElement('div');
    row.className='odds-field';head.className='odds-label';
    const caption=document.createElement('span');
    caption.textContent=name;
    const value=document.createElement(numeric?'input':'strong');
    const range=document.createElement('input');
    Object.assign(range,{type:'range',min,max,step});
    range.setAttribute('aria-label',name);
    if(numeric) {
      Object.assign(value,{type:'number',min:0,max:100,step:.1,inputMode:'decimal'});
      value.setAttribute('aria-label',name+' в процентах');
      value.onchange=()=>{
        if(Number.isFinite(value.valueAsNumber))update(Math.round(Math.min(100,Math.max(0,value.valueAsNumber))*10));
        else refresh();
      };
    }
    function update(n) {
      set(n);dirty=true;refresh();
    }
    range.oninput=()=>update(Number(range.value));
    head.append(caption,value);
    if(numeric)head.append(' %');
    row.append(head,range);
    find(container).append(row);
    fields.push(shares=>{
      const n=get();
      range.value=n;
      const text=display(n,shares);
      range.setAttribute('aria-valuetext',text);
      if(numeric)value.value=n/10;
      else value.textContent=text;
    });
  }

  for(const [key,name,min,max,step,display] of [
    ['speed','Частота на удочку',25,500,5,factor],
    ['real','Настоящая поклёвка',0,100,1,n=>n?percent(n):'По удочке'],
    ['reaction','Время на подсечку',50,200,5,factor],
    ['tip','Интервал проверки жерлицы',30,900,15,n=>Math.floor(n/60)+' мин '+String(n%60).padStart(2,'0')+' с'],
  ])slider('pace',name,min,max,step,()=>draft[key],n=>draft[key]=n,display);

  for(let i=1;i<=3;i++)slider('grades',i === 1 ? 'Обычная (крупнее)' : CATCH_LABELS[i],0,1000,1,
    ()=>draft.grades[i],n=>editGrade(draft.grades,i,n),n=>percent(n/10),true);

  const lures=TACKLE.filter(t=>t.targets && (t.slot==='lure'||t.slot==='supply'));
  for(const item of lures)lure.add(new Option(item.name,item.id));
  lure.value='minnow';
  lure.onchange=time.onchange=()=>refresh();
  for(const [id,fish] of Object.entries(FISH_STOCK)) {
    slider('fish',fish.name,10,500,10,()=>draft.weights[id],n=>draft.weights[id]=n,
      (n,shares)=>factor(n)+' · '+(shares[id]?percent(shares[id]*100):'—'));
  }

  for(const [name,settings] of Object.entries(presets)) {
    const button=document.createElement('button');
    button.type='button';button.textContent=name;
    button.onclick=()=>{
      draft=copy({...standardRules,...settings,weights:{...standardRules.weights,...settings.weights}});
      dirty=true;refresh();
    };
    document.querySelector('#ad-fishing .odds-presets').append(button);
  }

  function buttons() {
    const ready=!!state?.fishing;
    const stale=ready&&revision!==state.fishing.revision;
    const p=active();
    const left=p?.until ? Math.max(0,Math.ceil((p.until-state.sent-(performance.now()-state.receivedAt))/60000)):0;
    const mode=profile(selected) ? selected==='all'?'Общий':'Личный' : p?'Общий':'Обычный';
    const remaining=p?.until?' · '+left+' мин':p?(p.target==='all'?' · до перезапуска':' · до выхода'):'';
    find('current').textContent=!ready?'Нужно обновление сервера':stale?'Настройки изменились на сервере':
      mode+remaining+(dirty?' · есть правки':'');
    save.disabled=!ready||stale||busy;
    reset.disabled=!ready||stale||busy||!profile(selected);
    cancel.disabled=busy||(!dirty&&!stale);
    cancel.textContent=stale?'Обновить':'Отменить правки';
    scope.disabled=busy||!ready;
    period.disabled=busy;
  }

  function refresh() {
    const shares=catchShares(ITEMS[lure.value],time.value==='night',draft);
    for(const sync of fields)sync(shares);
    find('common').textContent=percent(draft.grades[0]/10);
    draft.grades.forEach((v,i)=>find('bar').children[i].style.width=v/10+'%');
    buttons();
  }
  function loadDraft() {
    draft=copy(active()?.rules||standardRules);
    revision=state?.fishing?.revision??-1;
    dirty=false;
    period.options[3].textContent=selected==='all'?'До перезапуска':'До выхода';
    refresh();
  }
  scope.onchange=()=>{
    const next=scope.value;
    const switchTarget=()=>{
      if(!Array.from(scope.options).some(option=>option.value===next))return status('Игрок уже вышел.');
      scope.value=selected=next;loadDraft();
    };
    if(!dirty)return switchTarget();
    scope.value=selected;
    ask('Сменить игрока?', 'Несохранённые изменения пропадут.',switchTarget);
  };
  period.onchange=()=>{dirty=true;buttons();};
  cancel.onclick=()=>{period.value='30';loadDraft();};

  function commit(clear) {
    const target=selected;
    const rules=clear?null:copy(draft);
    const minutes=Number(period.value);
    const payload={target,rules,minutes,revision};
    const duration=period.selectedOptions[0].textContent;
    const tuned=Object.keys(draft.weights).filter(id=>draft.weights[id]!==100);
    const speciesText=tuned.length?' · видовые множители изменены у '+tuned.length+' из 16':'';
    const summary=clear?(target==='all'?'Вернутся обычные шансы. Личные настройки сохранятся.':'Снова будут действовать общие настройки.'):
      duration+' · клёв '+factor(rules.speed)+' · трофей '+percent(rules.grades[2]/10)+' · редкий '+percent(rules.grades[3]/10)+speciesText+
      (target==='all'?'. Личные настройки сохранятся.':'. Личные настройки заменят общие до выхода или окончания таймера.');
    ask((clear?'Сбросить клёв':'Применить клёв')+' · '+label()+'?',summary,async()=>{
      if(selected!==target||revision!==payload.revision||state?.fishing?.revision!==revision)return status('Настройки изменились. Уточни выбор.');
      sending=payload;
      const ok=await run('fishing',payload);
      if(sending!==payload)return;
      sending=null;
      if(ok)loadDraft();
      else buttons();
    });
  }
  save.onclick=()=>commit(false);
  reset.onclick=()=>commit(true);

  function update(server,players,self,busyNow) {
    state=server;busy=busyNow;
    const options=[['all','Весь сервер']];
    if(self)options.push([self,'Только я']);
    for(const p of players)options.push([p.id,p.name+' · '+p.id.slice(-4)]);
    const key=JSON.stringify(options)+':'+(server?.fishing?.revision??-1);
    if(key!==targetsKey) {
      targetsKey=key;
      scope.replaceChildren();
      for(const [id,name] of options)scope.add(new Option(name+(profile(id)?' •':''),id));
      if(!options.some(([id])=>id===selected)) {
        selected='all';
        loadDraft();
        status('Игрок вышел. Выбран весь сервер.');
      }
      scope.value=selected;
    }
    if(!dirty&&!sending&&revision!==(state?.fishing?.revision??-1))loadDraft();
    buttons();
  }

  function clear() {
    state=sending=null;busy=false;selected='all';targetsKey='';
    scope.replaceChildren();period.value='30';loadDraft();
  }
  loadDraft();
  return {update,clear};
}
