import { FISH_STOCK, TACKLE } from './20-tackle.js?v=swim1';
import { fishingWeather } from './35-fishing-rules.js?v=lakeLife1';
import { pikeActivity } from './96-hole-fish.js?v=swim1';

function activity(w){
  const c=fishingWeather(w);
  const notes=[c.abrupt?'Резкая смена погоды. Рыба берёт реже.':
    c.stable?'Давление стабильное. Рыба кормится активнее.':'Давление меняется плавно.'];
  if(c.dawn)notes.push('Рассвет. Окунь и судак выходят на охоту.');
  const drive=pikeActivity(null,c);
  notes.push(drive>=.5?'Щука чаще охотится. Активная хищница охотнее атакует приманку.':
    drive<.32?'Щука малоподвижна. Может долго стоять рядом с приманкой и уйти без хватки.':
    'Щука чаще стоит в засаде. Чем активнее она двигается, тем вероятнее атака.');
  if(c.dark)notes.push('Ночью активнее налим. Попробуй живца у дна.');
  if(c.frost)notes.push('Сильный мороз. Окунь, плотва и лещ смещаются в глубину, ближе ко дну.');
  if(c.storm>.55)notes.push('Метель замедляет клёв.');
  return notes.join(' ');
}
const number=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
const percent=n=>n>0&&n<.001?'<0,1%':number.format(n*100)+'%';
const clock=min=>String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
const weatherName=w=>w.storm>.58?'Метель':w.snowfall>=.65?'Сильный снегопад':w.snowfall>=.28?'Снегопад':w.snowfall>.025?'Лёгкий снег':w.night?'Ясная ночь':'Ясно';
function feedLabel(f) {
  if (!f.feedStatus) return '';
  const {pending,seconds}=f.feedStatus;
  const time=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  if (pending) return ' · прикормка подействует через '+time;
  return ' · прикормка ещё '+time+(f.feeding?'':' (для этой снасти без эффекта)');
}
function text(element,value){if(element.textContent!==value)element.textContent=value;}

export function createForecastUI(document){
  const find=id=>document.getElementById(id);
  const rows=new Map();
  const filter=find('forecast-filter');
  let positiveOnly=true;
  function filterRows(){
    filter.setAttribute('aria-pressed',String(positiveOnly));
    for(const {row} of rows.values()) row.hidden=positiveOnly && row.dataset.available==='false';
  }
  filter.addEventListener('click',()=>{positiveOnly=!positiveOnly;filterRows();});
  const preview=find('forecast-preview');
  for(const [category,label] of [['jig','Мормышки'],['spoon','Блёсны'],['balance','Балансиры'],['bait','Наживки']]){
    const group=document.createElement('optgroup');group.label=label;
    for(const item of TACKLE.filter(i=>!i.targetSource&&(category==='bait'?i.slot==='supply'&&i.hook:i.slot==='lure'&&i.category===category))){
      const option=document.createElement('option');option.value=item.id;option.textContent=item.name;group.append(option);
    }
    preview.append(group);
  }
  const tabs=[...document.querySelectorAll('[data-fish-tab]')];
  function selectFishTab(tab){
    const container=find('fish-screen').querySelector?.('.page-body');
    if(container) container.scrollTop=0;
    for(const button of tabs){
      const active=button.dataset.fishTab===tab;
      button.setAttribute('aria-pressed',String(active));
      find('fish-'+button.dataset.fishTab).hidden=!active;
    }
  }
  for(const button of tabs)button.addEventListener('click',()=>selectFishTab(button.dataset.fishTab));

  function metrics(container,values){
    values.forEach(([label,value],i)=>{
      let item=container.children[i];
      if(!item){
        item=document.createElement('div');
        item.append(document.createElement('small'),document.createElement('strong'));
        container.append(item);
      }
      text(item.firstElementChild,label);text(item.lastElementChild,value);
    });
  }
  function renderForecast(f,w,future){
    if(!f||!w)return;
    const list=find('forecast-fish');
    const pressure=number.format(w.pressure)+' мм рт. ст.'+(Math.abs(w.trend)<.85?' →':w.trend>0?' ↑':' ↓');
    text(find('lake-now'),clock(w.time)+' · '+w.temperature+' °C · '+pressure);
    text(find('lake-effects'),activity(w));
    find('lake-school').hidden=!f.school;
    text(find('lake-school'),f.school?'Рядом с приманкой проходит стая · '+FISH_STOCK[f.school.id].name+' · '+number.format(f.school.depth)+' м':'');
    find('forecast-grades').hidden=Boolean(f.blocked);
    find('forecast-grades').previousElementSibling.hidden=Boolean(f.blocked);
    list.hidden=Boolean(f.blocked);
    filter.hidden=Boolean(f.blocked);
    if(!rows.size){
      for(const [id,stock] of Object.entries(FISH_STOCK)){
        const row=document.createElement('li'),head=document.createElement('div'),label=document.createElement('span'),value=document.createElement('b'),meter=document.createElement('div'),bar=document.createElement('i');
        head.className='forecast-row';meter.className='forecast-meter';meter.setAttribute('aria-hidden','true');
        label.textContent=stock.name+(id==='burbot'?' (ночь)':'');head.append(label,value);meter.append(bar);row.append(head,meter);
        const delta=document.createElement('small');
        delta.className='forecast-delta';
        row.append(delta);
        list.append(row);rows.set(id,{row,value,bar,delta});
      }
    }
    find('forecast-preview-label').hidden=preview.hidden=Boolean(f.tipUp);
    text(find('forecast-bait'),f.rod+' · '+(f.lureCategory?f.lureCategory+' — ':'')+f.bait);
    text(find('forecast-location'),f.tipUp?(f.hasWater?'Расчёт для новой жерлицы · '+(f.deepTrophy?'трофеи глубин':f.hotspot?'трофейная зона':'обычная зона'):'На суше: базовый расчёт для жерлицы.') : f.hasWater?
      (f.hypothetical?'Сравнение приманки':f.current?'Текущая снасть':'Расчёт для следующего заброса')+' · глубина '+number.format(f.bottom)+' м · над дном '+number.format(Math.max(0,f.height))+' м · '+(f.deepTrophy?'трофейная зона глубин':f.hotspot?'трофейная зона'+(f.deepZone?' и глубинная зона':''):f.deepZone?'глубинная зона':'обычная зона')
      :'На суше: базовый расчёт без глубины и зон.');
    text(find('forecast-conditions'),clock(w.time)+' · '+weatherName(w)+feedLabel(f)+(f.colorMatch?' · цвет приманки подходит погоде':''));
    const recovering=Object.keys(f.remaining??{}).filter(id=>f.weights[id]>0&&f.remaining[id]<.99)
      .map(id=>FISH_STOCK[id].name.toLowerCase());
    const note=f.blocked?'Заброс недоступен. '+f.blocked:[
      f.empty?(f.tipUp?'Нет свободного живца для новой жерлицы.':'Выбранная наживка закончилась. При забросе используется искусственная приманка.'):'',
      f.fallback?'Нет совместимых видов по заданным весам. Игра использует резервный вид (окунь).':'',
      recovering.length?'После улова здесь временно слабее клёв ('+recovering.join(', ')+').':'',
      f.height>.9 && (f.weights.pike || f.weights.zander)?'Щука и судак лучше берут ближе ко дну.':''
    ].filter(Boolean).join(' ');
    find('forecast-note').hidden=!note;text(find('forecast-note'),note);
    text(find('forecast-real'),percent(f.realChance));
    text(find('forecast-cycle-label'),f.tipUp?'Интервал проверки жерлицы':'Базовый цикл новой снасти');
    text(find('forecast-interval'),f.blocked?'Нет заброса':f.tipUp?(f.interval[0]%60===0?number.format(f.interval[0]/60)+' мин':f.interval[0]+' с'):f.interval.every(Number.isFinite)?Math.round(f.interval[0])+'–'+Math.round(f.interval[1])+' с':'Клёв остановлен');
    text(find('forecast-explainer'),f.blocked?'Подбери кивок под вес оснастки.':f.baseline?.blocked?'Сравнение с текущей оснасткой недоступно из-за кивка.':f.baseline?'Изменение доли в процентных пунктах относительно приманки «'+f.baseline.bait+'». Оснастка остаётся прежней.':f.tipUp?'Доли видов при поднятии флажка. Погода меняет шанс поклёвки при каждой проверке.':'Доли видов при настоящей поклёвке. Зависят от приманки и условий.');
    text(filter,f.baseline?'С шансом хотя бы у одной':'Только с шансом');
    const ranked=[...rows.keys()].sort((a,b)=>(f.weights[b]||0)-(f.weights[a]||0));
    const best=ranked[0];
    text(find('forecast-leader'),f.weights[best]>0?'Чаще всего · '+FISH_STOCK[best].name+' '+percent(f.weights[best]):'');
    const order=ranked.join(',');
    if(list.dataset.order!==order){
      list.dataset.order=order;
      list.replaceChildren(...ranked.map(id=>rows.get(id).row));
    }
    for(const [id,entry] of rows){
      const p=f.weights[id]||0;
      text(entry.value,percent(p));entry.row.dataset.zero=String(p===0);
      const before=f.baseline?.weights[id]||0;
      const diff=Math.round((p-before)*1000)/10;
      entry.delta.hidden=!f.baseline || f.baseline.blocked || !diff;
      text(entry.delta,!diff?'':(diff>0?'+':'−')+number.format(Math.abs(diff))+' п. п.');
      entry.row.hidden=positiveOnly && !p && !before;
      entry.row.dataset.available=String(Boolean(p||before));
      const width=(Math.min(1,p)*100)+'%';if(entry.bar.style.width!==width)entry.bar.style.width=width;
    }
    metrics(find('forecast-grades'),[['Обычная',percent((f.grades[0]+f.grades[1])/1000)],['Трофейная',percent(f.grades[2]/1000)],['Редкий трофей',percent(f.grades[3]/1000)]]);
    text(find('forecast-weather-title'),weatherName(w)+' · '+clock(w.time));
    metrics(find('forecast-weather-details'),[
      ['Температура',w.temperature+' °C'],['Давление',pressure],
      ['Снегопад',percent(w.snowfall)],['Ветер',number.format(w.wind)+' м/с'],
      ['Порывы',number.format(w.gustWind)+' м/с'],['Видимость',w.visibility+' м'],
      ['Облачность',percent(w.cloud)],['Интенсивность метели',percent(w.storm)],
      ['Время суток',w.night?'Ночь':'День'],['Интервал удочки из-за погоды',Math.round(f.weatherFactor*100)+'% от базового'],
    ]);
    const delta=Math.round((f.weatherFactor-1)*100);
    text(find('forecast-weather-effect'),(delta===0?'Погода практически не меняет интервал поклёвки новой снасти.':'Погода '+(delta>0?'увеличивает':'сокращает')+' базовый интервал поклёвки новой снасти на '+Math.abs(delta)+'%.')+' '+activity(w));
    metrics(find('forecast-weather-next'),future.map(({seconds,weather})=>[
      'Через '+seconds/60+' мин · '+clock(weather.time),
      weatherName(weather)+' · снег '+percent(weather.snowfall)+' · ветер '+number.format(weather.wind)+' м/с · '+weather.visibility+' м · '+weather.temperature+' °C · '+number.format(weather.pressure)+' мм рт. ст. '+activity(weather),
    ]));
  }
  return {selectFishTab,renderForecast};
}
