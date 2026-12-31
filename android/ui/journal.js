// Only the ordinary player's persisted journal can cross the document boundary.
const playerJournal='mumarikha.beta.solo.v1',previousJournal=playerJournal+'.beforeRestore';
function cleanJournal(raw){
 if(typeof raw!=='string'||raw.length>5*1024*1024)throw Error('Неверный размер дневника.');
 const state=JSON.parse(raw,(k,v)=>{
  if(['__proto__','constructor','prototype'].includes(k)||/[<>\x00-\x1f]/.test(k)||
     typeof v==='string'&&(/[<>\x00-\x1f]/.test(v)||v.length>512)||
     typeof v==='number'&&!Number.isFinite(v))throw Error('Повреждённый дневник.');
  return v;
 });
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const amount=x=>Number.isSafeInteger(x)&&x>=0;
 const fish=x=>obj(x)&&typeof x.id==='string'&&/^[a-z][a-z0-9-]{0,30}$/.test(x.id)&&
  typeof x.name==='string'&&x.name.length<=40&&Number.isFinite(x.massKg)&&x.massKg>0&&x.massKg<100;
 if(!obj(state)||!obj(state.settings)||!obj(state.market)||!obj(state.species)||!obj(state.collection)||
  !amount(state.fishCount)||state.fishCount>1e8||!Number.isFinite(state.totalWeight)||state.totalWeight<0||
  !amount(state.market.cash)||!Array.isArray(state.market.owned)||!obj(state.market.equipped)||!obj(state.market.supplies)||
  !obj(state.market.career)||!Array.isArray(state.catches)||state.catches.length>240||!state.catches.every(fish)||
  !Object.values(state.species).every(fish)||!Array.isArray(state.market.unsold)||
  !state.market.unsold.every(f=>fish(f)&&amount(f.saleId)&&f.saleId>0&&f.saleId<=state.fishCount))
  throw Error('В копии нет корректного дневника игрока.');
 const {collection,settings,catches,species,fishCount,totalWeight,rewardCredits,market}=state;
 return JSON.stringify({collection,settings,catches,species,fishCount,totalWeight,rewardCredits,market});
}
async function journalKey(password,salt){
 const source=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function unpackJournal(data,password){
 if(data.length<53||data.length>5*1024*1024||data[0]!==77||data[1]!==85||data[2]!==74||data[3]!==1)
  throw Error('Выбери файл .muj из игры.');
 const head=data.slice(0,32);const key=await journalKey(password,head.slice(4,20));let decoded;
 try{decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:head.slice(20),additionalData:head},key,data.slice(32))}
 catch{throw Error('Неверный пароль или повреждённая копия. Твой прогресс не изменён.')}
 const item=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
 if(!Number.isSafeInteger(item.date)||item.date<=0)throw Error('Неизвестная версия копии.');
 return {date:item.date,journal:cleanJournal(item.journal)};
}
const byId=id=>document.getElementById(id);
byId('undo').hidden=!localStorage.getItem(previousJournal);
byId('undo').onclick=()=>{
 if(!confirm('Заменить текущий прогресс предыдущим дневником?'))return;
 localStorage.setItem(playerJournal,localStorage.getItem(previousJournal));
 localStorage.removeItem(previousJournal);
 location.reload();
};
byId('restore').onclick=async()=>{
 const file=byId('file').files[0];
 try{
  if(!file||file.size>5242880)throw Error('Выбери файл .muj до 5 МБ.');
  byId('restore').disabled=true;
  const item=await unpackJournal(new Uint8Array(await file.arrayBuffer()),byId('pass').value);
  if(!confirm('Загрузить дневник от '+new Date(item.date).toLocaleString('ru')+' вместо текущего?'))return;
  const old=localStorage.getItem(playerJournal);
  if(old)localStorage.setItem(previousJournal,old);
  localStorage.setItem(playerJournal,item.journal);
  byId('undo').hidden=!old;
  byId('message').textContent='Дневник восстановлен. Нажми «Играть».';
 }catch(e){byId('message').textContent=e.message}
 finally{byId('pass').value='';byId('restore').disabled=false}
};
