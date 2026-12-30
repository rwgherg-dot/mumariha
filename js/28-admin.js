export function createAdminControls(storage,player,transport,helicopter,toast,openPanel) {
  let allowed=false,dancing=false,mode=null,phase='idle';
  const panel=document.createElement('div');
  panel.style.cssText='position:absolute;left:12px;top:128px;z-index:5;display:none;gap:6px;pointer-events:auto';
  panel.id='admin-quick';
  const make=label=>{const b=document.createElement('button');b.type='button';b.className='hud-button';b.textContent=label;b.style.cssText='min-height:44px;padding:8px;touch-action:none';panel.append(b);return b;};
  const badge=make('Админ');
  badge.title='Панель админа · F2';
  badge.addEventListener('click',openPanel);
  const dance=make('Танец · P'),wheelie=make('Вилли · держать V');
  document.getElementById('hud').append(panel);
  function toggleDance() {
    if(!allowed||helicopter.active||mode||phase!=='idle')return;
    dancing=!dancing;
    toast(dancing?'Танец включён · P — закончить':'Танец закончен');
  }
  dance.addEventListener('click',toggleDance);
  wheelie.addEventListener('pointerdown',e=>{e.preventDefault();wheelie.setPointerCapture(e.pointerId);transport.setWheelie(allowed&&mode==='driver');});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])wheelie.addEventListener(event,()=>transport.setWheelie(false));
  return {
    get allowed(){return allowed;},get dancing(){return dancing;},
    toggleDance,
    setWheelie(value){transport.setWheelie(allowed&&mode==='driver'&&value);},
    setAllowed(value) {
      allowed=value===true;
      storage.setSessionAdmin(allowed);
      document.getElementById('admin-menu').hidden=!allowed;
      helicopter.setAllowed(allowed);transport.setAdmin(allowed);player.setAdmin(allowed);
      if(allowed)storage.grantAdminBalance();else {dancing=false;transport.setWheelie(false);}
    },
    stop(){dancing=false;transport.setWheelie(false);},
    update(playing,nextPhase,nextMode) {
      phase=nextPhase;mode=nextMode;
      const input=player.travelInput(false);
      if(!playing||phase!=='idle'||mode||helicopter.active||Math.abs(input.steer)+Math.abs(input.throttle)>.05)dancing=false;
      if(!playing)transport.setWheelie(false);
      panel.style.display=allowed&&playing?'flex':'none';
      const hideDance=Boolean(mode)||helicopter.active;
      if(dance.hidden!==hideDance)dance.hidden=hideDance;
      if(wheelie.hidden===(mode==='driver'))wheelie.hidden=mode!=='driver';
      const label=dancing?'Закончить · P':'Танец · P';
      if(dance.textContent!==label)dance.textContent=label;
    },
  };
}
