'use strict';
const ui=id=>document.getElementById(id);
const repo='rwgherg-dot/mumariha';
const api='https://api.github.com/repos/'+repo;
const hex40=/^[0-9a-f]{40}$/;
const statusText=text=>ui('status').textContent=text;
function problem(text=''){
  ui('error').hidden=!text;
  ui('error').textContent=text;
}
let current=null,busy=false,licensed=false,promptInstall=null,checkedAt=0;
const mib=n=>(n/1048576).toFixed(1).replace('.',',')+' МБ';
const launcher=ui('home'),game=ui('game');
const network=async(url,ms=20000)=>{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),ms);
  try{
    const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:controller.signal});
    if(!response.ok)throw new Error('HTTP '+response.status);
    return await response.arrayBuffer();
  }finally{clearTimeout(timer)}
};
const json=async url=>JSON.parse(new TextDecoder().decode(await network(url)));
async function latest(){
  try{
    const info=await json('./release.json');
    if(hex40.test(info.revision))return info.revision;
  }catch{}
  const [head]=await json(api+'/commits?sha=main&per_page=1');
  if(!hex40.test(head?.sha))throw new Error('Unknown revision');
  return head.sha;
}
function isGame(path){
  return /^(index\.html|03-game\.js|bay\.svg|[\w-]+\.css|js\/[\w./-]+\.js|assets\/[\w./-]+\.(js|glb|png|jpg|webp|svg|bin|json|exr|part\d+|woff2|wav))$/.test(path)
    && !path.includes('..');
}
async function inventory(revision,installed){
  let tree;
  try{tree=await json(api+'/git/trees/'+revision+'?recursive=1')}
  catch{
    // Shared mobile connections can exhaust GitHub's anonymous API quota.
    // This fallback still requires every byte to match the published list.
    tree=await json('./files.json');
    if(!hex40.test(tree.revision)||installed&&installed.revision!==tree.revision)throw new Error('Try later');
    revision=tree.revision;
  }
  if(tree.truncated||!Array.isArray(tree.tree))throw new Error('Incomplete file list');
  const files={},unique=new Map();
  for(const entry of tree.tree){
    if(entry.type!=='blob'||!isGame(entry.path))continue;
    if(!hex40.test(entry.sha)||!Number.isSafeInteger(entry.size))throw new Error('Invalid entry');
    files[entry.path]=entry.sha;
    unique.set(entry.sha,entry);
  }
  for(const path of ['03-game.js','index.html','js/06-fishing.js','assets/vendor/three.module.min.js','assets/models/pike.glb']){
    if(!files[path])throw new Error('Incomplete release');
  }
  return {files,unique,revision};
}
async function download(revision,file,cache){
  const url='https://raw.githubusercontent.com/'+repo+'/'+revision+'/'+file.path;
  for(let attempt=0;;attempt++){
    try{
      const data=await network(url,90000);
      if(data.byteLength!==file.size)throw new Error('Incomplete download');
      // Git blob identity includes the header. Check it before making data
      // reusable across releases, even when a proxy returned HTTP 200.
      const bytes=await new Blob(['blob '+file.size+'\0',data]).arrayBuffer();
      const sum=new Uint8Array(await crypto.subtle.digest('SHA-1',bytes));
      const hash=Array.from(sum,x=>x.toString(16).padStart(2,'0')).join('');
      if(hash!==file.sha)throw new Error('Version mismatch');
      await cache.put(objectURL(file.sha),new Response(data));
      return;
    }catch(error){
      if(attempt>=2||!navigator.onLine||error.name==='QuotaExceededError')throw error;
      await new Promise(resolve=>setTimeout(resolve,900*2**attempt));
    }
  }
}
function offer(version){
  current=version;
  ui('installed').textContent='Версия '+version.revision.slice(0,7)+' · '+mib(version.size)+' на устройстве';
  ui('play').hidden=false;
  ui('repair').hidden=busy;
}
async function install(repair){
  if(!await role())throw new Error('License required');
  const saved=await record('versions')||[];
  const head=await latest();
  if(!repair&&saved[0]?.revision===head){
    offer(saved[0]);statusText('Можно играть без интернета. Установлена последняя версия.');return;
  }
  statusText('Получаем список файлов…');
  const {files,unique,revision}=await inventory(head,saved[0]);
  const cache=await caches.open(CONTENT);
  const existing=new Set((await cache.keys()).map(req=>req.url));
  let total=0,size=0,done=0;
  const pending=[];
  for(const file of unique.values()){
    size+=file.size;
    if(existing.has(objectURL(file.sha)))continue;
    pending.push(file);total+=file.size;
  }
  const bar=ui('progress');
  function progress(){
    bar.hidden=!total;
    bar.value=total?done/total*100:100;
    statusText((current?'Обновляем игру · ':'Загружаем игру · ')+mib(done)+' из '+mib(total));
  }
  progress();
  let failed;
  async function part(){
    while(!failed&&pending.length){
      const file=pending.shift();
      try{
        await download(revision,file,cache);
        done+=file.size;
        progress();
      }catch(error){failed=error}
    }
  }
  await Promise.all([part(),part(),part(),part()]);
  if(failed)throw failed;
  const installed=new Set((await cache.keys()).map(req=>req.url));
  if([...unique.keys()].some(hash=>!installed.has(objectURL(hash))))throw new Error('Incomplete cache');
  // Keep the playable build and the active session pinned until all of the
  // next build is present. A partial download can resume without a full copy.
  const next={revision,size,files};
  const versions=[next,...saved.filter(v=>v.revision!==revision).slice(0,1)];
  if(!game.hidden&&current&&!versions.some(v=>v.revision===current.revision))versions.push(current);
  await record('versions',versions);
  offer(next);
  statusText(revision===head?'Готово. Теперь можно играть без интернета.':'Установлена базовая версия. Обновления проверим при следующем запуске.');
  if(game.hidden&&navigator.locks){
    const keep=new Set(versions.flatMap(v=>Object.values(v.files)));
    for(const url of installed)if(!keep.has(url.split('/').pop()))await cache.delete(url);
  }
}
async function update(repair=false){
  if(busy||!licensed)return;
  if(!navigator.onLine){
    statusText(current?'Офлайн. Можно играть в сохранённую версию.':'Подключись к интернету для первой загрузки.');
    ui('retry').hidden=false;
    return;
  }
  busy=true;
  checkedAt=Date.now();
  ui('retry').hidden=ui('repair').hidden=true;
  problem();statusText('Ищем обновления…');
  try{
    if(navigator.locks)await navigator.locks.request('mumariha-download',()=>install(repair));
    else await install(repair);
  }catch(error){
    statusText(current?'Доступна установленная версия.':'Загрузку можно продолжить.');
    problem(error.name==='QuotaExceededError'?'Освободи место на устройстве. Не очищай данные игры.':
      'Не удалось скачать все файлы. Проверь интернет или повтори позже.');
    ui('retry').hidden=false;
  }finally{
    busy=false;ui('repair').hidden=!current;ui('progress').hidden=true;
  }
}
async function library(access){
  licensed=true;
  ui('activation').hidden=true;
  ui('library').hidden=false;
  ui('profile').textContent=access==='admin'?'Администратор · Соло':'Личная рыбалка';
  ui('change').hidden=false;
  const [version]=await record('versions')||[];
  if(version)offer(version);
  await update();
}
async function start(){
  if(!window.isSecureContext||!navigator.serviceWorker||!window.caches||!window.indexedDB||!crypto.subtle){
    statusText('Открой ссылку по HTTPS в обычном окне Chrome, Edge или Safari.');return;
  }
  try{
    const registration=await navigator.serviceWorker.getRegistration('./');
    if(!registration?.active||registration.scope!==new URL('./',location.href).href){
      await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
    }else if(navigator.onLine)registration.update().catch(()=>{});
    await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Worker timeout')),30000))]);
    if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{
      navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});
      setTimeout(()=>reject(new Error('Worker activation')),7000);
    });
    const access=await role();
    if(access){await library(access);return}
    ui('device').value=await device();
    ui('activation').hidden=false;
    statusText('');
  }catch{
    statusText('Не удалось подготовить офлайн-режим. Разреши хранение данных сайта и открой игру заново.');
    ui('retry').hidden=false;
  }
}
ui('switch').onclick=async()=>{
  if(busy){statusText('Сначала дождись завершения загрузки.');return}
  ui('change').hidden=ui('library').hidden=ui('repair').hidden=ui('retry').hidden=true;
  ui('device').value=await device();
  ui('activation').hidden=false;
  licensed=false;
  problem();
  statusText('Чтобы отменить смену профиля, обнови страницу.');
};
ui('copy').onclick=async()=>{
  ui('device').select();
  try{await navigator.clipboard.writeText(ui('device').value);statusText('Код устройства скопирован.')}
  catch{statusText('Скопируй выделенный код устройства.')}
};
ui('activate').onclick=async()=>{
  const code=ui('license').value.replace(/\s+/g,'');
  ui('activate').disabled=true;
  problem();
  try{
    const access=await verify(code);
    if(!access){problem('Код не подходит. Проверь, что он выдан для этого браузера и скопирован целиком.');return}
    await record('license',code);
    ui('license').value='';
    navigator.storage?.persist?.().catch(()=>{});
    await library(access);
  }catch{problem('Не удалось сохранить доступ. Разреши хранение данных сайта и попробуй снова.')}
  finally{ui('activate').disabled=false}
};
ui('play').onclick=()=>{
  if(!current)return;
  launcher.hidden=true;
  game.hidden=false;
  game.src='./play/'+current.revision+'/';
  game.focus();
};
ui('retry').onclick=()=>licensed?update(true):location.reload();
ui('repair').onclick=()=>update(true);
window.addEventListener('online',()=>update());
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&Date.now()-checkedAt>900000)update();
});
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();promptInstall=event;ui('add').hidden=false;
});
ui('add').onclick=()=>{promptInstall?.prompt();ui('add').hidden=true;promptInstall=null};
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==game.contentWindow||event.data!=='mumariha-menu')return;
  game.hidden=true;game.src='about:blank';launcher.hidden=false;
  update();
});
if(window===window.top)start();
else window.parent.postMessage('mumariha-menu',location.origin);
