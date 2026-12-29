import { createOddsEditor } from './36-admin-odds.js?v=swim1';
import { waterOutline } from './18-shoreline.js';

const phases = {idle:'На водоёме', drilling:'Бурит лунку', seated:'У лунки', waiting:'Ждёт поклёвку',
  reeling:'Вываживает', bite:'Поклёвка', holding:'С уловом', clearing:'Чистит лунку', vehicle:'На снегоходе'};
function activity(p) {
  if (p.helicopter?.occupied) return 'В полёте';
  if (p.riding) return 'Пассажир';
  if (p.dance) return 'Танцует';
  return phases[p.phase] || 'На водоёме';
}
const clock = minutes => [Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
const distance = (a,b) => Math.round(Math.hypot(a.x-b.x,a.z-b.z));
function element(tag, value) {
  const node=document.createElement(tag);
  node.textContent=value;
  return node;
}

function drawMap(canvas, self, selected, players) {
  const ctx=canvas.getContext('2d');
  const w=canvas.width, h=canvas.height;
  const x0=(self.x+selected.x)/2, z0=(self.z+selected.z)/2;
  const zoom=Math.min(w/(Math.abs(self.x-selected.x)+100),h/(Math.abs(self.z-selected.z)+90),2.6);
  const x=v=>w/2+(v-x0)*zoom, z=v=>h/2+(v-z0)*zoom;
  ctx.fillStyle='#dedbd1';ctx.fillRect(0,0,w,h);
  ctx.beginPath();
  for(const [a,b] of waterOutline)ctx.lineTo(x(a),z(b));
  ctx.closePath();ctx.fillStyle='#adbfc7';ctx.fill();
  ctx.strokeStyle='#f9f8f2';ctx.lineWidth=5;ctx.stroke();
  ctx.beginPath();
  for(let i=0;i<w;i+=60){ctx.moveTo(i,0);ctx.lineTo(i,h);}
  for(let i=0;i<h;i+=60){ctx.moveTo(0,i);ctx.lineTo(w,i);}
  ctx.lineWidth=1;ctx.strokeStyle='#ffffff62';ctx.stroke();
  function dot(p,r,color) {
    ctx.beginPath();ctx.arc(x(p.x),z(p.z),r,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(x(self.x),z(self.z));ctx.lineTo(x(selected.x),z(selected.z));
  ctx.setLineDash([10,8]);ctx.strokeStyle='#333b43';ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([]);
  for(const p of players) if(p!==selected)dot(p,7,'#657584');
  dot(self,12,'#222');
  if(selected!==self)dot(selected,14,'#bd2938');
}

export function createAdminPanel(getGame, close, resume, local=false) {
  const byId=id=>document.getElementById('ad-'+id);
  const notice=document.getElementById('admin-notice');
  const search=byId('search'), reason=byId('reason'), message=byId('message');
  const dialog=byId('confirm'), rows=new Map();
  const tabs=[...document.querySelectorAll('#admin-screen [data-page]')];
  const hours=[...document.querySelectorAll('#admin-screen [data-hour]')];
  const timeRange=byId('time-range');
  const weatherFields=['snow','wind'].map(key=>({key,range:byId(key+'-range'),value:byId(key+'-value'),apply:byId(key+'-apply'),reset:byId(key+'-reset'),edited:false}));
  let timeEdited=false;
  let localId=null;
  let odds;
  let page='players', visible=false, roster=[], chosen=null, server=null, previous=null;
  let timer, noticeTimer, confirmAction, busy=false, revision=0, logKey='';
  const status=value=>{byId('status').textContent=value;};
  if(local){
    page='world';
    for(const tab of tabs)tab.hidden=tab.dataset.page!=='world';
    byId('clock').parentElement.firstChild.textContent='Местное время ';
  }
  const idleText=()=>local?'Личные настройки водоёма':server?'Общий сервер · действия администраторов записываются':'Серверные команды недоступны до обновления сервера.';
  function receive(packet) {
    if(packet.type==='admin-notice') {
      const title={fishing:'Клёв',announce:'Объявление',warn:'Предупреждение',remove:'Отключение',time:'Время на водоёме',weather:'Погода'};
      notice.querySelector('strong').textContent=(title[packet.kind] || 'Сообщение')+' · '+packet.actor;
      notice.querySelector('span').textContent=packet.text;
      notice.hidden=false;
      clearTimeout(noticeTimer);
      noticeTimer=setTimeout(()=>notice.hidden=true,packet.kind==='remove'?16000:8000);
    } else if(getGame()?.admin.allowed && packet.type==='admin-state') {
      const wasReady=Boolean(server);
      server={...packet,receivedAt:performance.now()};
      logKey='';
      if(visible) {
        if(!wasReady)status(idleText());
        render();
      }
    }
  }
  notice.querySelector('button').onclick=()=>notice.hidden=true;
  function select(id) {
    if(chosen!==id)reason.value='';
    chosen=id;
  }
  function selected() {return roster.find(p=>p.id===chosen);}
  function renderPlayers(g) {
    const filter=search.value.trim().toLowerCase();
    const matches=roster.filter(p=>p.name.toLowerCase().includes(filter));
    const own={x:g.player.position.x,z:g.player.position.z,id:'self',name:'Вы',admin:true,catchCount:g.fishing.state.catchCount || 0,
      helicopter:{occupied:g.helicopter.active},riding:g.transport.mode()==='passenger',
      phase:g.transport.mode()==='driver'?'vehicle':g.fishing.state.phase};
    const list=filter ? matches : [...matches,own];
    if(!list.some(p=>p.id===chosen))select(list[0]?.id || null);
    const target=list.find(p=>p.id===chosen);
    const root=byId('list');
    for(const [id,row] of rows)if(!list.some(p=>p.id===id)){row.remove();rows.delete(id);}
    if(!list.length)root.textContent='Никого не нашли';
    else if(!rows.size)root.replaceChildren();
    for(const [index,p] of list.entries()) {
      let row=rows.get(p.id);
      if(!row) {
        row=element('button','');row.type='button';
        row.append(element('strong',p.name),element('small',''),element('span',''));
        const id=p.id;
        row.onclick=()=>{select(id);status(idleText());render();};
        rows.set(id,row);
      }
      if(root.children[index]!==row)root.insertBefore(row,root.children[index]||null);
      row.setAttribute('aria-pressed',String(p===target));
      row.children[1].textContent=(p.admin?'Админ · ':'')+activity(p);
      row.lastChild.textContent=p===own?'':distance(own,p)+' м';
    }
    const focus=target||own;
    drawMap(byId('map'),own,focus,roster);
    byId('coords').textContent='X '+Math.round(focus.x)+'   Z '+Math.round(focus.z);
    byId('member').hidden=!target;
    if(!target)return;
    byId('name').textContent=target.name;
    byId('stats').textContent=[target.admin?'Админ':target.registered?'Игрок':'Гость',activity(target),'Улов · '+target.catchCount+' шт.'].join('   /   ');
    byId('go').hidden=target===own;
    byId('controls').hidden=target.admin || !server;
    byId('remove').textContent=target.registered?'Отключить на 5 мин':'Отключить гостя';
  }
  function renderLog() {
    const age=server?performance.now()-server.receivedAt:0;
    const limits=(server?.limits||[]).filter(l=>l.until>server.sent+age);
    const signature=JSON.stringify(limits.map(l=>[l.key,Math.ceil((l.until-server.sent-age)/60000)]));
    if(signature===logKey)return;
    logKey=signature;
    const box=byId('limits');
    box.replaceChildren();
    if(limits.length)box.append(element('h3','Ограничения'));
    for(const entry of limits) {
      const row=element('div',''), btn=element('button','Снять');
      row.className='ad-row';
      btn.type='button';btn.onclick=()=>ask('Вернуть доступ?',entry.name,()=>run('restore',{target:entry.key}));
      row.append(element('strong',entry.name+' · до '+Math.ceil((entry.until-server.sent-age)/60000)+' мин'),btn);
      box.append(row);
    }
    const events=byId('events');
    events.replaceChildren();
    for(const action of server?.history||[]) {
      const row=element('li','');
      row.append(element('small',new Date(action.at).toLocaleTimeString('ru-RU')+' · '+action.actor),element('span',action.text));
      events.append(row);
    }
    if(!events.children.length)events.append(element('li',server?'Здесь появятся действия админов.':'Нет данных с сервера.'));
  }
  function render() {
    const g=getGame();
    if(!visible || !g?.admin.allowed)return;
    byId('online').textContent=local?'Офлайн':'В сети '+(roster.length+1)+(server?' / '+server.capacity:'');
    if(page==='players')renderPlayers(g);
    if(page==='log')renderLog();
    if(page==='fishing') {
      odds ??= createOddsEditor(ask,run,status);
      odds.update(server,roster,localId,busy);
    }
    if(page==='world') {
      const weather=g.world.state;
      byId('clock').textContent=clock(weather.time);
      byId('weather').textContent=weather.label;
      if(!timeEdited){timeRange.value=weather.time;byId('time-value').textContent=clock(weather.time);}
      const shared=Boolean(server?.weatherOverride);
      byId('weather-mode').textContent=local?'Погода изменится только в этой игре.':shared
        ? 'Общая погода · изменения действуют до сброса или перезапуска сервера.'
        : 'Локальная настройка · общая погода доступна после обновления сервера.';
      for(const field of weatherFields){
        const manual=g.world.weatherOverride[field.key];
        if(!field.edited)field.range.value=manual ?? Math.round(field.key==='snow'?weather.snowfall*100:weather.wind);
        field.value.textContent=field.range.value+(field.key==='snow'?'%':' м/с')+(!field.edited&&manual!==null?' · вручную':'');
        field.apply.disabled=busy;
        field.reset.disabled=busy;
        field.range.disabled=busy;
      }
      byId('back').disabled=!previous;
      byId('travel-hint').textContent=travelError(g)||'Перемещает только твоего персонажа.';
    }
    for(const button of [...hours,byId('time-apply'),byId('warn'),byId('remove'),byId('send')])button.disabled=!server||busy;
    if(local)for(const button of [...hours,byId('time-apply')])button.disabled=false;
  }
  function changePage(next) {
    page=next;
    for(const tab of tabs) {
      const active=tab.dataset.page===page;
      tab.setAttribute('aria-pressed',String(active));
      byId(tab.dataset.page).hidden=!active;
    }
    status(idleText());
    render();
  }

  function travelError(g) {
    if(g.helicopter.active || g.transport.mode())return 'Сначала выйди из транспорта.';
    if(g.equipment.state.tow==='hand')return 'Сначала отпусти верёвку корыта.';
    if(g.fishing.state.phase!=='idle' || g.fishing.state.seated)return 'Сначала закончи действие у лунки.';
    return '';
  }
  function travel(to) {
    const g=getGame();
    if(!visible || !g.admin.allowed)return;
    const problem=travelError(g);
    if(problem)return status(problem);
    const point=to==='player'?selected():to==='back'?previous:to==='spawn'?g.spawn:
      to==='heli'?g.helicopter.location:to==='vehicle'?g.transport.vehiclePosition:
      g.traders.find(t=>t.kind===to)?.model?.position;
    if(!point)return status('Точка больше недоступна.');
    if(point.helicopter?.occupied)return status('Игрок в полёте. Дождись посадки.');
    const radius=to==='heli'||to==='vehicle'?2.4:to==='player'||to==='shop'||to==='fish'?1.9:0;
    for(const r of [radius,radius+1,radius+2]){
      for(let i=0;i<(r?12:1);i++){
        const x=point.x+r*Math.sin(i*Math.PI/6),z=point.z+r*Math.cos(i*Math.PI/6);
        if(!g.world.canWalk(x,z)||g.npc.isOccupied(x,z)||roster.some(p=>Math.hypot(x-p.x,z-p.z)<.9))continue;
        previous=g.player.position.clone();
        g.player.relocate(x,g.world.surfaceHeight(x,z),z);
        if(r)g.player.face(Math.atan2(point.x-x,point.z-z));
        resume();
        return;
      }
    }
    status('Нет свободного места для перемещения.');
  }

  function ask(title, text, action) {
    if(busy||!visible||!server||dialog.open)return;
    byId('question').textContent=title;
    byId('explain').textContent=text;
    confirmAction=action;
    dialog.showModal();
  }
  async function run(action, details, field) {
    const g=getGame();
    if(!visible||!g.admin.allowed||!server||busy)return;
    const session=revision;
    busy=true;status('Ожидаем ответ сервера…');render();
    const result=await g.network.moderate(action,details);
    if(session!==revision)return;
    busy=false;
    if(result.ok && field && field.value.trim()===details.message)field.value='';
    status(result.message);
    render();
    return result.ok;
  }
  byId('no').onclick=()=>dialog.close();
  byId('yes').onclick=()=>{const fn=confirmAction;dialog.close();confirmAction=null;fn?.();};
  byId('close').onclick=close;
  for(const tab of tabs)tab.onclick=()=>changePage(tab.dataset.page);
  search.oninput=render;
  byId('go').onclick=()=>travel('player');
  for(const btn of document.querySelectorAll('#admin-screen [data-trip]'))btn.onclick=()=>travel(btn.dataset.trip);
  timeRange.oninput=()=>{timeEdited=true;byId('time-value').textContent=clock(Number(timeRange.value));};
  byId('time-apply').onclick=()=>{const minute=Number(timeRange.value);ask('Установить '+clock(minute)+'?', 'Время изменится у всех игроков. Суточный цикл продолжится.',async()=>{if(await run('time',{minute}))timeEdited=false;});};
  for(const field of weatherFields){
    const {key,range,value,apply,reset}=field, unit=key==='snow'?'%':' м/с';
    range.oninput=()=>{
      if(!visible||!getGame()?.admin.allowed)return;
      field.edited=true;value.textContent=range.value+unit;
      // Preserve the old live local preview until the relay is upgraded.
      if(!server?.weatherOverride)getGame().world.setWeatherPreview(key,Number(range.value));
    };
    function change(next){
      const g=getGame();
      if(!visible||!g?.admin.allowed||busy)return;
      if(!server?.weatherOverride){
        g.world.setWeatherPreview(key,next);field.edited=false;render();
        status(local?'Погода изменена.':'Погода изменена локально. Для общей погоды обнови сервер.');
        return;
      }
      const what=key==='snow'?'Снег':'Ветер';
      ask(next===null?'Вернуть автоматическую погоду?':what+' · '+next+unit+'?',
        'Изменится у всех игроков на сервере.',async()=>{
          if(await run('weather',{field:key,value:next}))field.edited=false;
          render();
        });
    }
    apply.onclick=()=>change(Number(range.value));
    reset.onclick=()=>change(null);
  }
  for(const btn of hours)btn.onclick=()=>{
    const minute=btn.dataset.hour==='reset'?null:Number(btn.dataset.hour);
    ask(btn.textContent+'?', 'Время изменится у всех игроков. Суточный цикл продолжится.',async()=>{if(await run('time',{minute}))timeEdited=false;});
  };
  if(local){
    const setTime=minute=>{
      if(!visible||!getGame()?.admin.allowed)return;
      getGame().world.setLocalMinute(minute);
      timeEdited=false;
      render();
      status(minute===null?'Вернули обычное время.':'Время изменено.');
    };
    byId('time-apply').onclick=()=>setTime(Number(timeRange.value));
    for(const btn of hours)btn.onclick=()=>setTime(btn.dataset.hour==='reset'?null:Number(btn.dataset.hour));
  }
  byId('send').onclick=()=>{
    const text=message.value.trim();
    if(!text)return status('Напиши объявление.');
    ask('Отправить всем игрокам?',text,()=>run('announce',{message:text},message));
  };
  for(const action of ['warn','remove'])byId(action).onclick=()=>{
    const target=selected(),text=reason.value.trim();
    if(!target||target.admin)return;
    if(!text)return status('Введи текст для игрока.');
    const title=action==='warn'?'Предупредить':target.registered?'Отключить на 5 минут':'Отключить гостя';
    ask(title+' · '+target.name+'?',text,()=>run(action,{target:target.id,message:text},reason));
  };

  function hide() {
    clearInterval(timer);visible=false;
    if(dialog.open)dialog.close();
    confirmAction=null;
  }
  return {
    receive,hide,
    get confirming(){return dialog.open;},
    roster(players,id){roster=players;localId=id;}, 
    show() {
      visible=true;timeEdited=false;weatherFields.forEach(field=>field.edited=false);
      changePage(page);
      clearInterval(timer);
      timer=setInterval(render,800);
    },
    reset() {
      hide();timeEdited=false;weatherFields.forEach(field=>field.edited=false);odds?.clear();localId=null;revision++;server=previous=null;roster=[];busy=false;
      search.value=message.value=reason.value=logKey='';
      page='players';select(null);rows.clear();
      byId('map').getContext('2d')?.clearRect(0,0,960,340);
      for(const id of ['events','limits','list','name','stats','status','explain','question'])byId(id).replaceChildren();
    }
  };
}

